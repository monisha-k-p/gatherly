import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { notificationsApi } from "../api/endpoints";
import { useAuth } from "../context/AuthContext";
import type { NotificationItem } from "../types";
import { Badge } from "./Badge";
import { NotificationPanel } from "./NotificationPanel";

interface NavbarProps {
  onToggleSidebar: () => void;
}

export function Navbar({ onToggleSidebar }: NavbarProps) {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [panelOpen, setPanelOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const dropdownRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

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
    setProfileMenuOpen(false);
    await logout();
    navigate("/login");
  };

  const initials = (user?.full_name || "G")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle navigation menu"
          className="lg:hidden rounded-xl p-2 text-slate-600 hover:bg-slate-100"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Link to={isAdmin ? "/admin" : "/"} className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#4338CA] text-white flex items-center justify-center shadow-xs">
            <Sparkles className="h-5 w-5" />
          </div>
          <span className="text-xl font-extrabold tracking-tight text-[#172033]">
            Gatherly
          </span>
        </Link>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {isAdmin && (
          <Link
            to="/admin"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-[#4338CA] hover:bg-indigo-100 transition-colors"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin Console
          </Link>
        )}

        <div className="relative">
          <button
            type="button"
            aria-label="Open notifications"
            onClick={() => {
              setPanelOpen((o) => !o);
              setProfileMenuOpen(false);
            }}
            className="relative rounded-xl p-2 text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <Bell className="h-5 w-5" />
            <AnimatePresence>
              {unreadCount > 0 && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  className="absolute top-1 right-1 h-4 min-w-[16px] rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white flex items-center justify-center"
                >
                  {unreadCount}
                </motion.span>
              )}
            </AnimatePresence>
          </button>
          <AnimatePresence>
            {panelOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                transition={{ duration: 0.15 }}
              >
                <NotificationPanel
                  notifications={notifications}
                  onMarkRead={handleMarkRead}
                  onClose={() => setPanelOpen(false)}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            aria-label="Account menu"
            aria-expanded={profileMenuOpen}
            onClick={() => {
              setProfileMenuOpen((o) => !o);
              setPanelOpen(false);
            }}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 hover:bg-slate-50 transition-colors"
          >
            <div className="h-7 w-7 rounded-lg bg-[#4338CA] text-white text-xs font-bold flex items-center justify-center">
              {initials}
            </div>
            <span className="hidden sm:inline text-xs font-semibold text-[#172033] max-w-[120px] truncate">
              {user?.full_name}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
          </button>

          <AnimatePresence>
            {profileMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-slate-200 shadow-xl z-40 overflow-hidden"
              >
                <div className="p-4 border-b border-slate-100 bg-slate-50/70">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-[#172033] truncate">
                      {user?.full_name}
                    </p>
                    <Badge variant={isAdmin ? "violet" : "neutral"}>
                      {user?.role.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-[#64748B] truncate">
                    {user?.email}
                  </p>
                </div>
                <div className="p-2 space-y-1">
                  <Link
                    to="/profile"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#172033] hover:bg-slate-100 transition-colors"
                  >
                    <UserIcon className="h-4 w-4 text-[#4338CA]" />
                    Account &amp; Profile
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#DC2626] hover:bg-red-50 transition-colors"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
