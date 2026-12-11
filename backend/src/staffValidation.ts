export const staffStatuses = ["Active", "Inactive"] as const;
export type StaffStatus = (typeof staffStatuses)[number];

export function isNonEmptyString(value: unknown, maxLength: number): value is string {
  return typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= maxLength;
}

export function isStaffPhoneNumber(value: unknown): value is string {
  return typeof value === "string" &&
    value.trim().length <= 30 &&
    /^[+0-9()\-\s]+$/.test(value.trim()) &&
    value.replace(/\D/g, "").length >= 7;
}

export function isStaffStatus(value: unknown): value is StaffStatus {
  return typeof value === "string" &&
    staffStatuses.includes(value as StaffStatus);
}
