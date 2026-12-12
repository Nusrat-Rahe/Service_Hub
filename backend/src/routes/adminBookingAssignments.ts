import { Router } from "express";
import type { Response } from "express";
import mongoose from "mongoose";
import {
  activeAssignmentBookingStatuses,
  estimateServiceDurationMinutes,
  getScheduleBounds,
  schedulesOverlap,
} from "../bookingAssignment";
import {
  getAssignedStaffIds,
  parseStaffAssignmentIds,
} from "../bookingStaffAssignment";
import { Booking } from "../models/Booking";
import { Staff } from "../models/Staff";
import { Subcategory } from "../models/Subcategory";

const router = Router();
const noAvailableStaffMessage =
  "Sorry! No staff members are currently available for this service at your selected date and time. Please choose another schedule.";

type AssignmentStaffMember = {
  staffId: mongoose.Types.ObjectId;
  staffCode: string;
  staffName: string;
};

type BookingAssignmentFields = {
  assignedStaffIds?: Array<mongoose.Types.ObjectId | string> | null;
  assignedStaffMembers?: Array<{
    staffId: mongoose.Types.ObjectId | string;
    staffCode?: string;
    staffName?: string;
  }> | null;
  assignedStaffId?: mongoose.Types.ObjectId | string | null;
  assignedStaffCode?: string;
  assignedStaffName?: string;
};

function isRequestBody(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getAssignmentStaffMembers(booking: BookingAssignmentFields): AssignmentStaffMember[] {
  const snapshots = new Map(
    (booking.assignedStaffMembers ?? []).map((member) => [
      member.staffId.toString().toLowerCase(),
      {
        staffCode: member.staffCode ?? "",
        staffName: member.staffName ?? "",
      },
    ]),
  );
  return getAssignedStaffIds(booking).map((staffId) => {
    const snapshot = snapshots.get(staffId);
    const isLegacyStaff = booking.assignedStaffId?.toString().toLowerCase() === staffId;
    return {
      staffId: new mongoose.Types.ObjectId(staffId),
      staffCode: snapshot?.staffCode || (isLegacyStaff ? booking.assignedStaffCode ?? "" : ""),
      staffName: snapshot?.staffName || (isLegacyStaff ? booking.assignedStaffName ?? "" : ""),
    };
  });
}

async function resolveAssignmentStaffMembers(booking: BookingAssignmentFields) {
  const members = getAssignmentStaffMembers(booking);
  const staff = members.length
    ? await Staff.find({ _id: { $in: members.map((member) => member.staffId) } })
      .select("_id staffId fullName")
      .lean()
    : [];
  const staffById = new Map(staff.map((member) => [
    member._id.toString().toLowerCase(),
    { staffCode: member.staffId, staffName: member.fullName },
  ]));
  return members.map((member) => {
    const found = staffById.get(member.staffId.toString().toLowerCase());
    return {
      staffId: member.staffId.toString(),
      staffCode: member.staffCode || found?.staffCode || "",
      staffName: member.staffName || found?.staffName || "",
    };
  });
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
    const assignedStaffIds = getAssignedStaffIds(booking);
    const assignedStaffMembers = await resolveAssignmentStaffMembers(booking);
    res.json({
      booking: {
        ...booking,
        assignmentStatus: booking.assignmentStatus ?? "Unassigned",
        assignedStaffIds,
        assignedStaffMembers,
        assignedStaffId: booking.assignedStaffId?.toString() ?? assignedStaffIds[0] ?? null,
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

    const staffObjectIds = staff.map((member) => member._id);
    const assignedBookings = await Booking.find({
      _id: { $ne: booking._id },
      assignmentStatus: "Assigned",
      $or: [
        { assignedStaffIds: { $in: staffObjectIds } },
        { assignedStaffId: { $in: staffObjectIds } },
      ],
      status: { $in: activeAssignmentBookingStatuses },
      date: { $lt: end },
    })
      .select("assignedStaffIds assignedStaffId assignmentDurationMinutes date startTime endTime")
      .lean();

    const availableStaff = staff.filter((member) =>
      !assignedBookings.some((assigned) =>
        getAssignedStaffIds(assigned).includes(member._id.toString().toLowerCase()) &&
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

router.delete("/:id", async (req, res, next) => {
  if (!validateBookingId(req.params.id, res)) return;
  if (!req.authUserId) {
    res.status(401).json({ message: "Administrator access is required." });
    return;
  }
  try {
    const booking = await Booking.findOneAndUpdate(
      { _id: req.params.id, archivedAt: null },
      {
        $set: {
          archivedAt: new Date(),
          archivedBy: new mongoose.Types.ObjectId(req.authUserId),
        },
      },
      { returnDocument: "after" },
    ).select("_id");
    if (!booking) {
      const exists = await Booking.exists({ _id: req.params.id });
      res.status(exists ? 409 : 404).json({
        message: exists ? "This booking is already archived." : "Booking not found.",
      });
      return;
    }
    res.json({
      message: "Booking archived from the admin list. Booking and related history were preserved.",
    });
  } catch (error) {
    next(error);
  }
});

router.patch("/:id/assignment", async (req, res, next) => {
  if (!validateBookingId(req.params.id, res)) return;
  const body = isRequestBody(req.body) ? req.body : {};
  const parsedStaffIds = parseStaffAssignmentIds(body);
  if (!parsedStaffIds.staffIds) {
    res.status(400).json({ message: parsedStaffIds.error });
    return;
  }
  const staffIds = parsedStaffIds.staffIds;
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

      const selectedStaff: Array<InstanceType<typeof Staff>> = [];
      for (const staffId of staffIds) {
        const staff = await Staff.findOneAndUpdate(
          { _id: staffId, categoryId: booking.categoryId, status: "Active" },
          { $inc: { assignmentVersion: 1 } },
          { returnDocument: "after", session },
        );
        if (!staff) {
          throw new AssignmentConflict(
            "One or more selected staff members are no longer active or eligible for this booking.",
          );
        }
        selectedStaff.push(staff);
      }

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
      const selectedStaffIdSet = new Set(staffIds);
      const existingAssignments = await Booking.find({
        _id: { $ne: booking._id },
        assignmentStatus: "Assigned",
        $or: [
          { assignedStaffIds: { $in: selectedStaff.map((staff) => staff._id) } },
          { assignedStaffId: { $in: selectedStaff.map((staff) => staff._id) } },
        ],
        status: { $in: activeAssignmentBookingStatuses },
        date: { $lt: end },
      })
        .select("assignedStaffIds assignedStaffId assignmentDurationMinutes date startTime endTime")
        .session(session)
        .lean();
      if (existingAssignments.some((assigned) =>
        getAssignedStaffIds(assigned).some((staffId) => selectedStaffIdSet.has(staffId)) &&
          schedulesOverlap(requestedSchedule, {
            ...assigned,
            durationMinutes: assigned.assignmentDurationMinutes ?? undefined,
          }),
      )) {
        throw new AssignmentConflict(noAvailableStaffMessage);
      }

      const previousMembers = getAssignmentStaffMembers(booking);
      const previousStaffIdSet = new Set(previousMembers.map((member) => member.staffId.toString()));
      const nextMembers = selectedStaff.map((staff) => ({
        staffId: staff._id,
        staffCode: staff.staffId,
        staffName: staff.fullName,
      }));
      const nextStaffIdSet = new Set(nextMembers.map((member) => member.staffId.toString()));
      const changedBy = new mongoose.Types.ObjectId(req.authUserId);
      const changedAt = new Date();

      for (const member of previousMembers) {
        if (!nextStaffIdSet.has(member.staffId.toString())) {
          booking.assignmentHistory.push({
            action: "Removed",
            staffId: member.staffId,
            staffCode: member.staffCode,
            staffName: member.staffName,
            changedBy,
            changedAt,
          });
        }
      }
      for (const member of nextMembers) {
        if (!previousStaffIdSet.has(member.staffId.toString())) {
          booking.assignmentHistory.push({
            action: previousMembers.length > 0 ? "Reassigned" : "Assigned",
            staffId: member.staffId,
            staffCode: member.staffCode,
            staffName: member.staffName,
            changedBy,
            changedAt,
          });
        }
      }

      booking.assignmentStatus = "Assigned";
      booking.assignedStaffIds = selectedStaff.map((staff) => staff._id);
      booking.set("assignedStaffMembers", nextMembers);
      booking.assignedStaffId = nextMembers[0]?.staffId ?? null;
      booking.assignedStaffCode = nextMembers[0]?.staffCode ?? "";
      booking.assignedStaffName = nextMembers[0]?.staffName ?? "";
      booking.assignmentDurationMinutes = durationMinutes;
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
      const assignedStaffMembers = getAssignmentStaffMembers(booking);
      const changedBy = new mongoose.Types.ObjectId(req.authUserId);
      const changedAt = new Date();
      for (const member of assignedStaffMembers) {
        booking.assignmentHistory.push({
          action: "Removed",
          staffId: member.staffId,
          staffCode: member.staffCode,
          staffName: member.staffName,
          changedBy,
          changedAt,
        });
      }
      booking.assignmentStatus = "Unassigned";
      booking.assignedStaffIds = [];
      booking.set("assignedStaffMembers", []);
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
