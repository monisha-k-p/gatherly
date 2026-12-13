import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, CheckCircle2, Mail, ShieldAlert } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { bookingsApi } from "../api/endpoints";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { TicketCard } from "../components/TicketCard";
import type { BookingItem, TicketVerification } from "../types";
import { extractErrorMessage } from "../utils/format";

export function DigitalTicketPage() {
  const { bookingReference } = useParams<{ bookingReference: string }>();
  const [booking, setBooking] = useState<BookingItem | null>(null);
  const [verification, setVerification] = useState<TicketVerification | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const list = await bookingsApi.myBookings();
        const found = list.find(
          (b) =>
            b.booking_reference.toUpperCase() ===
            (bookingReference || "").toUpperCase()
        );
        if (!found) {
          if (active) setError("Ticket not found in your bookings.");
          return;
        }
        if (active) setBooking(found);
        const ver = await bookingsApi.verify(
          found.booking_reference,
          found.qr_signature
        );
        if (active) setVerification(ver);
      } catch (err) {
        if (active) setError(extractErrorMessage(err, "Unable to load ticket"));
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [bookingReference]);

  if (loading) {
    return <div className="h-72 rounded-3xl bg-slate-200 animate-pulse" />;
  }

  if (error || !booking) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-4">
        <p className="text-base font-bold text-[#172033]">
          {error || "Digital ticket unavailable"}
        </p>
        <Link to="/bookings">
          <Button variant="secondary">Back to My Bookings</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/bookings"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#64748B] hover:text-[#172033]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Bookings
        </Link>
        {booking.confirmation_email_status && (
          <Badge
            variant={
              booking.confirmation_email_status === "sent"
                ? "success"
                : booking.confirmation_email_status === "failed"
                ? "warning"
                : "neutral"
            }
          >
            <Mail className="h-3.5 w-3.5" />
            {booking.confirmation_email_status === "sent"
              ? "Confirmation email sent"
              : booking.confirmation_email_status === "failed"
              ? "Email delivery pending retry"
              : "Email queued"}
          </Badge>
        )}
      </div>

      <TicketCard booking={booking} />

      {verification && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className={`rounded-2xl border p-4 flex items-center gap-3 ${
            verification.valid
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-[#DC2626]"
          }`}
        >
          {verification.valid ? (
            <CheckCircle2 className="h-5 w-5 text-[#16A34A] shrink-0" />
          ) : (
            <ShieldAlert className="h-5 w-5 text-[#DC2626] shrink-0" />
          )}
          <div>
            <p className="text-sm font-bold">
              Server Verification: {verification.status.toUpperCase()}
            </p>
            <p className="text-xs">{verification.message}</p>
          </div>
        </motion.div>
      )}
    </div>
  );
}
