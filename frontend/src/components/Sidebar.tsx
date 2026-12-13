import {
  BarChart3,
  Bell,
  CalendarCog,
  Compass,
  Heart,
  QrCode,
  Ticket,
  User,
  X,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
    isActive
      ? "bg-indigo-50 text-[#4F46E5]"
      : "text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A]"
  }`;

export function Sidebar({ open, onClose }: SidebarProps) {
  const { isAdmin } = useAuth();

  const content = (
    <nav className="flex flex-col h-full p-4 space-y-6">
      <div className="flex items-center justify-between lg:hidden pb-2 border-b border-slate-100">
        <span className="text-sm font-bold text-[#0F172A]">Navigation</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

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

      {isAdmin && (
        <div className="space-y-1 pt-4 border-t border-slate-100">
          <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Administration
          </p>
          <NavLink to="/admin" end className={navClass} onClick={onClose}>
            <BarChart3 className="h-4 w-4" />
            Analytics Dashboard
          </NavLink>
          <NavLink to="/admin/events" className={navClass} onClick={onClose}>
            <CalendarCog className="h-4 w-4" />
            Manage Events
          </NavLink>
          <NavLink to="/admin/verify" className={navClass} onClick={onClose}>
            <QrCode className="h-4 w-4" />
            Verify Tickets
          </NavLink>
        </div>
      )}
    </nav>
  );

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 transform transition-transform duration-200 lg:static lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {content}
      </aside>
    </>
  );
}
