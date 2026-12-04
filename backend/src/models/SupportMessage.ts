import mongoose, { Schema } from "mongoose";

const supportMessageSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    subject: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    messages: {
      type: [
        new Schema(
          {
            senderRole: { type: String, enum: ["user", "admin"], required: true },
            senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
            senderName: { type: String, required: true, trim: true, maxlength: 100 },
            message: { type: String, required: true, trim: true, maxlength: 3000 },
            createdAt: { type: Date, default: Date.now, required: true },
          },
          { _id: true },
        ),
      ],
      default: [],
    },
    status: {
      type: String,
      enum: ["New", "In Progress", "In progress", "Resolved"],
      default: "New",
    },
  },
  { timestamps: true },
);

export const SupportMessage = mongoose.model("SupportMessage", supportMessageSchema);
