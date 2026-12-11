"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, CalendarDays, LifeBuoy, MapPin } from "lucide-react";
import { withUserAuth } from "@/components/auth/withUserAuth";
import { cancelMyBooking, createReview, getMyBooking, getMyBookingPayment, type BookingRecord } from "@/lib/api";
import { formatMoney } from "@/lib/money";
import "./../booking-pages.css";

const cancellationReasons = [
  "I no longer need this service.",
  "I selected the wrong date or time.",
  "I want to reschedule.",
  "I found another service provider.",
  "Other.",
];
const cancellationWindowMs = 2 * 60 * 60 * 1000;

function paymentMethodLabel(method?: BookingRecord["paymentMethod"]) {
  if (method === "cod") return "Cash on Delivery";
  if (method === "bkash" || method === "bkash_demo") return "bKash";
  if (method === "card" || method === "card_demo") return "Card";
  return "Not selected";
}

function getScheduledStart(booking: BookingRecord): Date | null {
  if (!booking.startTime) return null;
  const date = new Date(booking.date);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const scheduledStart = new Date(
    `${values.year}-${values.month}-${values.day}T${booking.startTime}:00+06:00`,
  );
  return Number.isFinite(scheduledStart.getTime()) ? scheduledStart : null;
}

function formatDhakaDateTime(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  }).format(date);
}

function UserBookingPage() {
  return <Suspense fallback={<main className="customer-bookings-page"><div className="customer-bookings-empty">Loading booking details…</div></main>}><UserBookingContent /></Suspense>;
}

function UserBookingContent() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [paymentId, setPaymentId] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [notice, setNotice] = useState("");
  const [showCancellationModal, setShowCancellationModal] = useState(false);
  const [cancellationReason, setCancellationReason] = useState("");
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([getMyBooking(bookingId), getMyBookingPayment(bookingId)])
      .then(([{ booking: record }, { payment }]) => {
        if (!active) return;
        setCurrentTime(Date.now());
        setBooking(record);
        setPaymentId(payment?._id ?? "");
      })
      .catch((requestError: unknown) => { if (active) setError(requestError instanceof Error ? requestError.message : "Could not load this booking."); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [bookingId]);

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  async function cancelBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!booking || !cancellationReason) return;
    setError("");
    setIsSubmitting(true);
    try {
      const { booking: updated } = await cancelMyBooking(booking._id, cancellationReason);
      setBooking(updated);
      setShowCancellationModal(false);
      setNotice("Your booking has been cancelled.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not cancel this booking.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!booking) return;
    setError("");
    setIsSubmitting(true);
    try {
      await createReview(booking._id, { rating, comment });
      setNotice("Thanks for sharing your feedback.");
      setComment("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not submit your review.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) return <main className="customer-bookings-page"><div className="customer-bookings-empty">Loading booking details…</div></main>;
  if (error && !booking) return <main className="customer-bookings-page"><Link className="customer-booking-back" href="/user/bookings"><ArrowLeft size={16} /> My bookings</Link><p className="customer-bookings-error" role="alert">{error}</p></main>;
  if (!booking) return null;

  const scheduledStart = getScheduledStart(booking);
  const cancellationDeadline = scheduledStart
    ? new Date(scheduledStart.getTime() - cancellationWindowMs)
    : null;
  const confirmedCancellationAllowed =
    booking.status === "Confirmed" &&
    scheduledStart !== null &&
    currentTime > 0 &&
    scheduledStart.getTime() - currentTime >= cancellationWindowMs;

  return (
    <main className="customer-bookings-page">
      <Link className="customer-booking-back" href="/user/bookings"><ArrowLeft size={16} /> My bookings</Link>
      <section className="customer-booking-detail">
        <div className="customer-booking-detail-heading"><div><span className="customer-booking-id">{booking.bookingId}</span><h1>{booking.serviceName}</h1></div><span className={`customer-booking-status status-${booking.status.toLowerCase().replace(/\s+/g, "-")}`}>{booking.status}</span></div>
        <div className="customer-booking-detail-grid">
          <div><span><CalendarDays size={16} /> Appointment</span><strong>{new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(booking.date))}{booking.startTime && booking.endTime ? ` (${booking.startTime}-${booking.endTime} Bangladesh time)` : ""}</strong></div>
          {booking.categoryName && <div><span>Category and service type</span><strong>{booking.categoryName}{booking.subcategoryName ? ` / ${booking.subcategoryName}` : ""}</strong></div>}
          <div><span>Staff assignment</span><strong>{booking.assignmentStatus === "Assigned" ? "Staff assigned" : "Awaiting staff assignment"}</strong></div>
          {booking.phone && <div><span>Contact phone</span><strong>{booking.phone}</strong></div>}
          <div><span><MapPin size={16} /> Service address</span><strong>{booking.address}</strong></div>
          <div><span>Service price</span><strong>{formatMoney(booking.price)}</strong></div>
          <div><span>Payment method</span><strong>{paymentMethodLabel(booking.paymentMethod)}</strong></div>
          <div><span>Payment status</span><strong>{booking.paymentStatus}</strong></div>
          {booking.notes && <div className="customer-booking-notes"><span>Notes for the service team</span><strong>{booking.notes}</strong></div>}
          {booking.status === "Cancelled" && (
            <>
              <div><span>Cancellation reason</span><strong>{booking.cancellationReason || "Not recorded"}</strong></div>
              <div><span>Cancelled on</span><strong>{booking.cancelledAt ? formatDhakaDateTime(new Date(booking.cancelledAt)) : "Not recorded"}</strong></div>
            </>
          )}
        </div>
        {error && <p className="customer-bookings-error" role="alert">{error}</p>}
        {notice && <p className="customer-bookings-notice" role="status">{notice}</p>}
        {booking.status === "Pending" && (
          <button
            className="customer-booking-cancel"
            disabled={isSubmitting}
            onClick={() => {
              setCancellationReason("");
              setError("");
              setShowCancellationModal(true);
            }}
            type="button"
          >
            Cancel booking request
          </button>
        )}
        {booking.status === "Confirmed" && confirmedCancellationAllowed && cancellationDeadline && (
          <div className="customer-booking-cancellation-actions">
            <p className="customer-booking-cancellation-message">
              You can cancel this booking until <strong>{formatDhakaDateTime(cancellationDeadline)} Bangladesh time</strong>.
            </p>
            <button
              className="customer-booking-cancel"
              disabled={isSubmitting}
              onClick={() => {
                setCancellationReason("");
                setError("");
                setShowCancellationModal(true);
              }}
              type="button"
            >
              Cancel booking request
            </button>
          </div>
        )}
        {booking.status === "Confirmed" && !confirmedCancellationAllowed && (
          <div className="customer-booking-cancellation-actions">
            <p className="customer-booking-cancellation-message" role="status">
              {scheduledStart
                ? "Online cancellation is no longer available because your scheduled service is less than 2 hours away. Please contact our support team for assistance."
                : "We could not verify the scheduled service time. Please contact our support team for assistance."}
            </p>
            <Link className="customer-booking-support" href="/help-center">
              <LifeBuoy size={15} /> Contact Support
            </Link>
          </div>
        )}
        {booking.status === "In Progress" && (
          <p className="customer-booking-cancellation-message" role="status">
            Your service has already started. Cancellation is unavailable.
          </p>
        )}
        {booking.status === "Completed" && <form className="customer-review-form" onSubmit={submitReview}><h2>How was your service?</h2><label htmlFor="review-rating">Your rating</label><select id="review-rating" onChange={(event) => setRating(Number(event.target.value))} value={rating}><option value={5}>5 — Excellent</option><option value={4}>4 — Good</option><option value={3}>3 — Average</option><option value={2}>2 — Poor</option><option value={1}>1 — Very poor</option></select><label htmlFor="review-comment">Your feedback</label><textarea id="review-comment" maxLength={2000} minLength={1} onChange={(event) => setComment(event.target.value)} required rows={4} value={comment} /><button className="button" disabled={isSubmitting} type="submit">{isSubmitting ? "Submitting…" : "Submit review"}</button></form>}
        <div className="customer-booking-payment-actions">
          <Link className="button" href={paymentId ? `/user/payments/${paymentId}` : `/user/bookings/${booking._id}/payment`}>{paymentId ? "View booking receipt" : "Choose payment method"}</Link>
          <Link className="customer-booking-back" href="/user/payments">Payment history</Link>
        </div>
      </section>
      {showCancellationModal && (
        <div
          className="customer-cancellation-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isSubmitting) {
              setShowCancellationModal(false);
              setError("");
            }
          }}
          role="presentation"
        >
          <section
            aria-labelledby="customer-cancellation-modal-title"
            aria-modal="true"
            className="customer-cancellation-modal"
            role="dialog"
          >
            <header>
              <h2 id="customer-cancellation-modal-title">Cancel Your Booking?</h2>
            </header>
            <form onSubmit={(event) => void cancelBooking(event)}>
              <fieldset>
                <legend>Select a reason for cancellation</legend>
                {cancellationReasons.map((reason) => (
                  <label className="customer-cancellation-reason" key={reason}>
                    <input
                      checked={cancellationReason === reason}
                      name="cancellation-reason"
                      onChange={() => setCancellationReason(reason)}
                      required
                      type="radio"
                      value={reason}
                    />
                    {reason}
                  </label>
                ))}
              </fieldset>
              {error && <p className="customer-bookings-error" role="alert">{error}</p>}
              <div className="customer-cancellation-modal-actions">
                <button
                  disabled={isSubmitting}
                  onClick={() => {
                    setShowCancellationModal(false);
                    setError("");
                  }}
                  type="button"
                >
                  Go Back
                </button>
                <button className="customer-cancellation-confirm" disabled={isSubmitting || !cancellationReason} type="submit">
                  {isSubmitting ? "Cancelling…" : "Confirm Cancellation"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

export default withUserAuth(UserBookingPage);
