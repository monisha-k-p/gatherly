import { useEffect, useState } from "react";
import {
  Ban,
  Calendar,
  CalendarCheck,
  DollarSign,
  Ticket,
  TrendingUp,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { analyticsApi } from "../api/endpoints";
import { Button } from "../components/Button";
import { DashboardStatCard } from "../components/DashboardStatCard";
import { DataTable, type Column } from "../components/DataTable";
import { useToast } from "../context/ToastContext";
import type { AdminAnalytics, EventAnalyticsItem } from "../types";
import { extractErrorMessage, formatCurrency } from "../utils/format";

export function AdminDashboardPage() {
  const { showToast } = useToast();
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    analyticsApi
      .getAdminAnalytics()
      .then((data) => {
        if (active) setAnalytics(data);
      })
      .catch((err) => {
        showToast(extractErrorMessage(err, "Failed to load overview"), "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  if (loading || !analytics) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-slate-200" />
      </div>
    );
  }

  const chartData = analytics.revenue_by_event.map((item) => ({
    name: item.event_code,
    revenue: Number(item.revenue),
    tickets: item.tickets_sold,
  }));

  const columns: Column<EventAnalyticsItem>[] = [
    {
      key: "event",
      header: "Event",
      render: (row) => (
        <div>
          <p className="font-bold text-[#172033]">{row.name}</p>
          <p className="font-mono text-xs text-[#64748B]">{row.event_code}</p>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (row) => (
        <span className="text-xs font-semibold text-[#64748B]">
          {row.category}
        </span>
      ),
    },
    {
      key: "tickets",
      header: "Tickets Sold",
      render: (row) => <span className="font-bold">{row.tickets_sold}</span>,
    },
    {
      key: "revenue",
      header: "Revenue",
      render: (row) => (
        <span className="font-bold text-[#16A34A]">
          {formatCurrency(row.revenue)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033]">
            Admin Dashboard
          </h1>
          <p className="text-sm text-[#64748B]">
            Platform-wide overview of users, upcoming events, revenue, and bookings.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/admin/events">
            <Button variant="secondary" size="sm">
              Manage Events
            </Button>
          </Link>
          <Link to="/admin/analytics">
            <Button size="sm">Detailed Analytics</Button>
          </Link>
        </div>
      </div>

      {/* 7 Overview Statistic Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <DashboardStatCard
          title="Total Registered Users"
          value={analytics.total_users}
          subtitle="Verified & active accounts"
          icon={<Users className="h-5 w-5" />}
          accent="violet"
        />
        <DashboardStatCard
          title="Total Events"
          value={analytics.total_events}
          subtitle={`${analytics.upcoming_events} upcoming events`}
          icon={<Calendar className="h-5 w-5" />}
          accent="indigo"
        />
        <DashboardStatCard
          title="Upcoming Events"
          value={analytics.upcoming_events}
          subtitle="Currently open for booking"
          icon={<CalendarCheck className="h-5 w-5" />}
          accent="indigo"
        />
        <DashboardStatCard
          title="Total Revenue"
          value={formatCurrency(analytics.total_revenue)}
          subtitle={`${analytics.confirmed_bookings} confirmed bookings`}
          icon={<DollarSign className="h-5 w-5" />}
          accent="emerald"
        />
        <DashboardStatCard
          title="Total Bookings"
          value={analytics.total_bookings}
          subtitle={`${analytics.confirmed_bookings} active / ${analytics.cancelled_bookings} cancelled`}
          icon={<TrendingUp className="h-5 w-5" />}
          accent="amber"
        />
        <DashboardStatCard
          title="Total Tickets Sold"
          value={analytics.tickets_sold}
          subtitle="Confirmed admission passes"
          icon={<Ticket className="h-5 w-5" />}
          accent="indigo"
        />
        <DashboardStatCard
          title="Cancelled Bookings"
          value={analytics.cancelled_bookings}
          subtitle={`${analytics.cancellation_rate}% cancellation rate`}
          icon={<Ban className="h-5 w-5" />}
          accent="rose"
        />
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#172033]">
            Revenue by Event
          </h2>
          <p className="text-xs text-[#64748B]">
            Confirmed ticket revenue grouped by event code
          </p>
        </div>
        {chartData.length === 0 ? (
          <p className="py-12 text-center text-sm text-[#64748B]">
            No revenue data recorded yet.
          </p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#64748B" }} />
                <YAxis tick={{ fontSize: 12, fill: "#64748B" }} />
                <Tooltip />
                <Bar dataKey="revenue" fill="#4338CA" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-extrabold text-[#172033]">
          Most Popular Events
        </h2>
        <DataTable
          columns={columns}
          rows={analytics.most_popular_events}
          keyExtractor={(r) => r.event_id}
        />
      </div>
    </div>
  );
}
