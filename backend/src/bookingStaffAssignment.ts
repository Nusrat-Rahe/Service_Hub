import mongoose from "mongoose";

const objectIdPattern = /^[\da-f]{24}$/i;

export type StaffAssignmentIdParseResult =
  | { staffIds: string[]; error?: never }
  | { staffIds?: never; error: string };

export function parseStaffAssignmentIds(
  body: Record<string, unknown>,
): StaffAssignmentIdParseResult {
  const requested = body.staffIds === undefined
    ? body.staffId === undefined ? null : [body.staffId]
    : body.staffIds;
  if (!Array.isArray(requested) || requested.length === 0) {
    return { error: "Select at least one staff member." };
  }
  if (!requested.every((id) => typeof id === "string" && objectIdPattern.test(id))) {
    return { error: "Choose valid staff members." };
  }

  const staffIds: string[] = [];
  for (const id of requested) {
    if (typeof id !== "string" || !objectIdPattern.test(id)) {
      return { error: "Choose valid staff members." };
    }
    staffIds.push(new mongoose.Types.ObjectId(id).toString());
  }
  if (new Set(staffIds).size !== staffIds.length) {
    return { error: "A staff member can only be selected once." };
  }
  return { staffIds };
}

export function getAssignedStaffIds(booking: {
  assignedStaffIds?: Array<mongoose.Types.ObjectId | string> | null;
  assignedStaffId?: mongoose.Types.ObjectId | string | null;
}): string[] {
  const staffIds = (booking.assignedStaffIds ?? [])
    .map((staffId) => staffId.toString().toLowerCase())
    .filter((staffId) => objectIdPattern.test(staffId));
  if (staffIds.length === 0 && booking.assignedStaffId) {
    const legacyStaffId = booking.assignedStaffId.toString().toLowerCase();
    if (objectIdPattern.test(legacyStaffId)) staffIds.push(legacyStaffId);
  }
  return [...new Set(staffIds)];
}
