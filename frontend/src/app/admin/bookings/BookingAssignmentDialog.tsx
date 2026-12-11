"use client";

import { useEffect, useState } from "react";
import { CalendarDays, MapPin, UserRound, X } from "lucide-react";
import {
  assignAdminBookingStaff,
  getAdminBooking,
  getAvailableAdminStaff,
  removeAdminBookingStaff,
  type AdminBookingDetails,
  type AvailableAdminStaff,
} from "@/lib/api";

type Props = {
  bookingId: string;
  onClose: () => void;
  onChanged: () => void;
};

const activeBookingStatuses = new Set(["Pending", "Confirmed", "In Progress"]);
const noAvailableStaffMessage =
  "Sorry! No staff members are currently available for this service at your selected date and time. Please choose another schedule.";

function formatBookingDate(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Schedule unavailable";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "full",
    timeZone: "Asia/Dhaka",
  }).format(date);
}

export default function BookingAssignmentDialog({ bookingId, onClose, onChanged }: Props) {
  const [booking, setBooking] = useState<AdminBookingDetails | null>(null);
  const [availableStaff, setAvailableStaff] = useState<AvailableAdminStaff[]>([]);
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingStaff, setIsLoadingStaff] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showStaffPicker, setShowStaffPicker] = useState(false);

  useEffect(() => {
    let active = true;
    getAdminBooking(bookingId)
      .then(({ booking: result }) => {
        if (active) {
          setBooking(result);
          setError("");
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "Could not load booking details.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [bookingId]);

  async function openStaffPicker() {
    setShowStaffPicker(true);
    setIsLoadingStaff(true);
    setError("");
    setNotice("");
    try {
      const result = await getAvailableAdminStaff(bookingId);
      const choices = result.availableStaff.filter((member) => member._id !== booking?.assignedStaffId);
      setAvailableStaff(choices);
      setSelectedStaffId("");
      if (choices.length === 0) setError(result.message ?? noAvailableStaffMessage);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not check staff availability.");
      setAvailableStaff([]);
    } finally {
      setIsLoadingStaff(false);
    }
  }

  async function confirmAssignment() {
    if (!selectedStaffId) {
      setError("Select an available staff member before confirming.");
      return;
    }
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await assignAdminBookingStaff(bookingId, selectedStaffId);
      setBooking(result.booking);
      setShowStaffPicker(false);
      setNotice("Staff assignment saved.");
      onChanged();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not assign staff to this booking.");
      if (requestError instanceof Error && requestError.message.startsWith("Sorry! No staff members")) {
        setAvailableStaff((current) => current.filter((staff) => staff._id !== selectedStaffId));
        setSelectedStaffId("");
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function removeAssignment() {
    if (!window.confirm("Remove the current staff assignment? Assignment history will be preserved.")) return;
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await removeAdminBookingStaff(bookingId);
      setBooking(result.booking);
      setShowStaffPicker(false);
      setNotice("Staff assignment removed.");
      onChanged();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not remove the staff assignment.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className="staff-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving) onClose();
      }}
      role="presentation"
    >
      <section aria-labelledby="admin-booking-detail-title" aria-modal="true" className="staff-dialog booking-assignment-dialog" role="dialog">
        <header className="staff-dialog-heading">
          <div>
            <span className="admin-eyebrow">BOOKING DETAILS</span>
            <h2 id="admin-booking-detail-title">{booking?.bookingId ?? "Booking"}</h2>
          </div>
          <button aria-label="Close booking details" className="staff-close-button" disabled={isSaving} onClick={onClose} type="button"><X size={18} /></button>
        </header>

        {isLoading ? (
          <div className="admin-table-empty">Loading booking details…</div>
        ) : booking ? (
          <>
            <div className="booking-detail-grid">
              <div><span>Customer</span><strong>{booking.customerName}</strong></div>
              <div><span>Customer email</span><strong>{booking.customerEmail}</strong></div>
              <div><span>Customer phone</span><strong>{booking.phone || "—"}</strong></div>
              <div><span>Service</span><strong>{booking.serviceName}</strong></div>
              <div><span>Service category</span><strong>{booking.categoryName || "—"}</strong></div>
              <div>
                <span><CalendarDays size={14} /> Booking schedule</span>
                <strong>{formatBookingDate(booking.date)} · {booking.startTime ?? "—"}–{booking.endTime ?? "—"} Bangladesh time</strong>
              </div>
              <div className="booking-detail-address">
                <span><MapPin size={14} /> Service address</span>
                <strong>{booking.address}</strong>
              </div>
              <div><span>Booking status</span><strong>{booking.status}</strong></div>
              <div>
                <span>Assignment status</span>
                <strong>{booking.assignmentStatus === "Assigned" ? "Assigned" : "Unassigned"}</strong>
              </div>
              {booking.assignmentStatus === "Assigned" && (
                <div className="booking-detail-assigned">
                  <span><UserRound size={14} /> Assigned staff</span>
                  <strong>{booking.assignedStaffCode} · {booking.assignedStaffName}</strong>
                </div>
              )}
            </div>

            {booking.assignmentHistory.length > 0 && (
              <div className="booking-assignment-history">
                <h3>Assignment history</h3>
                {booking.assignmentHistory.map((entry, index) => (
                  <p key={`${entry.changedAt}-${index}`}>
                    {entry.action}: {entry.staffCode} · {entry.staffName}
                    <time>{new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(entry.changedAt))}</time>
                  </p>
                ))}
              </div>
            )}

            {showStaffPicker && (
              <div className="booking-staff-picker">
                <label htmlFor="booking-staff-select">Available staff for this schedule</label>
                {isLoadingStaff ? (
                  <p className="admin-table-empty">Checking staff availability…</p>
                ) : availableStaff.length ? (
                  <>
                    <select id="booking-staff-select" onChange={(event) => setSelectedStaffId(event.target.value)} value={selectedStaffId}>
                      <option value="">Select a staff member</option>
                      {availableStaff.map((member) => (
                          <option key={member._id} value={member._id}>{member.staffId} · {member.fullName} · {member.phone}</option>
                        ))}
                    </select>
                    <p>Availability will be checked again when you confirm.</p>
                  </>
                ) : !error ? (
                  <p className="admin-table-empty">No available staff members.</p>
                ) : null}
              </div>
            )}

            {error && <p className="admin-error" role="alert">{error}</p>}
            {notice && <p className="admin-notice" role="status">{notice}</p>}
            <div className="staff-dialog-actions">
              {activeBookingStatuses.has(booking.status) && (
                <button className="admin-button" disabled={isSaving || isLoadingStaff || (showStaffPicker && (!availableStaff.length || !selectedStaffId))} onClick={() => {
                  if (showStaffPicker) void confirmAssignment();
                  else void openStaffPicker();
                }} type="button">
                  {isSaving ? "Saving…" : showStaffPicker ? "Confirm assignment" : booking.assignmentStatus === "Assigned" ? "Change staff" : "Assign staff"}
                </button>
              )}
              {booking.assignmentStatus === "Assigned" && (
                <button className="admin-button admin-button-outline" disabled={isSaving} onClick={() => void removeAssignment()} type="button">Remove assignment</button>
              )}
              <button className="admin-button admin-button-outline" disabled={isSaving} onClick={onClose} type="button">Close</button>
            </div>
          </>
        ) : (
          <>
            {error && <p className="admin-error" role="alert">{error}</p>}
            <div className="staff-dialog-actions"><button className="admin-button admin-button-outline" onClick={onClose} type="button">Close</button></div>
          </>
        )}
      </section>
    </div>
  );
}
