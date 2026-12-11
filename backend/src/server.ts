import "dotenv/config";

import dns from "node:dns";
import { createServer } from "node:http";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { Server } from "socket.io";
import authRouter from "./routes/auth";
import adminRouter from "./routes/admin";
import chatbotRouter from "./routes/chatbot";
import categoriesRouter from "./routes/categories";
import reviewsRouter from "./routes/reviews";
import servicesRouter from "./routes/services";
import slotsRouter from "./routes/slots";
import supportRouter from "./routes/support";
import userRouter from "./routes/user";
import { User } from "./models/User";
import { configureSocketServer } from "./realtime";
import { seedServices } from "./seedServices";
import { seedCategories } from "./seedCategories";
import { expireBookingReservations } from "./bookingReservations";
import { serviceImageDirectory } from "./serviceImageStorage";

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
  },
});
configureSocketServer(io);

const cloudflareDnsServers = ["1.1.1.1", "1.0.0.1"];

async function queryAtlasDnsOverHttps(name: string, type: "SRV" | "TXT") {
  const endpoint = new URL("https://cloudflare-dns.com/dns-query");
  endpoint.searchParams.set("name", name);
  endpoint.searchParams.set("type", type);
  const response = await fetch(endpoint, {
    headers: { accept: "application/dns-json" },
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) {
    throw new Error(`Cloudflare DNS-over-HTTPS returned HTTP ${response.status}.`);
  }

  const result: unknown = await response.json();
  if (typeof result !== "object" || result === null || !("Status" in result)) {
    throw new Error("Cloudflare DNS-over-HTTPS returned an invalid response.");
  }
  if (result.Status !== 0) {
    throw new Error(`Cloudflare DNS-over-HTTPS could not resolve the Atlas ${type} record.`);
  }
  if (!("Answer" in result) || !Array.isArray(result.Answer)) {
    return [];
  }
  return result.Answer.flatMap((answer: unknown) =>
    typeof answer === "object" &&
    answer !== null &&
    "data" in answer &&
    typeof answer.data === "string"
      ? [answer.data]
      : [],
  );
}

async function configureAtlasDnsFallback(mongoUri: string) {
  const match = mongoUri.match(/^mongodb\+srv:\/\/(?:[^@/]+@)?([^/?]+)/i);
  const hostname = match?.[1];
  if (!hostname) {
    return mongoUri;
  }

  const lookups = await Promise.allSettled([
    dns.promises.resolveSrv(`_mongodb._tcp.${hostname}`),
    dns.promises.resolveTxt(hostname),
  ]);
  const hasBadResponse = lookups.some(
    (result) =>
      result.status === "rejected" &&
      result.reason instanceof Error &&
      "code" in result.reason &&
      result.reason.code === "EBADRESP",
  );

  if (hasBadResponse) {
    dns.setServers(cloudflareDnsServers);
    console.warn("System DNS returned an invalid Atlas response; retrying DNS via Cloudflare.");
    return mongoUri;
  }

  const hasTimeout = lookups.some(
    (result) =>
      result.status === "rejected" &&
      result.reason instanceof Error &&
      "code" in result.reason &&
      result.reason.code === "ETIMEOUT",
  );
  if (!hasTimeout) {
    return mongoUri;
  }

  const [srvRecords, txtRecords] = await Promise.all([
    queryAtlasDnsOverHttps(`_mongodb._tcp.${hostname}`, "SRV"),
    queryAtlasDnsOverHttps(hostname, "TXT"),
  ]);
  const parentDomain = hostname.split(".").slice(1).join(".").toLowerCase();
  const seedHosts = srvRecords.flatMap((record) => {
    const fields = record.trim().split(/\s+/);
    if (fields.length !== 4 || !/^\d+$/.test(fields[2])) {
      return [];
    }
    const target = fields[3].replace(/\.$/, "");
    if (!parentDomain || !target.toLowerCase().endsWith(`.${parentDomain}`)) {
      return [];
    }
    return [`${target}:${fields[2]}`];
  });
  if (seedHosts.length === 0) {
    throw new Error("Cloudflare DNS-over-HTTPS returned no valid MongoDB Atlas seed hosts.");
  }

  const uriMatch = mongoUri.match(/^mongodb\+srv:\/\/([^/?#]*)(\/[^?#]*)?(\?[^#]*)?/i);
  if (!uriMatch) {
    throw new Error("Could not parse the MongoDB Atlas connection string.");
  }
  const authority = uriMatch[1];
  const credentials = authority.includes("@")
    ? `${authority.slice(0, authority.lastIndexOf("@"))}@`
    : "";
  const options = new URLSearchParams(
    txtRecords.map((record) => record.replace(/^"|"$/g, "")).join("&"),
  );
  new URLSearchParams(uriMatch[3]?.slice(1)).forEach((value, key) => {
    options.set(key, value);
  });
  if (!options.has("tls") && !options.has("ssl")) {
    options.set("tls", "true");
  }

  console.info("Atlas DNS resolved using the Cloudflare DNS-over-HTTPS fallback.");
  return `mongodb://${credentials}${seedHosts.join(",")}${uriMatch[2] ?? ""}?${options.toString()}`;
}

io.use(async (socket, next) => {
  try {
    const cookieHeader = socket.handshake.headers.cookie ?? "";
    const tokenCookie = cookieHeader.split(";").map((cookie) => cookie.trim())
      .find((cookie) => cookie.startsWith("servicehub_token="));
    if (!tokenCookie) {
      next(new Error("Admin sign-in is required."));
      return;
    }

    const token = decodeURIComponent(tokenCookie.slice("servicehub_token=".length));
    const secret = process.env.JWT_SECRET;
    if (!secret || Buffer.byteLength(secret) < 32) {
      throw new Error("JWT_SECRET must be at least 32 bytes long.");
    }
    const payload = jwt.verify(token, secret);
    if (typeof payload === "string" || typeof payload.sub !== "string" || payload.role !== "admin") {
      next(new Error("Administrator access is required."));
      return;
    }
    const admin = await User.findById(payload.sub).select("role status");
    if (!admin || admin.status === "Inactive" || admin.role !== "admin") {
      next(new Error("Administrator access is required."));
      return;
    }
    socket.join("admins");
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      next(new Error("Admin sign-in is required."));
      return;
    }
    next(error instanceof Error ? error : new Error("Could not authorize the live connection."));
  }
});

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
  })
);
app.use("/uploads/services", express.static(serviceImageDirectory, { dotfiles: "deny", index: false }));

app.use(express.json());
app.use(cookieParser());
app.use("/api/auth", authRouter);
app.use("/api/admin", adminRouter);
app.use("/api/chatbot", chatbotRouter);
app.use("/api/categories", categoriesRouter);
app.use("/api/reviews", reviewsRouter);
app.use("/api/services", servicesRouter);
app.use("/api/slots", slotsRouter);
app.use("/api/support", supportRouter);
app.use("/api/user", userRouter);

app.get("/", (req, res) => {
  res.json({
    status: "ok",
    message: "ServiceHub API is running successfully.",
  });
});

async function startServer() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error("MONGODB_URI is required to start the server.");
  }
  if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32) {
    throw new Error("JWT_SECRET must be set to a random value at least 32 bytes long.");
  }

  const resolvedMongoUri = await configureAtlasDnsFallback(mongoUri);
  await mongoose.connect(resolvedMongoUri);
  await seedServices();
  await seedCategories();
  await expireBookingReservations();
  const reservationCleanup = setInterval(() => {
    expireBookingReservations().catch((error: unknown) => {
      console.error("Could not release expired booking reservations.", error);
    });
  }, 60_000);
  reservationCleanup.unref();

  const port = Number(process.env.PORT ?? 5000);
  httpServer.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
  });
}

app.use(
  (
    error: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error("Unhandled request error:", error);
    res.status(500).json({ message: "An unexpected server error occurred." });
  },
);

startServer().catch((error: unknown) => {
  console.error("Server startup failed. Check required environment settings and Atlas access.");
  if (error instanceof Error) {
    const safeMessage = error.message.replace(
      /(mongodb(?:\+srv)?:\/\/)[^@\s]+@/gi,
      "$1[REDACTED]@",
    );
    console.error(`${error.name}: ${safeMessage}`);
  }
  process.exit(1);
});