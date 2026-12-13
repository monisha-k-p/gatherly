import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { notificationsApi } from "../api/endpoints";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";
import { useToast } from "../context/ToastContext";
import type { NotificationItem } from "../types";
import { extractErrorMessage, formatEventDate } from "../utils/format";

export function NotificationsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const data = await notificationsApi.list();
      setItems(data);
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id: string) => {
    try {
      const updated = await notificationsApi.markRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? updated : n)));
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  const handleMarkAll = async () => {
    try {
      await notificationsApi.markAllRead();
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      showToast("All notifications marked as read", "success");
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">
            Notifications
          </h1>
          <p className="text-sm text-[#64748B]">
            Booking confirmations, cancellations, and ticket updates.
          </p>
        </div>
        {items.some((n) => !n.is_read) && (
          <Button variant="secondary" size="sm" onClick={handleMarkAll}>
            <CheckCheck className="h-4 w-4" />
            Mark all read
          </Button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-200 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notifications yet"
          description="You will receive updates here whenever you confirm or cancel a ticket booking."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl border p-5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                item.is_read
                  ? "bg-white border-slate-200"
                  : "bg-indigo-50/40 border-indigo-200"
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      item.type === "booking_confirmed" ? "success" : "warning"
                    }
                  >
                    {item.type === "booking_confirmed"
                      ? "Booking Confirmed"
                      : "Booking Cancelled"}
                  </Badge>
                  {!item.is_read && <Badge variant="brand">New</Badge>}
                </div>
                <h2 className="text-sm font-bold text-[#0F172A]">
                  {item.title}
                </h2>
                <p className="text-sm text-[#64748B]">{item.message}</p>
                <p className="text-xs text-slate-400">
                  {formatEventDate(item.created_at)}
                </p>
              </div>
              {!item.is_read && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleMarkRead(item.id)}
                >
                  Mark read
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
