import { motion } from "framer-motion";
import { Calendar, MapPin, Ticket } from "lucide-react";
import type { BookingItem } from "../types";
import { formatCurrency, formatEventDate } from "../utils/format";
import { Badge } from "./Badge";
import { QRCodeDisplay } from "./QRCodeDisplay";

export function TicketCard({ booking }: { booking: BookingItem }) {
  const isCancelled = booking.status === "cancelled";

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.25 }}
      className="relative overflow-hidden rounded-3xl bg-white border border-slate-200 shadow-md"
    >
      {isCancelled && (
        <div
          aria-label="Cancelled ticket watermark"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-slate-900/5"
        >
          <span className="-rotate-12 rounded-xl border-4 border-[#DC2626]/80 px-8 py-2 text-5xl font-black tracking-widest text-[#DC2626]/80 select-none">
            VOID
          </span>
        </div>
      )}

      <div className="bg-[#4338CA] px-6 py-5 text-white flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-100">
            Gatherly Official E-Ticket
          </p>
          <h2 className="mt-1 text-xl font-extrabold">
            {booking.event?.name || "Event Ticket"}
          </h2>
        </div>
        <Badge
          variant={isCancelled ? "danger" : "success"}
          className="bg-white text-[#172033] border-0 shadow-xs"
        >
          {isCancelled ? "CANCELLED" : "CONFIRMED"}
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6 items-center">
        <div className="md:col-span-2 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Date &amp; Time
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-[#172033]">
                <Calendar className="h-4 w-4 text-[#4338CA]" />
                {booking.event
                  ? formatEventDate(booking.event.event_datetime)
                  : "Scheduled"}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Venue
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-[#172033]">
                <MapPin className="h-4 w-4 text-[#4338CA]" />
                {booking.event?.venue || "Venue"}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Admit Quantity
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-[#172033]">
                <Ticket className="h-4 w-4 text-[#4338CA]" />
                {booking.tickets_count}{" "}
                {booking.tickets_count === 1 ? "Ticket" : "Tickets"}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Total Paid
              </p>
              <p className="mt-1 text-sm font-bold text-[#172033]">
                {formatCurrency(booking.total_price)}{" "}
                <span className="text-xs font-normal text-[#64748B]">
                  ({formatCurrency(booking.unit_price_at_booking)}/ea)
                </span>
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">
              Booking Reference
            </span>
            <span className="font-mono text-sm font-bold text-[#172033]">
              {booking.booking_reference}
            </span>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25, delay: 0.08 }}
          className="flex justify-center md:border-l md:border-dashed md:border-slate-200 md:pl-6"
        >
          <QRCodeDisplay
            value={booking.qr_payload}
            bookingReference={booking.booking_reference}
            cancelled={isCancelled}
          />
        </motion.div>
      </div>
    </motion.div>
  );
}
