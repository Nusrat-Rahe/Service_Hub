import mongoose, { Schema } from "mongoose";

const staffSequenceSchema = new Schema({
  _id: { type: String, required: true },
  value: { type: Number, required: true, default: 0 },
});

export const StaffSequence = mongoose.model("StaffSequence", staffSequenceSchema);
