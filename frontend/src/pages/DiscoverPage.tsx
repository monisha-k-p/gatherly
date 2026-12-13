import { useCallback, useEffect, useState } from "react";
import { Compass, Flame, Search, SlidersHorizontal, Sparkles, Star } from "lucide-react";
import { eventsApi, wishlistApi } from "../api/endpoints";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";
import { EventCard } from "../components/EventCard";
import { LoadingSkeleton } from "../components/LoadingSkeleton";
import { useToast } from "../context/ToastContext";
import type { DiscoveryResponse, EventItem, EventSearchParams } from "../types";
import { extractErrorMessage } from "../utils/format";

const CATEGORIES = [
  "All",
  "Technology",
  "Music",
  "Design",
  "Art",
  "Food & Drink",
  "Wellness",
];

export function DiscoverPage() {
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sortBy, setSortBy] = useState<EventSearchParams["sort_by"]>("date_asc");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [events, setEvents] = useState<EventItem[]>([]);
  const [discovery, setDiscovery] = useState<DiscoveryResponse>({
    featured: [],
    trending: [],
    recommended: [],
  });
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDiscoveryAndWishlist = useCallback(async () => {
    try {
      const [discRes, wishRes] = await Promise.all([
        eventsApi.discover().catch(() => ({
          featured: [],
          trending: [],
          recommended: [],
        })),
        wishlistApi.list().catch(() => []),
      ]);
      if (discRes) setDiscovery(discRes);
      if (Array.isArray(wishRes)) {
        setWishlistIds(new Set(wishRes.map((w) => w.event_id)));
      }
    } catch {
      // non-blocking
    }
  }, []);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: EventSearchParams = {
        sort_by: sortBy,
        page: 1,
        page_size: 24,
      };
      if (searchQuery.trim()) params.q = searchQuery.trim();
      if (selectedCategory !== "All") params.category = selectedCategory;
      if (minPrice !== "") params.min_price = Number(minPrice);
      if (maxPrice !== "") params.max_price = Number(maxPrice);

      const res = await eventsApi.search(params);
      setEvents(res?.items || []);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load events"));
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedCategory, minPrice, maxPrice, sortBy]);

  useEffect(() => {
    void loadDiscoveryAndWishlist();
  }, [loadDiscoveryAndWishlist]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadEvents();
    }, 120);
    return () => clearTimeout(timer);
  }, [loadEvents]);

  const handleToggleWishlist = async (eventId: string) => {
    const isSaved = wishlistIds.has(eventId);
    try {
      if (isSaved) {
        await wishlistApi.remove(eventId);
        setWishlistIds((prev) => {
          const next = new Set(prev);
          next.delete(eventId);
          return next;
        });
        showToast("Removed from wishlist", "info");
      } else {
        await wishlistApi.add(eventId);
        setWishlistIds((prev) => new Set(prev).add(eventId));
        showToast("Saved to wishlist", "success");
      }
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  const hasFiltersActive =
    Boolean(searchQuery.trim()) ||
    selectedCategory !== "All" ||
    minPrice !== "" ||
    maxPrice !== "";

  return (
    <div className="space-y-8">
      {/* Hero + Search */}
      <section className="rounded-3xl bg-[#4338CA] p-6 sm:p-10 text-white shadow-md relative overflow-hidden">
        <div className="max-w-2xl relative z-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-xs">
            <Sparkles className="h-3.5 w-3.5" />
            Curated Live Experiences
          </span>
          <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight">
            Discover events worth showing up for
          </h1>
          <p className="mt-2 text-sm sm:text-base text-indigo-100">
            Book verified digital tickets in seconds with guaranteed seat locks
            and instant QR passes.
          </p>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3 relative z-10">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events by name or venue..."
              className="w-full rounded-xl bg-white pl-10 pr-4 py-3 text-sm text-[#172033] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-300 shadow-sm"
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setShowAdvanced((s) => !s)}
            className="shrink-0"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </Button>
        </div>
      </section>

      {/* Category Pills & Advanced Filters */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  selectedCategory === cat
                    ? "bg-[#4F46E5] text-white shadow-xs"
                    : "bg-white text-[#64748B] border border-slate-200 hover:border-indigo-200 hover:text-[#0F172A]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <select
            aria-label="Sort events"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as EventSearchParams["sort_by"])
            }
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
          >
            <option value="date_asc">Upcoming Soonest</option>
            <option value="date_desc">Latest Date</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>

        {showAdvanced && (
          <div className="rounded-2xl bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-[#64748B] mb-1">
                Min Price ($)
              </label>
              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#64748B] mb-1">
                Max Price ($)
              </label>
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="500"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("All");
                setMinPrice("");
                setMaxPrice("");
                setSortBy("date_asc");
              }}
            >
              Reset Filters
            </Button>
          </div>
        )}
      </section>

      {/* Personalized Discovery Sections (shown when browsing default view) */}
      {!hasFiltersActive && discovery.featured.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Star className="h-5 w-5 text-amber-500" />
            <h2 className="text-xl font-extrabold text-[#0F172A]">
              Featured Collections
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {discovery.featured.slice(0, 3).map((ev) => (
              <EventCard
                key={`feat-${ev.id}`}
                event={ev}
                isWishlisted={wishlistIds.has(ev.id)}
                onToggleWishlist={handleToggleWishlist}
              />
            ))}
          </div>
        </section>
      )}

      {!hasFiltersActive && discovery.recommended.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-[#4F46E5]" />
            <h2 className="text-xl font-extrabold text-[#0F172A]">
              Recommended &amp; Trending For You
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {discovery.recommended.slice(0, 3).map((ev) => (
              <EventCard
                key={`rec-${ev.id}`}
                event={ev}
                isWishlisted={wishlistIds.has(ev.id)}
                onToggleWishlist={handleToggleWishlist}
              />
            ))}
          </div>
        </section>
      )}

      {/* Main Event Catalog */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-[#0F172A]">
            {hasFiltersActive ? "Search Results" : "All Upcoming Events"}
          </h2>
          <span className="text-xs font-semibold text-[#64748B]">
            {events.length} {events.length === 1 ? "event" : "events"}
          </span>
        </div>

        {loading ? (
          <LoadingSkeleton />
        ) : error ? (
          <EmptyState
            icon={<Compass className="h-6 w-6" />}
            title="Unable to load events"
            description={error}
            action={
              <Button onClick={() => void loadEvents()}>Try Again</Button>
            }
          />
        ) : events.length === 0 ? (
          <EmptyState
            icon={<Compass className="h-6 w-6" />}
            title="No matching events found"
            description="Try adjusting your search keywords, category filter, or price range."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {events.map((ev) => (
              <EventCard
                key={ev.id}
                event={ev}
                isWishlisted={wishlistIds.has(ev.id)}
                onToggleWishlist={handleToggleWishlist}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
