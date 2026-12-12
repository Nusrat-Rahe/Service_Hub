import mongoose, { Schema } from "mongoose";

const assignmentHistorySchema = new Schema(
  {
    action: { type: String, enum: ["Assigned", "Reassigned", "Removed"], required: true },
    staffId: { type: Schema.Types.ObjectId, ref: "Staff", default: null },
    staffCode: { type: String, trim: true, maxlength: 20, default: "" },
    staffName: { type: String, trim: true, maxlength: 100, default: "" },
    changedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    changedAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const assignedStaffMemberSchema = new Schema(
  {
    staffId: { type: Schema.Types.ObjectId, ref: "Staff", required: true },
    staffCode: { type: String, trim: true, maxlength: 20, default: "" },
    staffName: { type: String, trim: true, maxlength: 100, default: "" },
  },
  { _id: false },
);

const bookingSchema = new Schema(
  {
    bookingId: { type: String, required: true, unique: true, trim: true },
    customerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    customerName: { type: String, required: true, trim: true, maxlength: 100 },
    customerEmail: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    serviceName: { type: String, required: true, trim: true, maxlength: 100 },
    serviceId: { type: Schema.Types.ObjectId, ref: "Service", required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", default: null },
    subcategoryId: { type: Schema.Types.ObjectId, ref: "Subcategory", default: null },
    slotId: { type: Schema.Types.ObjectId, ref: "Slot", required: true, index: true },
    phone: { type: String, trim: true, maxlength: 30, default: "" },
    date: { type: Date, required: true },
    startTime: { type: String, required: true, trim: true },
    endTime: { type: String, required: true, trim: true },
    categoryName: { type: String, trim: true, maxlength: 80, default: "" },
    subcategoryName: { type: String, trim: true, maxlength: 100, default: "" },
    serviceTypeName: { type: String, trim: true, maxlength: 100, default: "" },
    reservationExpiresAt: { type: Date, default: null, index: true },
    cancellationReason: { type: String, trim: true, maxlength: 300, default: null },
    cancelledAt: { type: Date, default: null },
    paymentMethod: { type: String, enum: ["bkash", "card", "cod", "bkash_demo", "card_demo"], default: null },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    notes: { type: String, trim: true, maxlength: 1000, default: "" },
    price: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["Pending", "Confirmed", "In Progress", "Completed", "Cancelled"], default: "Pending" },
    paymentStatus: { type: String, enum: ["Pending", "Paid", "Failed", "Refunded"], default: "Pending" },
    archivedAt: { type: Date, default: null, index: true },
    archivedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    assignmentStatus: { type: String, enum: ["Unassigned", "Assigned"], default: "Unassigned", index: true },
    assignedStaffIds: { type: [{ type: Schema.Types.ObjectId, ref: "Staff" }], default: [] },
    assignedStaffMembers: { type: [assignedStaffMemberSchema], default: [] },
    assignedStaffId: { type: Schema.Types.ObjectId, ref: "Staff", default: null },
    assignedStaffCode: { type: String, trim: true, maxlength: 20, default: "" },
    assignedStaffName: { type: String, trim: true, maxlength: 100, default: "" },
    assignmentDurationMinutes: { type: Number, min: 1, default: null },
    assignmentHistory: { type: [assignmentHistorySchema], default: [] },
  },
  { timestamps: true },
);

bookingSchema.index({ assignedStaffId: 1, assignmentStatus: 1, status: 1, date: 1 });
bookingSchema.index({ assignedStaffIds: 1, assignmentStatus: 1, status: 1, date: 1 });

export const Booking = mongoose.model("Booking", bookingSchema);
