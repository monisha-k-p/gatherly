import { useState } from "react";
import { Minus, Plus, ShieldCheck, Ticket } from "lucide-react";
import { formatCurrency } from "../utils/format";
import { Button } from "./Button";

interface BookingFormProps {
  ticketPrice: string;
  seatsAvailable: number;
  isPastEvent: boolean;
  isSubmitting: boolean;
  onBook: (ticketsCount: number) => Promise<void>;
}

export function BookingForm({
  ticketPrice,
  seatsAvailable,
  isPastEvent,
  isSubmitting,
  onBook,
}: BookingFormProps) {
  const [quantity, setQuantity] = useState(1);

  const unitPrice = parseFloat(ticketPrice) || 0;
  const maxSelectable = Math.min(Math.max(seatsAvailable, 1), 20);
  const total = (unitPrice * quantity).toFixed(2);
  const isSoldOut = seatsAvailable <= 0;
  const disabled = isSoldOut || isPastEvent || isSubmitting;

  const decrease = () => setQuantity((q) => Math.max(1, q - 1));
  const increase = () => setQuantity((q) => Math.min(maxSelectable, q + 1));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (disabled) return;
    await onBook(quantity);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-5"
    >
      <div className="flex items-baseline justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            Ticket Price
          </p>
          <p className="text-3xl font-extrabold text-[#0F172A] mt-0.5">
            {formatCurrency(ticketPrice)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-[#64748B]">Availability</p>
          <p className="text-sm font-bold text-[#0F172A]">
            {isSoldOut ? "0 seats left" : `${seatsAvailable} seats left`}
          </p>
        </div>
      </div>

      <div className="border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-[#0F172A]">Quantity</span>
          <div className="inline-flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              aria-label="Decrease quantity"
              onClick={decrease}
              disabled={quantity <= 1 || isSoldOut || isPastEvent}
              className="h-8 w-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[#0F172A] hover:bg-slate-100 disabled:opacity-40"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span
              data-testid="booking-quantity"
              className="w-8 text-center text-sm font-bold text-[#0F172A]"
            >
              {quantity}
            </span>
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={increase}
              disabled={quantity >= maxSelectable || isSoldOut || isPastEvent}
              className="h-8 w-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[#0F172A] hover:bg-slate-100 disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-slate-50 p-4 space-y-2 border border-slate-100">
        <div className="flex justify-between text-sm text-[#64748B]">
          <span>
            {quantity} &times; {formatCurrency(ticketPrice)}
          </span>
          <span>{formatCurrency(total)}</span>
        </div>
        <div className="flex justify-between text-base font-extrabold text-[#0F172A] pt-2 border-t border-slate-200">
          <span>Total</span>
          <span data-testid="booking-total">{formatCurrency(total)}</span>
        </div>
      </div>

      <Button
        type="submit"
        size="lg"
        className="w-full"
        loading={isSubmitting}
        disabled={disabled}
      >
        <Ticket className="h-4 w-4" />
        {isPastEvent
          ? "Event Ended"
          : isSoldOut
          ? "Sold Out"
          : "Confirm Booking"}
      </Button>

      <p className="flex items-center justify-center gap-1.5 text-xs text-[#64748B]">
        <ShieldCheck className="h-4 w-4 text-emerald-500" />
        Instant digital QR pass &bull; Atomic seat lock protection
      </p>
    </form>
  );
}
