import { Calendar, Heart, MapPin, Star, Ticket } from "lucide-react";
import { Link } from "react-router-dom";
import type { EventItem } from "../types";
import {
  FALLBACK_EVENT_IMAGE,
  formatCurrency,
  formatEventDate,
} from "../utils/format";
import { Badge } from "./Badge";

interface EventCardProps {
  event: EventItem;
  isWishlisted?: boolean;
  onToggleWishlist?: (eventId: string) => void;
}

export function EventCard({
  event,
  isWishlisted = false,
  onToggleWishlist,
}: EventCardProps) {
  const isSoldOut = event.seats_available === 0;
  const isLowSeats = event.seats_available > 0 && event.seats_available <= 10;

  return (
    <article className="group flex flex-col rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-xs hover:shadow-md hover:border-indigo-200 transition-all duration-200">
      <div className="relative h-48 overflow-hidden bg-slate-100">
        <Link to={`/events/${event.id}`} className="block h-full w-full">
          <img
            src={event.image_url || FALLBACK_EVENT_IMAGE}
            alt={event.name}
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </Link>
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <Badge variant="brand" className="bg-white/95 backdrop-blur-xs shadow-xs">
            {event.category}
          </Badge>
          {event.is_featured && (
            <Badge variant="warning" className="bg-amber-50/95 backdrop-blur-xs shadow-xs">
              Featured
            </Badge>
          )}
        </div>
        {onToggleWishlist && (
          <button
            type="button"
            onClick={() => onToggleWishlist(event.id)}
            aria-label={
              isWishlisted ? "Remove from wishlist" : "Save to wishlist"
            }
            className={`absolute top-3 right-3 h-9 w-9 rounded-full flex items-center justify-center backdrop-blur-xs shadow-xs transition-colors ${
              isWishlisted
                ? "bg-rose-500 text-white"
                : "bg-white/90 text-slate-600 hover:text-rose-500"
            }`}
          >
            <Heart className={`h-4 w-4 ${isWishlisted ? "fill-current" : ""}`} />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
          <span className="inline-flex items-center gap-1 font-medium text-[#4F46E5]">
            <Calendar className="h-3.5 w-3.5" />
            {formatEventDate(event.event_datetime)}
          </span>
          {event.average_rating !== null && event.review_count > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {event.average_rating.toFixed(1)}
            </span>
          )}
        </div>

        <Link
          to={`/events/${event.id}`}
          className="mt-2 text-lg font-bold text-[#0F172A] group-hover:text-[#4F46E5] transition-colors line-clamp-1"
        >
          {event.name}
        </Link>

        <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-[#64748B] line-clamp-1">
          <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
          {event.venue}
        </p>

        <div className="mt-auto pt-4 border-t border-slate-100 flex items-center justify-between">
          <div>
            <span className="text-lg font-extrabold text-[#0F172A]">
              {formatCurrency(event.ticket_price)}
            </span>
            <span className="text-xs text-[#64748B]"> / ticket</span>
          </div>
          {isSoldOut ? (
            <Badge variant="danger">Sold Out</Badge>
          ) : isLowSeats ? (
            <Badge variant="warning">{event.seats_available} left</Badge>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B]">
              <Ticket className="h-3.5 w-3.5 text-emerald-500" />
              {event.seats_available} available
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
