import { Router } from "express";
import mongoose from "mongoose";
import { requireAdmin } from "../middleware/requireAdmin";
import { requireAuth } from "../middleware/requireAuth";
import { SupportMessage } from "../models/SupportMessage";
import { User } from "../models/User";
import { validateSupportContent } from "../supportValidation";

const router = Router();
const supportStatuses = ["New", "In Progress", "Resolved"] as const;

function requireCustomerRole(
  req: Parameters<typeof requireAuth>[0],
  res: Parameters<typeof requireAuth>[1],
  next: Parameters<typeof requireAuth>[2],
) {
  if (req.authUserRole !== "user") {
    res.status(403).json({ message: "Customer access is required." });
    return;
  }
  next();
}

function validConversationId(
  id: string | string[],
  res: Parameters<typeof requireAuth>[1],
): id is string {
  if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
    res.status(400).json({ message: "Invalid support conversation ID." });
    return false;
  }
  return true;
}

function normalizeStatus(status: string) {
  return status === "In progress" ? "In Progress" : status;
}

function isSupportStatus(
  status: unknown,
): status is (typeof supportStatuses)[number] {
  return typeof status === "string" && supportStatuses.some((value) => value === status);
}

function serializeConversation(conversation: {
  _id: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId | null;
  fullName: string;
  email: string;
  subject: string;
  message: string;
  messages: Array<{
    _id: mongoose.Types.ObjectId;
    senderRole: "user" | "admin";
    senderId: mongoose.Types.ObjectId;
    senderName: string;
    message: string;
    createdAt: Date;
  }>;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  const id = conversation._id.toString();
  return {
    id,
    userId: conversation.userId?.toString() ?? null,
    fullName: conversation.fullName,
    email: conversation.email,
    subject: conversation.subject,
    status: normalizeStatus(conversation.status),
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
    messages: [
      {
        id: `${id}-initial`,
        senderRole: "user" as const,
        senderId: conversation.userId?.toString() ?? null,
        senderName: conversation.fullName,
        message: conversation.message,
        createdAt: conversation.createdAt,
      },
      ...conversation.messages.map((entry) => ({
        id: entry._id.toString(),
        senderRole: entry.senderRole,
        senderId: entry.senderId.toString(),
        senderName: entry.senderName,
        message: entry.message,
        createdAt: entry.createdAt,
      })),
    ],
  };
}

function serializeSummary(conversation: Parameters<typeof serializeConversation>[0]) {
  const latestMessage = conversation.messages.at(-1);
  return {
    id: conversation._id.toString(),
    userId: conversation.userId?.toString() ?? null,
    fullName: conversation.fullName,
    email: conversation.email,
    subject: conversation.subject,
    status: normalizeStatus(conversation.status),
    latestMessage: latestMessage?.message ?? conversation.message,
    latestMessageRole: latestMessage?.senderRole ?? "user",
    messageCount: conversation.messages.length + 1,
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
  };
}

router.post("/", requireAuth, requireCustomerRole, async (req, res, next) => {
  const userId = req.authUserId;
  if (!userId) {
    res.status(401).json({ message: "Sign-in is required." });
    return;
  }

  const validation = validateSupportContent(req.body);
  if (!validation.ok) {
    res.status(400).json({ message: validation.error });
    return;
  }

  try {
    const user = await User.findById(userId).select("fullName email");
    if (!user) {
      res.status(401).json({ message: "Your account could not be found." });
      return;
    }

    const conversation = await SupportMessage.create({
      userId: user._id,
      fullName: user.fullName,
      email: user.email,
      subject: validation.subject,
      message: validation.message,
    });
    res.status(201).json({
      message: "Your support conversation has been created.",
      conversation: serializeConversation(conversation),
    });
  } catch (error) {
    next(error);
  }
});

router.get("/mine", requireAuth, requireCustomerRole, async (req, res, next) => {
  const userId = req.authUserId;
  if (!userId) {
    res.status(401).json({ message: "Sign-in is required." });
    return;
  }
  try {
    const conversations = await SupportMessage.find({ userId })
      .sort({ updatedAt: -1 });
    res.json({ conversations: conversations.map(serializeSummary) });
  } catch (error) {
    next(error);
  }
});

router.get("/mine/:id", requireAuth, requireCustomerRole, async (req, res, next) => {
  const conversationId = req.params.id;
  if (!validConversationId(conversationId, res)) return;
  const userId = req.authUserId;
  if (!userId) {
    res.status(401).json({ message: "Sign-in is required." });
    return;
  }
  try {
    const conversation = await SupportMessage.findOne({
      _id: conversationId,
      userId,
    });
    if (!conversation) {
      res.status(404).json({ message: "Support conversation not found." });
      return;
    }
    res.json({ conversation: serializeConversation(conversation) });
  } catch (error) {
    next(error);
  }
});

router.post(
  "/mine/:id/messages",
  requireAuth,
  requireCustomerRole,
  async (req, res, next) => {
    const conversationId = req.params.id;
    if (!validConversationId(conversationId, res)) return;
    const userId = req.authUserId;
    if (!userId) {
      res.status(401).json({ message: "Sign-in is required." });
      return;
    }

    const validation = validateSupportContent(req.body, false);
    if (!validation.ok) {
      res.status(400).json({ message: validation.error });
      return;
    }

    try {
      const [conversation, user] = await Promise.all([
        SupportMessage.findOne({ _id: conversationId, userId }),
        User.findById(userId).select("fullName"),
      ]);
      if (!conversation || !user) {
        res.status(404).json({ message: "Support conversation not found." });
        return;
      }

      conversation.messages.push({
        senderRole: "user",
        senderId: user._id,
        senderName: user.fullName,
        message: validation.message,
      });
      if (conversation.status === "Resolved") conversation.status = "New";
      await conversation.save();
      res.status(201).json({
        message: "Your reply has been added.",
        conversation: serializeConversation(conversation),
      });
    } catch (error) {
      next(error);
    }
  },
);

router.get("/admin", requireAdmin, async (_req, res, next) => {
  try {
    const conversations = await SupportMessage.find().sort({ updatedAt: -1 });
    res.json({ conversations: conversations.map(serializeSummary) });
  } catch (error) {
    next(error);
  }
});

router.get("/admin/:id", requireAdmin, async (req, res, next) => {
  const conversationId = req.params.id;
  if (!validConversationId(conversationId, res)) return;
  try {
    const conversation = await SupportMessage.findById(conversationId);
    if (!conversation) {
      res.status(404).json({ message: "Support conversation not found." });
      return;
    }
    res.json({ conversation: serializeConversation(conversation) });
  } catch (error) {
    next(error);
  }
});

router.post("/admin/:id/messages", requireAdmin, async (req, res, next) => {
  const conversationId = req.params.id;
  if (!validConversationId(conversationId, res)) return;
  const adminId = req.authUserId;
  if (!adminId) {
    res.status(401).json({ message: "Administrator sign-in is required." });
    return;
  }

  const validation = validateSupportContent(req.body, false);
  if (!validation.ok) {
    res.status(400).json({ message: validation.error });
    return;
  }

  try {
    const [conversation, admin] = await Promise.all([
      SupportMessage.findById(conversationId),
      User.findById(adminId).select("fullName"),
    ]);
    if (!conversation) {
      res.status(404).json({ message: "Support conversation not found." });
      return;
    }
    if (!admin) {
      res.status(401).json({ message: "Administrator account could not be found." });
      return;
    }
    if (!conversation.userId) {
      res.status(409).json({ message: "This older conversation is not linked to a customer account." });
      return;
    }

    conversation.messages.push({
      senderRole: "admin",
      senderId: admin._id,
      senderName: admin.fullName,
      message: validation.message,
    });
    conversation.status = "In Progress";
    await conversation.save();
    res.status(201).json({
      message: "Your reply has been sent.",
      conversation: serializeConversation(conversation),
    });
  } catch (error) {
    next(error);
  }
});

router.patch("/admin/:id/status", requireAdmin, async (req, res, next) => {
  const conversationId = req.params.id;
  if (!validConversationId(conversationId, res)) return;
  const body: unknown = req.body;
  const status =
    typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>).status
      : undefined;
  if (!isSupportStatus(status)) {
    res.status(400).json({ message: "Choose New, In Progress, or Resolved." });
    return;
  }

  try {
    const conversation = await SupportMessage.findById(conversationId);
    if (!conversation) {
      res.status(404).json({ message: "Support conversation not found." });
      return;
    }
    conversation.status = status;
    await conversation.save();
    res.json({
      message: "Support conversation status updated.",
      conversation: serializeConversation(conversation),
    });
  } catch (error) {
    next(error);
  }
});

export default router;
