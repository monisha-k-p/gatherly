import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import App from "../App";

vi.mock("../api/endpoints", () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    me: vi.fn(),
    logout: vi.fn(),
    updateMe: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
    resendVerification: vi.fn(),
    verifyEmail: vi.fn(),
  },
  eventsApi: {
    list: vi.fn(),
    search: vi.fn(),
    discover: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    addSeats: vi.fn(),
    uploadImage: vi.fn(),
  },
  bookingsApi: {
    book: vi.fn(),
    myBookings: vi.fn(),
    cancel: vi.fn(),
    verify: vi.fn(),
  },
  wishlistApi: {
    list: vi.fn(),
    add: vi.fn(),
    remove: vi.fn(),
  },
  notificationsApi: {
    list: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
  },
  analyticsApi: {
    getAdminAnalytics: vi.fn(),
    listBookings: vi.fn(),
    listUsers: vi.fn(),
    getUserBookings: vi.fn(),
  },
  reviewsApi: {
    list: vi.fn(),
    create: vi.fn(),
  },
}));

import { analyticsApi, authApi, eventsApi, notificationsApi, wishlistApi } from "../api/endpoints";

describe("Gatherly UI, Email Verification, Navigation & Admin Enhancements", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
    vi.mocked(notificationsApi.list).mockResolvedValue([]);
    vi.mocked(wishlistApi.list).mockResolvedValue([]);
    vi.mocked(eventsApi.discover).mockResolvedValue({
      featured: [],
      trending: [],
      recommended: [],
    });
    vi.mocked(eventsApi.search).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      page_size: 24,
    });
  });

  it("handles interactive email verification with masked email, toast, 60s countdown, and verified UI update", async () => {
    const user = userEvent.setup();
    localStorage.setItem("gatherly_access_token", "user-token");
    vi.mocked(authApi.me).mockResolvedValue({
      id: "u1",
      full_name: "Elena Vance",
      email: "elena.vance@gatherly.dev",
      role: "user",
      is_verified: false,
      created_at: new Date().toISOString(),
    });
    vi.mocked(authApi.resendVerification).mockResolvedValue({
      message: "Verification email sent successfully!",
      masked_email: "el***@gatherly.dev",
      cooldown_seconds: 60,
    });
    vi.mocked(authApi.verifyEmail).mockResolvedValue({
      id: "u1",
      full_name: "Elena Vance",
      email: "elena.vance@gatherly.dev",
      role: "user",
      is_verified: true,
      created_at: new Date().toISOString(),
    });

    render(
      <MemoryRouter initialEntries={["/profile"]}>
        <App />
      </MemoryRouter>
    );

    expect((await screen.findAllByText(/el\*\*\*@gatherly\.dev/i)).length).toBeGreaterThanOrEqual(1);
    const sendBtn = screen.getByRole("button", { name: /send verification email/i });
    await user.click(sendBtn);

    expect(
      await screen.findByText(/verification email sent successfully!/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/resend available in \d+s/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/verification token/i), "valid-token-123456");
    await user.click(screen.getByRole("button", { name: /verify email/i }));

    expect(await screen.findByText(/your email address has been verified/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/verification token/i)).not.toBeInTheDocument();
  });

  it("enforces role-based navigation and redirects non-admin users away from admin URLs", async () => {
    const user = userEvent.setup();
    localStorage.setItem("gatherly_access_token", "user-token");
    vi.mocked(authApi.me).mockResolvedValue({
      id: "u1",
      full_name: "Alex Mercer",
      email: "alex@gatherly.dev",
      role: "user",
      is_verified: true,
      created_at: new Date().toISOString(),
    });

    render(
      <MemoryRouter initialEntries={["/admin/bookings"]}>
        <App />
      </MemoryRouter>
    );

    // Redirected to regular user home page
    expect(await screen.findByText(/discover events worth showing up for/i)).toBeInTheDocument();
    expect(screen.queryByText(/manage bookings/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/manage users/i)).not.toBeInTheDocument();

    // Profile dropdown opens with account details & logout
    await user.click(screen.getByRole("button", { name: /account menu/i }));
    expect(await screen.findByText("alex@gatherly.dev")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /sign out/i })).toBeInTheDocument();
  });

  it("renders Admin Overview, Manage Bookings, Manage Users, and Analytics for admin users", async () => {
    const user = userEvent.setup();
    localStorage.setItem("gatherly_access_token", "admin-token");
    vi.mocked(authApi.me).mockResolvedValue({
      id: "a1",
      full_name: "Gatherly Admin",
      email: "admin@gatherly.dev",
      role: "admin",
      is_verified: true,
      created_at: new Date().toISOString(),
    });
    vi.mocked(analyticsApi.getAdminAnalytics).mockResolvedValue({
      total_users: 42,
      total_events: 12,
      upcoming_events: 8,
      total_revenue: "6400.00",
      tickets_sold: 84,
      total_bookings: 36,
      confirmed_bookings: 32,
      cancelled_bookings: 4,
      cancellation_rate: 11.11,
      most_popular_events: [],
      revenue_by_event: [],
      revenue_over_time: [{ date: "2026-12-13", revenue: "6400.00", bookings: 36 }],
      bookings_over_time: [{ date: "2026-12-13", revenue: "6400.00", bookings: 36 }],
      cancellation_trends: [{ date: "2026-12-13", confirmed: 32, cancelled: 4 }],
    });
    vi.mocked(analyticsApi.listBookings).mockResolvedValue({
      items: [
        {
          id: "b1",
          booking_reference: "GTH-1234ABCD",
          customer_id: "u1",
          customer_name: "Alex Mercer",
          customer_email: "alex@gatherly.dev",
          event_id: "e1",
          event_code: "TECH-01",
          event_name: "Systems Summit",
          tickets_count: 2,
          unit_price_at_booking: "100.00",
          total_price: "200.00",
          status: "confirmed",
          confirmation_email_status: "sent",
          booked_at: new Date().toISOString(),
          cancelled_at: null,
        },
      ],
      total: 1,
      page: 1,
      page_size: 20,
    });
    vi.mocked(analyticsApi.listUsers).mockResolvedValue({
      items: [
        {
          id: "u1",
          full_name: "Alex Mercer",
          email: "alex@gatherly.dev",
          role: "user",
          is_verified: true,
          created_at: new Date().toISOString(),
          bookings_count: 2,
          total_spent: "200.00",
        },
      ],
      total: 1,
      page: 1,
      page_size: 20,
    });

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText("42")).toBeInTheDocument();
    expect(screen.getByText(/total registered users/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /manage bookings/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /manage users/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^analytics$/i })).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: /manage bookings/i }));
    expect(await screen.findByText("GTH-1234ABCD")).toBeInTheDocument();
    expect(screen.getByText("Alex Mercer")).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: /manage users/i }));
    await waitFor(() => expect(analyticsApi.listUsers).toHaveBeenCalled());
    expect(await screen.findByText("alex@gatherly.dev")).toBeInTheDocument();
  });
});
