import mongoose, { Schema } from "mongoose";

const staffSchema = new Schema(
  {
    staffId: { type: String, required: true, unique: true, trim: true, maxlength: 20 },
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    status: { type: String, enum: ["Active", "Inactive"], default: "Active", index: true },
    assignmentVersion: { type: Number, required: true, default: 0 },
  },
  { timestamps: true },
);

staffSchema.index({ categoryId: 1, status: 1 });

export const Staff = mongoose.model("Staff", staffSchema);
