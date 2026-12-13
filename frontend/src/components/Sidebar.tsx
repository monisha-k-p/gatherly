import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Bell,
  CalendarCog,
  Compass,
  Heart,
  LayoutDashboard,
  QrCode,
  ReceiptText,
  Ticket,
  User,
  Users,
  X,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-150 ${
    isActive
      ? "bg-indigo-50 text-[#4338CA] shadow-2xs"
      : "text-[#64748B] hover:bg-slate-100 hover:text-[#172033]"
  }`;

export function Sidebar({ open, onClose }: SidebarProps) {
  const { isAdmin } = useAuth();

  const renderLinks = () => (
    <nav className="flex flex-col h-full p-4 space-y-6">
      <div className="flex items-center justify-between lg:hidden pb-2 border-b border-slate-100">
        <span className="text-sm font-bold text-[#172033]">Menu</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {isAdmin ? (
        <div className="space-y-1">
          <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Admin Console
          </p>
          <NavLink to="/admin" end className={navClass} onClick={onClose}>
            <LayoutDashboard className="h-4 w-4" />
            Admin Dashboard
          </NavLink>
          <NavLink to="/admin/events" className={navClass} onClick={onClose}>
            <CalendarCog className="h-4 w-4" />
            Manage Events
          </NavLink>
          <NavLink to="/admin/bookings" className={navClass} onClick={onClose}>
            <ReceiptText className="h-4 w-4" />
            Manage Bookings
          </NavLink>
          <NavLink to="/admin/users" className={navClass} onClick={onClose}>
            <Users className="h-4 w-4" />
            Manage Users
          </NavLink>
          <NavLink to="/admin/verify" className={navClass} onClick={onClose}>
            <QrCode className="h-4 w-4" />
            Ticket Verification
          </NavLink>
          <NavLink to="/admin/analytics" className={navClass} onClick={onClose}>
            <BarChart3 className="h-4 w-4" />
            Analytics
          </NavLink>
          <NavLink to="/profile" className={navClass} onClick={onClose}>
            <User className="h-4 w-4" />
            Account &amp; Profile
          </NavLink>
        </div>
      ) : (
        <div className="space-y-1">
          <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Explore
          </p>
          <NavLink to="/" end className={navClass} onClick={onClose}>
            <Compass className="h-4 w-4" />
            Discover Events
          </NavLink>
          <NavLink to="/bookings" className={navClass} onClick={onClose}>
            <Ticket className="h-4 w-4" />
            My Bookings
          </NavLink>
          <NavLink to="/wishlist" className={navClass} onClick={onClose}>
            <Heart className="h-4 w-4" />
            Wishlist
          </NavLink>
          <NavLink to="/notifications" className={navClass} onClick={onClose}>
            <Bell className="h-4 w-4" />
            Notifications
          </NavLink>
          <NavLink to="/profile" className={navClass} onClick={onClose}>
            <User className="h-4 w-4" />
            Account &amp; Profile
          </NavLink>
        </div>
      )}
    </nav>
  );

  return (
    <>
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
              onClick={onClose}
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "tween", duration: 0.22 }}
              className="fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 lg:hidden"
            >
              {renderLinks()}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-slate-200">
        {renderLinks()}
      </aside>
    </>
  );
}
