import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { analyticsApi } from "../api/endpoints";
import { DataTable, type Column } from "../components/DataTable";
import { useToast } from "../context/ToastContext";
import type { AdminAnalytics, EventAnalyticsItem } from "../types";
import { extractErrorMessage, formatCurrency } from "../utils/format";

export function AdminAnalyticsPage() {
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
        <div className="h-72 rounded-2xl bg-slate-200" />
        <div className="h-72 rounded-2xl bg-slate-200" />
      </div>
    );
  }

  const timeSeries = analytics.revenue_over_time.map((p) => ({
    date: p.date,
    revenue: Number(p.revenue),
    bookings: p.bookings,
  }));

  const ticketByEvent = analytics.revenue_by_event.map((e) => ({
    code: e.event_code,
    tickets: e.tickets_sold,
    revenue: Number(e.revenue),
  }));

  const columns: Column<EventAnalyticsItem>[] = [
    {
      key: "event",
      header: "Event",
      render: (r) => (
        <div>
          <p className="font-bold text-[#172033]">{r.name}</p>
          <p className="font-mono text-xs text-[#64748B]">{r.event_code}</p>
        </div>
      ),
    },
    {
      key: "bookings",
      header: "Confirmed Bookings",
      render: (r) => <span className="font-semibold">{r.total_bookings}</span>,
    },
    {
      key: "tickets",
      header: "Tickets Sold",
      render: (r) => <span className="font-bold">{r.tickets_sold}</span>,
    },
    {
      key: "revenue",
      header: "Revenue",
      render: (r) => (
        <span className="font-bold text-[#16A34A]">
          {formatCurrency(r.revenue)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-[#172033]">Analytics</h1>
        <p className="text-sm text-[#64748B]">
          Live revenue trends, booking volume, cancellation patterns, and event
          performance.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Over Time */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-3">
          <h2 className="text-base font-bold text-[#172033]">
            Revenue Over Time
          </h2>
          {timeSeries.length === 0 ? (
            <p className="py-16 text-center text-sm text-[#64748B]">
              No booking history recorded yet.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timeSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#4338CA"
                    fill="#E0E7FF"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Bookings Over Time & Cancellation Trends */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-3">
          <h2 className="text-base font-bold text-[#172033]">
            Bookings &amp; Cancellation Trends
          </h2>
          {analytics.cancellation_trends.length === 0 ? (
            <p className="py-16 text-center text-sm text-[#64748B]">
              No booking trends recorded yet.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.cancellation_trends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip />
                  <Legend />
                  <Bar
                    dataKey="confirmed"
                    name="Confirmed"
                    fill="#16A34A"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="cancelled"
                    name="Cancelled"
                    fill="#DC2626"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Tickets Sold by Event */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-3">
        <h2 className="text-base font-bold text-[#172033]">
          Tickets Sold by Event
        </h2>
        {ticketByEvent.length === 0 ? (
          <p className="py-12 text-center text-sm text-[#64748B]">
            No ticket sales recorded yet.
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ticketByEvent}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="code" tick={{ fontSize: 11, fill: "#64748B" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                <Tooltip />
                <Bar
                  dataKey="tickets"
                  name="Tickets Sold"
                  fill="#7C3AED"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-extrabold text-[#172033]">
          Event Performance Breakdown
        </h2>
        <DataTable
          columns={columns}
          rows={analytics.revenue_by_event}
          keyExtractor={(r) => r.event_id}
        />
      </div>
    </div>
  );
}
