import { useEffect, useState } from "react";
import { Bell, LogOut, Menu, Sparkles, User as UserIcon } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { notificationsApi } from "../api/endpoints";
import { useAuth } from "../context/AuthContext";
import type { NotificationItem } from "../types";
import { NotificationPanel } from "./NotificationPanel";

interface NavbarProps {
  onToggleSidebar: () => void;
}

export function Navbar({ onToggleSidebar }: NavbarProps) {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [panelOpen, setPanelOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    let active = true;
    if (!user) return;
    Promise.resolve(notificationsApi.list())
      .then((data) => {
        if (active && Array.isArray(data)) setNotifications(data);
      })
      .catch(() => {
        // Ignore silent polling errors
      });
    return () => {
      active = false;
    };
  }, [user]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleMarkRead = async (id: string) => {
    try {
      const updated = await notificationsApi.markRead(id);
      setNotifications((prev) =>
        prev.map((item) => (item.id === id ? updated : item))
      );
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle navigation menu"
          className="lg:hidden rounded-xl p-2 text-slate-600 hover:bg-slate-100"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Link to="/" className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#4F46E5] text-white flex items-center justify-center shadow-xs">
            <Sparkles className="h-5 w-5" />
          </div>
          <span className="text-xl font-extrabold tracking-tight text-[#0F172A]">
            Gatherly
          </span>
        </Link>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {isAdmin && (
          <Link
            to="/admin"
            className="hidden sm:inline-flex items-center rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-[#4F46E5] hover:bg-indigo-100 transition-colors"
          >
            Admin Console
          </Link>
        )}

        <div className="relative">
          <button
            type="button"
            aria-label="Open notifications"
            onClick={() => setPanelOpen((o) => !o)}
            className="relative rounded-xl p-2 text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 h-4 min-w-[16px] rounded-full bg-[#EF4444] px-1 text-[10px] font-bold text-white flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>
          {panelOpen && (
            <NotificationPanel
              notifications={notifications}
              onMarkRead={handleMarkRead}
              onClose={() => setPanelOpen(false)}
            />
          )}
        </div>

        <Link
          to="/profile"
          className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-1.5 hover:bg-slate-50 transition-colors"
        >
          <UserIcon className="h-4 w-4 text-[#4F46E5]" />
          <span className="text-xs font-semibold text-[#0F172A] max-w-[120px] truncate">
            {user?.full_name}
          </span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          aria-label="Sign out"
          className="rounded-xl p-2 text-slate-500 hover:bg-red-50 hover:text-[#EF4444] transition-colors"
        >
          <LogOut className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}
