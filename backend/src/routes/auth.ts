import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import rateLimit from "express-rate-limit";
import { User } from "../models/User";
import {
  createPasswordResetToken,
  developmentPasswordResetDemoCodeMinBytes,
  hashPasswordResetToken,
  isPasswordResetTokenExpired,
  isValidPasswordResetToken,
  isValidResetPassword,
  normalizePasswordResetEmail,
  passwordResetDemoCodeMinBytes,
  passwordResetTokenLifetimeMs,
  verifyPasswordResetDemoCode,
} from "../passwordReset";

const router = Router();
const cookieName = "servicehub_token";
const tokenLifetimeMs = 7 * 24 * 60 * 60 * 1000;
const resetRequestMessage =
  "If an active account matches this email, you can continue with the password reset process.";
const invalidResetRequestMessage =
  "The reset request could not be verified. Check the email and verification code.";

function createPasswordResetLimiter(limit: number, message: string) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ message });
    },
  });
}

const forgotPasswordLimiter = createPasswordResetLimiter(
  10,
  "Too many reset requests. Please try again later.",
);
const demoTokenLimiter = createPasswordResetLimiter(
  6,
  "Too many verification attempts. Please try again later.",
);
const resetPasswordLimiter = createPasswordResetLimiter(
  6,
  "Too many password reset attempts. Please try again later.",
);

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("JWT_SECRET must be at least 32 bytes long.");
  }
  return secret;
}

function cookieOptions() {
  const isProduction = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? ("none" as const) : ("lax" as const),
    path: "/",
  };
}

function publicUser(user: {
  id: string;
  fullName: string;
  email: string;
  role: string;
}) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
  };
}

function setAuthCookie(res: Response, user: { id: string; role: string }) {
  const token = jwt.sign(
    { sub: user.id, role: user.role },
    getJwtSecret(),
    { expiresIn: "7d" },
  );
  res.cookie(cookieName, token, {
    ...cookieOptions(),
    maxAge: tokenLifetimeMs,
  });
}

router.post(
  "/forgot-password",
  forgotPasswordLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    const body: unknown = req.body;
    const email = normalizePasswordResetEmail(
      typeof body === "object" && body !== null && !Array.isArray(body)
        ? (body as Record<string, unknown>).email
        : undefined,
    );
    if (!email) {
      res.status(400).json({ message: "Enter a valid email address." });
      return;
    }

    try {
      const accountExists = Boolean(
        await User.exists({ email, role: "user", status: "Active" }),
      );
      if (process.env.NODE_ENV === "development") {
        res.json({
          accountExists,
          message: accountExists
            ? resetRequestMessage
            : "No active account was found for this email.",
        });
        return;
      }
      res.json({ message: resetRequestMessage });
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/reset-password/demo-token",
  demoTokenLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    const body: unknown = req.body;
    const request =
      typeof body === "object" && body !== null && !Array.isArray(body)
        ? (body as Record<string, unknown>)
        : {};
    const email = normalizePasswordResetEmail(request.email);
    if (!email) {
      res.status(400).json({ message: invalidResetRequestMessage });
      return;
    }

    const configuredDemoCode = process.env.PASSWORD_RESET_DEMO_CODE;
    const minimumDemoCodeBytes =
      process.env.NODE_ENV === "development"
        ? developmentPasswordResetDemoCodeMinBytes
        : passwordResetDemoCodeMinBytes;
    if (
      !configuredDemoCode ||
      Buffer.byteLength(configuredDemoCode, "utf8") < minimumDemoCodeBytes ||
      Buffer.byteLength(configuredDemoCode, "utf8") > 256
    ) {
      res.status(503).json({
        message: "Password reset is not configured on the server.",
      });
      return;
    }
    if (
      !verifyPasswordResetDemoCode(
        request.demoCode,
        configuredDemoCode,
        minimumDemoCodeBytes,
      )
    ) {
      res.status(400).json({ message: invalidResetRequestMessage });
      return;
    }

    try {
      const user = await User.findOne({
        email,
        role: "user",
        status: "Active",
      }).select("_id");
      if (!user) {
        res.status(400).json({ message: invalidResetRequestMessage });
        return;
      }

      const reset = createPasswordResetToken();
      const update = await User.updateOne(
        { _id: user._id, role: "user", status: "Active" },
        {
          $set: {
            passwordResetTokenHash: reset.tokenHash,
            passwordResetExpiresAt: reset.expiresAt,
          },
        },
      );
      if (update.matchedCount !== 1) {
        res.status(400).json({ message: invalidResetRequestMessage });
        return;
      }
      res.json({
        message: "Verification succeeded. Set a new password to complete the reset.",
        resetToken: reset.token,
        expiresInSeconds: passwordResetTokenLifetimeMs / 1000,
      });
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/reset-password",
  resetPasswordLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    const body: unknown = req.body;
    const request =
      typeof body === "object" && body !== null && !Array.isArray(body)
        ? (body as Record<string, unknown>)
        : {};
    if (!isValidPasswordResetToken(request.token)) {
      res.status(400).json({ message: "This reset link is invalid or has expired. Start again." });
      return;
    }
    if (!isValidResetPassword(request.password)) {
      res.status(400).json({
        message: "Password must be at least 8 characters and no more than 72 bytes.",
      });
      return;
    }

    const tokenHash = hashPasswordResetToken(request.token);
    const now = new Date();
    try {
      const user = await User.findOne({
        role: "user",
        status: "Active",
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { $gt: now },
      }).select("+passwordResetExpiresAt");
      if (
        !user ||
        isPasswordResetTokenExpired(user.passwordResetExpiresAt, now.getTime())
      ) {
        res.status(400).json({ message: "This reset link is invalid or has expired. Start again." });
        return;
      }

      const passwordHash = await bcrypt.hash(request.password, 12);
      const updatedUser = await User.findOneAndUpdate(
        {
          _id: user._id,
          role: "user",
          status: "Active",
          passwordResetTokenHash: tokenHash,
          passwordResetExpiresAt: { $gt: new Date() },
        },
        {
          $set: { passwordHash },
          $unset: {
            passwordResetTokenHash: 1,
            passwordResetExpiresAt: 1,
          },
        },
        { returnDocument: "after" },
      ).select("_id");
      if (!updatedUser) {
        res.status(400).json({ message: "This reset link is invalid or has expired. Start again." });
        return;
      }
      res.json({ message: "Your password has been reset. You can now sign in." });
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/register",
  async (req: Request, res: Response, next: NextFunction) => {
    const { fullName, email, password } = req.body as Record<string, unknown>;

    if (
      typeof fullName !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      res.status(400).json({ message: "Name, email, and password are required." });
      return;
    }

    const normalizedName = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedName || normalizedName.length > 100) {
      res.status(400).json({ message: "Name must be between 1 and 100 characters." });
      return;
    }
    if (
      normalizedEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ) {
      res.status(400).json({ message: "Enter a valid email address." });
      return;
    }
    if (
      password.length < 8 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      res.status(400).json({
        message: "Password must be at least 8 characters and no more than 72 bytes.",
      });
      return;
    }

    try {
      const passwordHash = await bcrypt.hash(password, 12);
      const user = await User.create({
        fullName: normalizedName,
        email: normalizedEmail,
        passwordHash,
      });
      setAuthCookie(res, user);
      res.status(201).json({
        message: "Account created successfully.",
        user: publicUser(user),
      });
    } catch (error) {
      if (
        error instanceof mongoose.mongo.MongoServerError &&
        error.code === 11000
      ) {
        res.status(409).json({ message: "An account with this email already exists." });
        return;
      }
      next(error);
    }
  },
);

router.post(
  "/login",
  async (req: Request, res: Response, next: NextFunction) => {
    const { email, password } = req.body as Record<string, unknown>;
    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      res.status(400).json({ message: "Email and password are required." });
      return;
    }

    try {
      const user = await User.findOne({
        email: email.trim().toLowerCase(),
      }).select("+passwordHash");

      if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        res.status(401).json({ message: "Invalid email or password." });
        return;
      }
      if (user.status === "Inactive") {
        res.status(403).json({ message: "This account is inactive. Please contact ServiceHub support." });
        return;
      }

      setAuthCookie(res, user);
      res.json({
        message: "Signed in successfully.",
        user: publicUser(user),
      });
    } catch (error) {
      next(error);
    }
  },
);

router.get(
  "/me",
  async (req: Request, res: Response, next: NextFunction) => {
    const token = req.cookies?.[cookieName];
    if (typeof token !== "string") {
      res.status(401).json({ message: "You are not signed in." });
      return;
    }

    let userId: string;
    try {
      const payload = jwt.verify(token, getJwtSecret());
      if (typeof payload === "string" || typeof payload.sub !== "string") {
        res.clearCookie(cookieName, cookieOptions());
        res.status(401).json({ message: "Your session is invalid. Please sign in again." });
        return;
      }
      userId = payload.sub;
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) {
        res.clearCookie(cookieName, cookieOptions());
        res.status(401).json({ message: "Your session has expired. Please sign in again." });
        return;
      }
      next(error);
      return;
    }

    try {
      const user = await User.findById(userId).select(
        "fullName email role status",
      );
      if (!user || user.status === "Inactive") {
        res.clearCookie(cookieName, cookieOptions());
        res.status(401).json({ message: "Your account could not be found." });
        return;
      }
      res.json({ user: publicUser(user) });
    } catch (error) {
      next(error);
    }
  },
);

router.post("/logout", (_req: Request, res: Response) => {
  res.clearCookie(cookieName, cookieOptions());
  res.json({ message: "Signed out successfully." });
});

export default router;
