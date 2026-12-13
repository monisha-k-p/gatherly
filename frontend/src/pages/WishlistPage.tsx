import { useCallback, useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { Link } from "react-router-dom";
import { wishlistApi } from "../api/endpoints";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";
import { EventCard } from "../components/EventCard";
import { LoadingSkeleton } from "../components/LoadingSkeleton";
import { useToast } from "../context/ToastContext";
import type { WishlistItem } from "../types";
import { extractErrorMessage } from "../utils/format";

export function WishlistPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadWishlist = useCallback(async () => {
    setLoading(true);
    try {
      const data = await wishlistApi.list();
      setItems(data);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load wishlist"), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadWishlist();
  }, [loadWishlist]);

  const handleRemove = async (eventId: string) => {
    try {
      await wishlistApi.remove(eventId);
      setItems((prev) => prev.filter((item) => item.event_id !== eventId));
      showToast("Removed from wishlist", "info");
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0F172A]">Saved Events</h1>
        <p className="text-sm text-[#64748B]">
          Events you bookmarked for later and use to personalize recommendations.
        </p>
      </div>

      {loading ? (
        <LoadingSkeleton count={3} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Heart className="h-6 w-6" />}
          title="Your wishlist is empty"
          description="Tap the heart icon on any event card to bookmark experiences here."
          action={
            <Link to="/">
              <Button>Browse Events</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {items.map((item) => (
            <EventCard
              key={item.id}
              event={item.event}
              isWishlisted={true}
              onToggleWishlist={handleRemove}
            />
          ))}
        </div>
      )}
    </div>
  );
}
