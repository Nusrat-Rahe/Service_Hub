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
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>([]);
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
      setAvailableStaff(result.availableStaff);
      const currentIds = booking?.assignedStaffIds ??
        (booking?.assignedStaffId ? [booking.assignedStaffId] : []);
      setSelectedStaffIds(currentIds.filter((id) =>
        result.availableStaff.some((member) => member._id === id),
      ));
      if (result.availableStaff.length === 0) {
        setError(result.message ?? noAvailableStaffMessage);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not check staff availability.");
      setAvailableStaff([]);
    } finally {
      setIsLoadingStaff(false);
    }
  }

  async function confirmAssignment() {
    if (selectedStaffIds.length === 0) {
      setError("Select at least one available staff member before confirming.");
      return;
    }
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await assignAdminBookingStaff(bookingId, selectedStaffIds);
      setBooking(result.booking);
      setShowStaffPicker(false);
      setNotice("Staff assignment saved.");
      onChanged();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not assign staff to this booking.");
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
                  <ul>
                    {(booking.assignedStaffMembers?.length
                      ? booking.assignedStaffMembers
                      : booking.assignedStaffName
                        ? [{ staffId: booking.assignedStaffId ?? "legacy", staffCode: booking.assignedStaffCode ?? "", staffName: booking.assignedStaffName }]
                        : []
                    ).map((member) => (
                      <li key={member.staffId}>{member.staffCode} · {member.staffName}</li>
                    ))}
                  </ul>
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
                <span className="booking-staff-picker-title">Available staff for this schedule</span>
                {isLoadingStaff ? (
                  <p className="admin-table-empty">Checking staff availability…</p>
                ) : availableStaff.length ? (
                  <>
                    <div className="booking-staff-options">
                      {availableStaff.map((member) => (
                        <label className="booking-staff-option" key={member._id}>
                          <input
                            checked={selectedStaffIds.includes(member._id)}
                            onChange={() => setSelectedStaffIds((current) =>
                              current.includes(member._id)
                                ? current.filter((id) => id !== member._id)
                                : [...current, member._id],
                            )}
                            type="checkbox"
                          />
                          <span>
                            <strong>{member.staffId} · {member.fullName}</strong>
                            <small>{member.phone}</small>
                          </span>
                        </label>
                      ))}
                    </div>
                    {selectedStaffIds.length > 0 && (
                      <div className="booking-staff-selected">
                        <span>Selected staff</span>
                        <ul>
                          {availableStaff.filter((member) => selectedStaffIds.includes(member._id)).map((member) => (
                            <li key={member._id}>
                              {member.staffId} · {member.fullName}
                              <button
                                aria-label={`Remove ${member.fullName} from selection`}
                                onClick={() => setSelectedStaffIds((current) =>
                                  current.filter((id) => id !== member._id),
                                )}
                                type="button"
                              ><X size={13} /></button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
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
                <button className="admin-button" disabled={isSaving || isLoadingStaff || (showStaffPicker && (!availableStaff.length || !selectedStaffIds.length))} onClick={() => {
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
