import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  Heart,
  MapPin,
  Star,
  Users,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  bookingsApi,
  eventsApi,
  reviewsApi,
  wishlistApi,
} from "../api/endpoints";
import { Badge } from "../components/Badge";
import { BookingForm } from "../components/BookingForm";
import { Button } from "../components/Button";
import { useToast } from "../context/ToastContext";
import type { EventItem, ReviewItem } from "../types";
import {
  extractErrorMessage,
  formatEventDate,
  formatShortDate,
  resolveImageUrl,
} from "../utils/format";

export function EventDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [ev, revList, wishList] = await Promise.all([
        eventsApi.getById(id),
        reviewsApi.list(id).catch(() => []),
        wishlistApi.list().catch(() => []),
      ]);
      setEvent(ev);
      setReviews(revList);
      setIsWishlisted(wishList.some((w) => w.event_id === id));
    } catch (err) {
      showToast(extractErrorMessage(err, "Event not found"), "error");
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading) {
    return (
      <div className="animate-pulse space-y-6">
        <div className="h-72 rounded-3xl bg-slate-200" />
        <div className="h-40 rounded-2xl bg-slate-200" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center">
        <p className="text-lg font-bold text-[#0F172A]">Event not found</p>
        <Link to="/" className="mt-4 inline-block text-sm font-semibold text-[#4F46E5]">
          Return to discovery
        </Link>
      </div>
    );
  }

  const isPastEvent = new Date(event.event_datetime).getTime() <= Date.now();
  const capacityUsedPct =
    event.total_seats > 0
      ? Math.round(
          ((event.total_seats - event.seats_available) / event.total_seats) *
            100
        )
      : 100;

  const handleBook = async (ticketsCount: number) => {
    setBookingSubmitting(true);
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${event.id}-${Date.now()}`;
      const booking = await bookingsApi.book(
        event.id,
        ticketsCount,
        idempotencyKey
      );
      showToast(
        `Booked ${ticketsCount} ticket(s)! Confirmation sent. Ref: ${booking.booking_reference}`,
        "success"
      );
      navigate(`/tickets/${booking.booking_reference}`);
    } catch (err) {
      showToast(extractErrorMessage(err, "Booking failed"), "error");
      await loadData();
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleWishlistToggle = async () => {
    try {
      if (isWishlisted) {
        await wishlistApi.remove(event.id);
        setIsWishlisted(false);
        showToast("Removed from wishlist", "info");
      } else {
        await wishlistApi.add(event.id);
        setIsWishlisted(true);
        showToast("Saved to wishlist", "success");
      }
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewSubmitting(true);
    try {
      const created = await reviewsApi.create(event.id, rating, comment);
      setReviews((prev) => [created, ...prev]);
      setComment("");
      showToast("Thank you for sharing your review!", "success");
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to submit review"), "error");
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#64748B] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to events
        </Link>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={handleWishlistToggle}
        >
          <Heart
            className={`h-4 w-4 ${
              isWishlisted ? "fill-rose-500 text-rose-500" : ""
            }`}
          />
          {isWishlisted ? "Saved" : "Save Event"}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <div className="lg:col-span-2 space-y-6">
          <div className="overflow-hidden rounded-3xl bg-white border border-slate-200 shadow-xs">
            <img
              src={resolveImageUrl(event.image_url)}
              alt={event.name}
              className="w-full h-72 sm:h-80 object-cover"
            />
            <div className="p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="brand">{event.category}</Badge>
                <Badge variant="neutral" className="font-mono">
                  {event.event_code}
                </Badge>
                {event.is_featured && <Badge variant="warning">Featured</Badge>}
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
                {event.name}
              </h1>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5">
                  <Calendar className="h-5 w-5 text-[#4F46E5] mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-[#64748B]">
                      Date &amp; Time
                    </p>
                    <p className="text-sm font-bold text-[#0F172A]">
                      {formatEventDate(event.event_datetime)}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5">
                  <MapPin className="h-5 w-5 text-[#4F46E5] mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-[#64748B]">
                      Venue
                    </p>
                    <p className="text-sm font-bold text-[#0F172A]">
                      {event.venue}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold text-[#64748B]">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-[#4F46E5]" />
                    Seat Availability
                  </span>
                  <span>
                    {event.seats_available} / {event.total_seats} remaining
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#4F46E5] transition-all"
                    style={{ width: `${capacityUsedPct}%` }}
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <h2 className="text-base font-bold text-[#0F172A]">
                  About this event
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B] whitespace-pre-line">
                  {event.description}
                </p>
              </div>
            </div>
          </div>

          {/* Attendee Reviews */}
          <div className="rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-[#0F172A]">
                  Attendee Reviews
                </h2>
                <p className="text-xs text-[#64748B]">
                  Verified feedback from ticket holders after event completion
                </p>
              </div>
              {event.average_rating !== null && (
                <div className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1.5 border border-amber-200">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  <span className="text-sm font-extrabold text-amber-900">
                    {event.average_rating.toFixed(1)}
                  </span>
                  <span className="text-xs text-amber-700">
                    ({event.review_count})
                  </span>
                </div>
              )}
            </div>

            {isPastEvent && (
              <form
                onSubmit={handleReviewSubmit}
                className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#0F172A]">
                    Leave a Review
                  </label>
                  <select
                    aria-label="Rating"
                    value={rating}
                    onChange={(e) => setRating(Number(e.target.value))}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} Stars
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={3}
                  required
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your experience attending this event..."
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm focus:border-[#4F46E5] focus:outline-none"
                />
                <Button type="submit" size="sm" loading={reviewSubmitting}>
                  Submit Review
                </Button>
              </form>
            )}

            {reviews.length === 0 ? (
              <p className="text-sm text-[#64748B]">
                No reviews yet. Reviews open once the event concludes.
              </p>
            ) : (
              <div className="space-y-4">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold text-[#0F172A]">
                        {rev.reviewer_name}
                      </p>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {rev.rating}/5
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-[#64748B]">
                      {rev.comment}
                    </p>
                    <p className="mt-2 text-[11px] text-slate-400">
                      {formatShortDate(rev.created_at)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:sticky lg:top-24">
          <BookingForm
            ticketPrice={event.ticket_price}
            seatsAvailable={event.seats_available}
            isPastEvent={isPastEvent}
            isSubmitting={bookingSubmitting}
            onBook={handleBook}
          />
        </div>
      </div>
    </div>
  );
}
