import { Router } from "express";
import type { Response } from "express";
import mongoose from "mongoose";
import {
  activeAssignmentBookingStatuses,
  estimateServiceDurationMinutes,
  getScheduleBounds,
  schedulesOverlap,
} from "../bookingAssignment";
import { Booking } from "../models/Booking";
import { Staff } from "../models/Staff";
import { Subcategory } from "../models/Subcategory";

const router = Router();
const noAvailableStaffMessage =
  "Sorry! No staff members are currently available for this service at your selected date and time. Please choose another schedule.";

function isRequestBody(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isActiveBooking(status: string) {
  return activeAssignmentBookingStatuses.includes(
    status as (typeof activeAssignmentBookingStatuses)[number],
  );
}

function validateBookingId(id: string, res: Response) {
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ message: "Invalid booking ID." });
    return false;
  }
  return true;
}

router.get("/:id", async (req, res, next) => {
  if (!validateBookingId(req.params.id, res)) return;
  try {
    const booking = await Booking.findById(req.params.id).lean();
    if (!booking) {
      res.status(404).json({ message: "Booking not found." });
      return;
    }
    res.json({
      booking: {
        ...booking,
        assignmentStatus: booking.assignmentStatus ?? "Unassigned",
        assignedStaffId: booking.assignedStaffId ?? null,
        assignedStaffCode: booking.assignedStaffCode ?? "",
        assignedStaffName: booking.assignedStaffName ?? "",
        assignmentHistory: booking.assignmentHistory ?? [],
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get("/:id/available-staff", async (req, res, next) => {
  if (!validateBookingId(req.params.id, res)) return;
  try {
    const booking = await Booking.findById(req.params.id).lean();
    if (!booking) {
      res.status(404).json({ message: "Booking not found." });
      return;
    }
    if (!isActiveBooking(booking.status)) {
      res.status(409).json({ message: "Staff can only be assigned to an active booking." });
      return;
    }
    if (!booking.categoryId) {
      res.status(409).json({ message: "The booking service category could not be determined." });
      return;
    }

    const subcategory = booking.subcategoryId
      ? await Subcategory.findById(booking.subcategoryId).select("duration").lean()
      : null;
    const requestedSchedule = {
      ...booking,
      durationMinutes: estimateServiceDurationMinutes(
        subcategory?.duration ?? "",
        booking.startTime,
        booking.endTime,
      ),
    };
    const { end } = getScheduleBounds(requestedSchedule);
    const staff = await Staff.find({ categoryId: booking.categoryId, status: "Active" })
      .select("_id staffId fullName phone")
      .sort({ staffId: 1 })
      .lean();
    if (staff.length === 0) {
      res.json({ availableStaff: [], message: noAvailableStaffMessage });
      return;
    }

    const assignedBookings = await Booking.find({
      _id: { $ne: booking._id },
      assignmentStatus: "Assigned",
      assignedStaffId: { $in: staff.map((member) => member._id) },
      status: { $in: activeAssignmentBookingStatuses },
      date: { $lt: end },
    })
      .select("assignedStaffId assignmentDurationMinutes date startTime endTime")
      .lean();

    const availableStaff = staff.filter((member) =>
      !assignedBookings.some((assigned) =>
        assigned.assignedStaffId?.toString() === member._id.toString() &&
        schedulesOverlap(requestedSchedule, {
          ...assigned,
          durationMinutes: assigned.assignmentDurationMinutes ?? undefined,
        }),
      ),
    );
    res.json({
      availableStaff,
      message: availableStaff.length === 0 ? noAvailableStaffMessage : undefined,
    });
  } catch (error) {
    next(error);
  }
});

router.patch("/:id/assignment", async (req, res, next) => {
  if (!validateBookingId(req.params.id, res)) return;
  const body = isRequestBody(req.body) ? req.body : {};
  const { staffId } = body;
  if (typeof staffId !== "string" || !mongoose.isValidObjectId(staffId)) {
    res.status(400).json({ message: "Choose a valid staff member." });
    return;
  }
  if (!req.authUserId) {
    res.status(401).json({ message: "Administrator access is required." });
    return;
  }

  const session = await mongoose.startSession();
  try {
    let updatedBooking: InstanceType<typeof Booking> | null = null;
    await session.withTransaction(async () => {
      const booking = await Booking.findById(req.params.id).session(session);
      if (!booking) return;
      if (!isActiveBooking(booking.status)) {
        throw new AssignmentConflict("Staff can only be assigned to an active booking.");
      }
      if (!booking.categoryId) {
        throw new AssignmentConflict("The booking service category could not be determined.");
      }
      if (booking.assignedStaffId?.toString() === staffId) {
        throw new AssignmentConflict("This staff member is already assigned to the booking.");
      }

      const staff = await Staff.findOneAndUpdate(
        { _id: staffId, categoryId: booking.categoryId, status: "Active" },
        { $inc: { assignmentVersion: 1 } },
        { returnDocument: "after", session },
      );
      if (!staff) throw new AssignmentConflict(noAvailableStaffMessage);

      const subcategory = booking.subcategoryId
        ? await Subcategory.findById(booking.subcategoryId).select("duration").session(session).lean()
        : null;
      const durationMinutes = estimateServiceDurationMinutes(
        subcategory?.duration ?? "",
        booking.startTime,
        booking.endTime,
      );
      const requestedSchedule = { ...booking.toObject(), durationMinutes };
      const { end } = getScheduleBounds(requestedSchedule);
      const existingAssignments = await Booking.find({
        _id: { $ne: booking._id },
        assignmentStatus: "Assigned",
        assignedStaffId: staff._id,
        status: { $in: activeAssignmentBookingStatuses },
        date: { $lt: end },
      })
        .select("assignmentDurationMinutes date startTime endTime")
        .session(session)
        .lean();
      if (existingAssignments.some((assigned) =>
        schedulesOverlap(requestedSchedule, {
          ...assigned,
          durationMinutes: assigned.assignmentDurationMinutes ?? undefined,
        }),
      )) {
        throw new AssignmentConflict(noAvailableStaffMessage);
      }

      const previousStaffId = booking.assignedStaffId?.toString();
      booking.assignmentStatus = "Assigned";
      booking.assignedStaffId = staff._id;
      booking.assignedStaffCode = staff.staffId;
      booking.assignedStaffName = staff.fullName;
      booking.assignmentDurationMinutes = durationMinutes;
      booking.assignmentHistory.push({
        action: previousStaffId ? "Reassigned" : "Assigned",
        staffId: staff._id,
        staffCode: staff.staffId,
        staffName: staff.fullName,
        changedBy: new mongoose.Types.ObjectId(req.authUserId),
        changedAt: new Date(),
      });
      updatedBooking = await booking.save({ session });
    });
    if (!updatedBooking) {
      res.status(404).json({ message: "Booking not found." });
      return;
    }
    res.json({ booking: updatedBooking });
  } catch (error) {
    if (error instanceof AssignmentConflict) {
      res.status(409).json({ message: error.message });
      return;
    }
    next(error);
  } finally {
    await session.endSession();
  }
});

router.delete("/:id/assignment", async (req, res, next) => {
  if (!validateBookingId(req.params.id, res)) return;
  if (!req.authUserId) {
    res.status(401).json({ message: "Administrator access is required." });
    return;
  }

  const session = await mongoose.startSession();
  try {
    let updatedBooking: InstanceType<typeof Booking> | null = null;
    await session.withTransaction(async () => {
      const booking = await Booking.findById(req.params.id).session(session);
      if (!booking) return;
      if (booking.assignmentStatus === "Assigned" && booking.assignedStaffId) {
        booking.assignmentHistory.push({
          action: "Removed",
          staffId: booking.assignedStaffId,
          staffCode: booking.assignedStaffCode,
          staffName: booking.assignedStaffName,
          changedBy: new mongoose.Types.ObjectId(req.authUserId),
          changedAt: new Date(),
        });
      }
      booking.assignmentStatus = "Unassigned";
      booking.assignedStaffId = null;
      booking.assignedStaffCode = "";
      booking.assignedStaffName = "";
      booking.assignmentDurationMinutes = null;
      updatedBooking = await booking.save({ session });
    });
    if (!updatedBooking) {
      res.status(404).json({ message: "Booking not found." });
      return;
    }
    res.json({ booking: updatedBooking });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
});

class AssignmentConflict extends Error {}

export default router;
