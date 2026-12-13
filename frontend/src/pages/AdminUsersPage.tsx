import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, History, Search, Users } from "lucide-react";
import { analyticsApi } from "../api/endpoints";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { DataTable, type Column } from "../components/DataTable";
import { EmptyState } from "../components/EmptyState";
import { Modal } from "../components/Modal";
import { useToast } from "../context/ToastContext";
import type { AdminUserItem, BookingItem } from "../types";
import {
  extractErrorMessage,
  formatCurrency,
  formatEventDate,
  formatShortDate,
} from "../utils/format";

export function AdminUsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [historyUser, setHistoryUser] = useState<AdminUserItem | null>(null);
  const [userBookings, setUserBookings] = useState<BookingItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const pageSize = 15;

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await analyticsApi.listUsers({
        q: search.trim() || undefined,
        role: roleFilter || undefined,
        page,
        page_size: pageSize,
      });
      setUsers(res.items);
      setTotal(res.total);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load users"), "error");
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, page, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadUsers();
    }, 120);
    return () => clearTimeout(timer);
  }, [loadUsers]);

  const openHistory = async (u: AdminUserItem) => {
    setHistoryUser(u);
    setLoadingHistory(true);
    try {
      const data = await analyticsApi.getUserBookings(u.id);
      setUserBookings(data);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load booking history"), "error");
    } finally {
      setLoadingHistory(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const columns: Column<AdminUserItem>[] = [
    {
      key: "user",
      header: "User",
      render: (u) => (
        <div>
          <p className="font-bold text-[#172033]">{u.full_name}</p>
          <p className="text-xs text-[#64748B]">{u.email}</p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (u) => (
        <Badge variant={u.role === "admin" ? "violet" : "neutral"}>
          {u.role.toUpperCase()}
        </Badge>
      ),
    },
    {
      key: "verified",
      header: "Verification",
      render: (u) => (
        <Badge variant={u.is_verified ? "success" : "warning"}>
          {u.is_verified ? (
            <CheckCircle2 className="h-3 w-3" />
          ) : (
            <Clock className="h-3 w-3" />
          )}
          {u.is_verified ? "Verified" : "Unverified"}
        </Badge>
      ),
    },
    {
      key: "bookings",
      header: "Bookings",
      render: (u) => <span className="font-bold">{u.bookings_count}</span>,
    },
    {
      key: "spent",
      header: "Total Spent",
      render: (u) => (
        <span className="font-semibold text-[#172033]">
          {formatCurrency(u.total_spent)}
        </span>
      ),
    },
    {
      key: "joined",
      header: "Joined",
      render: (u) => (
        <span className="text-xs text-[#64748B]">
          {formatShortDate(u.created_at)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "History",
      render: (u) => (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => void openHistory(u)}
        >
          <History className="h-3.5 w-3.5" />
          Bookings
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#172033]">Manage Users</h1>
        <p className="text-sm text-[#64748B]">
          View registered user accounts, verification status, roles, and booking
          history.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-2xl">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by full name or email..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-[#4338CA] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => {
            setPage(1);
            setRoleFilter(e.target.value);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-[#172033] focus:border-[#4338CA] focus:outline-none"
        >
          <option value="">All Roles</option>
          <option value="user">User</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      ) : users.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No users found"
          description="No registered users match your current search."
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={users}
            keyExtractor={(u) => u.id}
          />
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>
              Page {page} of {totalPages} ({total} users)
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

      <Modal
        isOpen={Boolean(historyUser)}
        onClose={() => setHistoryUser(null)}
        title={`Booking History — ${historyUser?.full_name || ""}`}
        maxWidthClass="max-w-2xl"
      >
        {loadingHistory ? (
          <div className="h-32 rounded-xl bg-slate-200 animate-pulse" />
        ) : userBookings.length === 0 ? (
          <p className="text-sm text-[#64748B] py-4">
            This user has not placed any bookings yet.
          </p>
        ) : (
          <div className="space-y-3">
            {userBookings.map((b) => (
              <div
                key={b.id}
                className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#4338CA]">
                      {b.booking_reference}
                    </span>
                    <Badge
                      variant={b.status === "confirmed" ? "success" : "danger"}
                    >
                      {b.status.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm font-bold text-[#172033]">
                    {b.event?.name || "Event"}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {formatEventDate(b.booked_at)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-[#172033]">
                    {formatCurrency(b.total_price)}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {b.tickets_count} ticket(s)
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
