import { useCallback, useEffect, useState } from "react";
import { Calendar, QrCode, Ticket, XCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { bookingsApi } from "../api/endpoints";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";
import { Modal } from "../components/Modal";
import { useToast } from "../context/ToastContext";
import type { BookingItem } from "../types";
import {
  extractErrorMessage,
  formatCurrency,
  formatEventDate,
} from "../utils/format";

type BookingTab = "all" | "upcoming" | "past" | "cancelled";

export function MyBookingsPage() {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<BookingTab>("all");
  const [cancelTarget, setCancelTarget] = useState<BookingItem | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await bookingsApi.myBookings();
      setBookings(data);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load bookings"), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const now = Date.now();
  const filtered = bookings.filter((b) => {
    const eventTs = b.event ? new Date(b.event.event_datetime).getTime() : now;
    if (tab === "upcoming") return b.status === "confirmed" && eventTs > now;
    if (tab === "past") return b.status === "confirmed" && eventTs <= now;
    if (tab === "cancelled") return b.status === "cancelled";
    return true;
  });

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const updated = await bookingsApi.cancel(cancelTarget.id);
      setBookings((prev) =>
        prev.map((b) => (b.id === updated.id ? updated : b))
      );
      showToast(
        `Booking ${updated.booking_reference} cancelled and seats restored.`,
        "success"
      );
      setCancelTarget(null);
    } catch (err) {
      showToast(extractErrorMessage(err, "Cancellation failed"), "error");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0F172A]">My Bookings</h1>
        <p className="text-sm text-[#64748B]">
          View upcoming digital passes, historical pricing, and cancel eligible
          bookings.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["all", "upcoming", "past", "cancelled"] as BookingTab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition-colors ${
              tab === t
                ? "bg-[#4F46E5] text-white"
                : "bg-white text-[#64748B] border border-slate-200 hover:text-[#0F172A]"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-32 rounded-2xl bg-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Ticket className="h-6 w-6" />}
          title="No bookings in this view"
          description="Discover upcoming events and reserve your digital tickets in seconds."
          action={
            <Link to="/">
              <Button>Explore Events</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((booking) => {
            const eventStart = booking.event
              ? new Date(booking.event.event_datetime).getTime()
              : 0;
            const canCancel =
              booking.status === "confirmed" && eventStart > Date.now();

            return (
              <div
                key={booking.id}
                className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold bg-slate-100 px-2.5 py-1 rounded-lg text-[#0F172A]">
                      {booking.booking_reference}
                    </span>
                    <Badge
                      variant={
                        booking.status === "confirmed" ? "success" : "danger"
                      }
                    >
                      {booking.status.toUpperCase()}
                    </Badge>
                  </div>

                  <Link
                    to={`/events/${booking.event_id}`}
                    className="block text-lg font-bold text-[#0F172A] hover:text-[#4F46E5]"
                  >
                    {booking.event?.name || "Event"}
                  </Link>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-[#64748B]">
                    {booking.event && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-[#4F46E5]" />
                        {formatEventDate(booking.event.event_datetime)}
                      </span>
                    )}
                    <span>
                      Qty: <strong>{booking.tickets_count}</strong>
                    </span>
                    <span>
                      Unit Price:{" "}
                      <strong>
                        {formatCurrency(booking.unit_price_at_booking)}
                      </strong>
                    </span>
                    <span>
                      Total:{" "}
                      <strong className="text-[#0F172A]">
                        {formatCurrency(booking.total_price)}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <Link to={`/tickets/${booking.booking_reference}`}>
                    <Button variant="secondary" size="sm">
                      <QrCode className="h-4 w-4" />
                      View Digital Ticket
                    </Button>
                  </Link>
                  {canCancel && (
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => setCancelTarget(booking)}
                    >
                      <XCircle className="h-4 w-4" />
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel Booking"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#64748B]">
            Are you sure you want to cancel booking{" "}
            <strong className="font-mono text-[#0F172A]">
              {cancelTarget?.booking_reference}
            </strong>
            ? Your QR pass will be marked VOID and the{" "}
            {cancelTarget?.tickets_count} reserved seat(s) will be released.
          </p>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCancelTarget(null)}
            >
              Keep Tickets
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={cancelling}
              onClick={handleConfirmCancel}
            >
              Confirm Cancellation
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
