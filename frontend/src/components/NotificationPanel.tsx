import { Bell, Check } from "lucide-react";
import { Link } from "react-router-dom";
import type { NotificationItem } from "../types";
import { formatShortDate } from "../utils/format";

interface NotificationPanelProps {
  notifications: NotificationItem[];
  onMarkRead: (id: string) => void;
  onClose: () => void;
}

export function NotificationPanel({
  notifications,
  onMarkRead,
  onClose,
}: NotificationPanelProps) {
  return (
    <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-slate-200 shadow-xl z-40 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-[#4F46E5]" />
          <h3 className="text-sm font-bold text-[#0F172A]">Notifications</h3>
        </div>
        <Link
          to="/notifications"
          onClick={onClose}
          className="text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA]"
        >
          View all
        </Link>
      </div>

      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
        {notifications.length === 0 ? (
          <p className="p-6 text-center text-sm text-[#64748B]">
            You&apos;re all caught up!
          </p>
        ) : (
          notifications.slice(0, 6).map((item) => (
            <div
              key={item.id}
              className={`p-3.5 transition-colors ${
                item.is_read ? "bg-white" : "bg-indigo-50/40"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F172A] truncate">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#64748B] line-clamp-2">
                    {item.message}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {formatShortDate(item.created_at)}
                  </p>
                </div>
                {!item.is_read && (
                  <button
                    type="button"
                    onClick={() => onMarkRead(item.id)}
                    aria-label="Mark notification read"
                    className="shrink-0 rounded-lg p-1 text-[#4F46E5] hover:bg-indigo-100"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
