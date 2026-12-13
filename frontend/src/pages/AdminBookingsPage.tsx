import { useCallback, useEffect, useState } from "react";
import { ReceiptText, Search } from "lucide-react";
import { analyticsApi } from "../api/endpoints";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { DataTable, type Column } from "../components/DataTable";
import { EmptyState } from "../components/EmptyState";
import { useToast } from "../context/ToastContext";
import type { AdminBookingItem } from "../types";
import {
  extractErrorMessage,
  formatCurrency,
  formatEventDate,
} from "../utils/format";

export function AdminBookingsPage() {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<AdminBookingItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [sortBy, setSortBy] = useState("date_desc");
  const [loading, setLoading] = useState(true);
  const pageSize = 15;

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await analyticsApi.listBookings({
        q: search.trim() || undefined,
        status: statusFilter || undefined,
        sort_by: sortBy,
        page,
        page_size: pageSize,
      });
      setBookings(res.items);
      setTotal(res.total);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load bookings"), "error");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, sortBy, page, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadBookings();
    }, 120);
    return () => clearTimeout(timer);
  }, [loadBookings]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const columns: Column<AdminBookingItem>[] = [
    {
      key: "ref",
      header: "Reference",
      render: (b) => (
        <span className="font-mono text-xs font-bold text-[#4338CA]">
          {b.booking_reference}
        </span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      render: (b) => (
        <div>
          <p className="font-semibold text-[#172033]">{b.customer_name}</p>
          <p className="text-xs text-[#64748B]">{b.customer_email}</p>
        </div>
      ),
    },
    {
      key: "event",
      header: "Event",
      render: (b) => (
        <div>
          <p className="font-semibold text-[#172033]">{b.event_name}</p>
          <p className="font-mono text-xs text-[#64748B]">{b.event_code}</p>
        </div>
      ),
    },
    {
      key: "tickets",
      header: "Tickets",
      render: (b) => <span className="font-bold">{b.tickets_count}</span>,
    },
    {
      key: "amount",
      header: "Amount",
      render: (b) => (
        <span className="font-bold text-[#172033]">
          {formatCurrency(b.total_price)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (b) => (
        <div className="flex flex-col gap-1 items-start">
          <Badge variant={b.status === "confirmed" ? "success" : "danger"}>
            {b.status.toUpperCase()}
          </Badge>
          <span className="text-[11px] text-[#64748B]">
            Email: {b.confirmation_email_status}
          </span>
        </div>
      ),
    },
    {
      key: "booked_at",
      header: "Booked Date",
      render: (b) => (
        <span className="text-xs text-[#64748B]">
          {formatEventDate(b.booked_at)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#172033]">
          Manage Bookings
        </h1>
        <p className="text-sm text-[#64748B]">
          Search, filter, and monitor every customer reservation and email
          delivery status.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search ref, customer, email, or event..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-[#4338CA] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by booking status"
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-[#172033] focus:border-[#4338CA] focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <select
          aria-label="Sort bookings"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-[#172033] focus:border-[#4338CA] focus:outline-none"
        >
          <option value="date_desc">Newest First</option>
          <option value="date_asc">Oldest First</option>
          <option value="amount_desc">Highest Amount</option>
          <option value="amount_asc">Lowest Amount</option>
        </select>
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={<ReceiptText className="h-6 w-6" />}
          title="No bookings match your filters"
          description="Try clearing the search query or status filter."
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={bookings}
            keyExtractor={(b) => b.id}
          />
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>
              Showing page {page} of {totalPages} ({total} total bookings)
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
