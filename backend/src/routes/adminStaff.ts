import { Router } from "express";
import type { Response } from "express";
import mongoose from "mongoose";
import { activeAssignmentBookingStatuses } from "../bookingAssignment";
import { Booking } from "../models/Booking";
import { Category } from "../models/Category";
import { Staff } from "../models/Staff";
import { StaffSequence } from "../models/StaffSequence";
import {
  isNonEmptyString,
  isStaffPhoneNumber,
  isStaffStatus,
} from "../staffValidation";

const router = Router();

function isRequestBody(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function handleDuplicateStaffId(error: unknown, res: Response) {
  if (
    error instanceof mongoose.mongo.MongoServerError &&
    error.code === 11000
  ) {
    res.status(409).json({ message: "A staff member with this Staff ID already exists." });
    return true;
  }
  return false;
}

async function nextStaffSequence() {
  try {
    const sequence = await StaffSequence.findOneAndUpdate(
      { _id: "staff" },
      { $inc: { value: 1 } },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );
    if (!sequence) throw new Error("Could not generate a Staff ID.");
    return sequence;
  } catch (error) {
    if (!(error instanceof mongoose.mongo.MongoServerError) || error.code !== 11000) {
      throw error;
    }
    const sequence = await StaffSequence.findOneAndUpdate(
      { _id: "staff" },
      { $inc: { value: 1 } },
      { returnDocument: "after" },
    );
    if (!sequence) throw new Error("Could not generate a Staff ID.");
    return sequence;
  }
}

router.get("/categories", async (_req, res, next) => {
  try {
    const categories = await Category.find()
      .select("_id name status")
      .sort({ name: 1 })
      .lean();
    res.json({ categories });
  } catch (error) {
    next(error);
  }
});

router.get("/", async (_req, res, next) => {
  try {
    const staff = await Staff.find()
      .populate("categoryId", "name")
      .sort({ staffId: 1 })
      .lean();
    res.json({ staff });
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  const body = isRequestBody(req.body) ? req.body : {};
  const { fullName, phone, address, categoryId, status } = body;
  if (
    !isNonEmptyString(fullName, 100) ||
    !isStaffPhoneNumber(phone) ||
    !isNonEmptyString(address, 300) ||
    typeof categoryId !== "string" ||
    !mongoose.isValidObjectId(categoryId) ||
    (status !== undefined && !isStaffStatus(status))
  ) {
    res.status(400).json({ message: "Provide a valid name, phone number, address, service category, and status." });
    return;
  }

  try {
    const category = await Category.findOne({ _id: categoryId, status: "Active" }).select("_id");
    if (!category) {
      res.status(400).json({ message: "Choose an active service category." });
      return;
    }

    const sequence = await nextStaffSequence();

    const staff = await Staff.create({
      staffId: `STF-${String(sequence.value).padStart(3, "0")}`,
      fullName: fullName.trim(),
      phone: phone.trim(),
      address: address.trim(),
      categoryId: category._id,
      status: status === "Inactive" ? "Inactive" : "Active",
    });
    res.status(201).json({ staff });
  } catch (error) {
    if (handleDuplicateStaffId(error, res)) return;
    next(error);
  }
});

router.patch("/:id", async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ message: "Invalid staff ID." });
    return;
  }

  if (!isRequestBody(req.body)) {
    res.status(400).json({ message: "Provide staff fields to update." });
    return;
  }
  const body = req.body;
  const update: Record<string, string | mongoose.Types.ObjectId> = {};
  if (body.fullName !== undefined) {
    if (!isNonEmptyString(body.fullName, 100)) {
      res.status(400).json({ message: "Enter a valid staff name." });
      return;
    }
    update.fullName = body.fullName.trim();
  }
  if (body.phone !== undefined) {
    if (!isStaffPhoneNumber(body.phone)) {
      res.status(400).json({ message: "Enter a valid phone number." });
      return;
    }
    update.phone = body.phone.trim();
  }
  if (body.address !== undefined) {
    if (!isNonEmptyString(body.address, 300)) {
      res.status(400).json({ message: "Enter a valid staff address." });
      return;
    }
    update.address = body.address.trim();
  }
  if (body.categoryId !== undefined) {
    if (typeof body.categoryId !== "string" || !mongoose.isValidObjectId(body.categoryId)) {
      res.status(400).json({ message: "Choose a valid service category." });
      return;
    }
    update.categoryId = new mongoose.Types.ObjectId(body.categoryId);
  }
  if (body.status !== undefined) {
    if (!isStaffStatus(body.status)) {
      res.status(400).json({ message: "Choose Active or Inactive status." });
      return;
    }
    update.status = body.status;
  }
  if (Object.keys(update).length === 0) {
    res.status(400).json({ message: "Provide at least one valid staff field to update." });
    return;
  }

  const session = await mongoose.startSession();
  try {
    let result: InstanceType<typeof Staff> | null = null;
    await session.withTransaction(async () => {
      const staff = await Staff.findOneAndUpdate(
        { _id: req.params.id },
        { $inc: { assignmentVersion: 1 } },
        { returnDocument: "after", session },
      );
      if (!staff) return;

      const changesCategory = update.categoryId !== undefined &&
        staff.categoryId?.toString() !== update.categoryId.toString();
      const deactivating = update.status === "Inactive" && staff.status !== "Inactive";
      if (changesCategory) {
        const category = await Category.findOne({
          _id: update.categoryId,
          status: "Active",
        }).session(session);
        if (!category) {
          throw new InvalidStaffCategory("Choose an active service category.");
        }
      }
      if (changesCategory || deactivating) {
        const activeAssignment = await Booking.exists({
          $or: [
            { assignedStaffIds: staff._id },
            { assignedStaffId: staff._id },
          ],
          assignmentStatus: "Assigned",
          status: { $in: activeAssignmentBookingStatuses },
        }).session(session);
        if (activeAssignment) {
          throw new StaffAssignmentConflict(
            "This staff member has active booking assignments. Reassign or remove them before changing their category or deactivating them.",
          );
        }
      }

      Object.assign(staff, update);
      result = await staff.save({ session });
    });
    if (!result) {
      res.status(404).json({ message: "Staff member not found." });
      return;
    }
    res.json({ staff: result });
  } catch (error) {
    if (error instanceof StaffAssignmentConflict) {
      res.status(409).json({ message: error.message });
      return;
    }
    if (error instanceof InvalidStaffCategory) {
      res.status(400).json({ message: error.message });
      return;
    }
    next(error);
  } finally {
    await session.endSession();
  }
});

router.delete("/:id", async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ message: "Invalid staff ID." });
    return;
  }

  const session = await mongoose.startSession();
  try {
    let deactivated = false;
    await session.withTransaction(async () => {
      const staff = await Staff.findOneAndUpdate(
        { _id: req.params.id },
        { $inc: { assignmentVersion: 1 } },
        { returnDocument: "after", session },
      );
      if (!staff) return;

      const activeAssignment = await Booking.exists({
        $or: [
          { assignedStaffIds: staff._id },
          { assignedStaffId: staff._id },
        ],
        assignmentStatus: "Assigned",
        status: { $in: activeAssignmentBookingStatuses },
      }).session(session);
      if (activeAssignment) {
        throw new StaffAssignmentConflict(
          "This staff member has active booking assignments. Reassign or remove them before deleting the staff member.",
        );
      }

      staff.status = "Inactive";
      await staff.save({ session });
      deactivated = true;
    });
    if (!deactivated) {
      res.status(404).json({ message: "Staff member not found." });
      return;
    }
    res.json({ message: "Staff member deactivated. Booking history has been preserved." });
  } catch (error) {
    if (error instanceof StaffAssignmentConflict) {
      res.status(409).json({ message: error.message });
      return;
    }
    next(error);
  } finally {
    await session.endSession();
  }
});

class StaffAssignmentConflict extends Error {}
class InvalidStaffCategory extends Error {}

export default router;
