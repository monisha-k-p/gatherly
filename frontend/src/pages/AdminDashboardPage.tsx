import { useEffect, useState } from "react";
import {
  Ban,
  DollarSign,
  Ticket,
  TrendingUp,
} from "lucide-react";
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
        showToast(extractErrorMessage(err, "Failed to load analytics"), "error");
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
          {[1, 2, 3, 4].map((i) => (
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
          <p className="font-bold text-[#0F172A]">{row.name}</p>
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
        <span className="font-bold text-emerald-700">
          {formatCurrency(row.revenue)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0F172A]">
          Admin Analytics
        </h1>
        <p className="text-sm text-[#64748B]">
          Real-time revenue, ticket velocity, and booking health across Gatherly.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <DashboardStatCard
          title="Total Revenue"
          value={formatCurrency(analytics.total_revenue)}
          subtitle={`${analytics.confirmed_bookings} confirmed bookings`}
          icon={<DollarSign className="h-5 w-5" />}
          accent="emerald"
        />
        <DashboardStatCard
          title="Tickets Sold"
          value={analytics.tickets_sold}
          subtitle="Active confirmed passes"
          icon={<Ticket className="h-5 w-5" />}
          accent="indigo"
        />
        <DashboardStatCard
          title="Total Bookings"
          value={analytics.total_bookings}
          subtitle={`${analytics.confirmed_bookings} confirmed / ${analytics.cancelled_bookings} cancelled`}
          icon={<TrendingUp className="h-5 w-5" />}
          accent="amber"
        />
        <DashboardStatCard
          title="Cancellation Rate"
          value={`${analytics.cancellation_rate}%`}
          subtitle={`${analytics.cancelled_bookings} cancelled bookings`}
          icon={<Ban className="h-5 w-5" />}
          accent="rose"
        />
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#0F172A]">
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
                <Bar dataKey="revenue" fill="#4F46E5" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-extrabold text-[#0F172A]">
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
