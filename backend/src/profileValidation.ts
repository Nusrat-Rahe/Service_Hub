export function normalizeBangladeshPhone(value: string): string | null {
  const phone = value.trim().replace(/[\s()-]/g, "");
  if (!phone) return "";
  return /^(?:\+?88)?01[3-9]\d{8}$/.test(phone) ? phone : null;
}
