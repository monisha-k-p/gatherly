import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi, beforeEach } from "vitest";

import App from "../App";
import { BookingForm } from "../components/BookingForm";
import { TicketCard } from "../components/TicketCard";

// Mock axios client module cleanly for frontend unit/integration tests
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
  },
  reviewsApi: {
    list: vi.fn(),
    create: vi.fn(),
  },
}));

import { authApi, bookingsApi, eventsApi, notificationsApi, wishlistApi } from "../api/endpoints";

describe("Gatherly Frontend Suite", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    vi.mocked(notificationsApi.list).mockResolvedValue([]);
    vi.mocked(wishlistApi.list).mockResolvedValue([]);
  });

  it("redirects unauthenticated visitors to login and validates login form", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/"]}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: /welcome back/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByText(/valid email/i)).toBeInTheDocument();
  });

  it("validates register password confirmation mismatch", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/register"]}>
        <App />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/full name/i), "Elena Vance");
    await user.type(screen.getByLabelText(/^email/i), "elena@gatherly.test");
    await user.type(screen.getByLabelText(/^password$/i), "Password123");
    await user.type(screen.getByLabelText(/confirm password/i), "Mismatch123");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
  });

  it("calculates live total in BookingForm and handles sold-out state", async () => {
    const user = userEvent.setup();
    const onBook = vi.fn().mockResolvedValue(undefined);

    const { rerender } = render(
      <BookingForm
        ticketPrice="45.00"
        seatsAvailable={5}
        isPastEvent={false}
        isSubmitting={false}
        onBook={onBook}
      />
    );

    expect(screen.getByTestId("booking-total")).toHaveTextContent("$45.00");
    await user.click(screen.getByRole("button", { name: /increase quantity/i }));
    await user.click(screen.getByRole("button", { name: /increase quantity/i }));
    expect(screen.getByTestId("booking-total")).toHaveTextContent("$135.00");

    await user.click(screen.getByRole("button", { name: /confirm booking/i }));
    await waitFor(() => expect(onBook).toHaveBeenCalledWith(3));

    rerender(
      <BookingForm
        ticketPrice="45.00"
        seatsAvailable={0}
        isPastEvent={false}
        isSubmitting={false}
        onBook={onBook}
      />
    );
    expect(screen.getByRole("button", { name: /sold out/i })).toBeDisabled();
  });

  it("renders TicketCard with booking reference, QR code, and VOID watermark when cancelled", () => {
    const baseBooking = {
      id: "b1",
      booking_reference: "GTH-9988AABB",
      user_id: "u1",
      event_id: "e1",
      tickets_count: 2,
      unit_price_at_booking: "50.00",
      total_price: "100.00",
      status: "confirmed" as const,
      booked_at: new Date().toISOString(),
      cancelled_at: null,
      qr_signature: "sig123",
      qr_payload: "GATHERLY|ref=GTH-9988AABB|sig=sig123",
      event: {
        id: "e1",
        event_code: "MUS-1",
        name: "Synthwave Night",
        venue: "Echo Hall",
        category: "Music",
        event_datetime: new Date(Date.now() + 86400000).toISOString(),
        image_url: null,
      },
    };

    const { rerender } = render(<TicketCard booking={baseBooking} />);
    expect(screen.getAllByText("GTH-9988AABB").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("VOID")).not.toBeInTheDocument();

    rerender(
      <TicketCard
        booking={{
          ...baseBooking,
          status: "cancelled",
          cancelled_at: new Date().toISOString(),
        }}
      />
    );
    expect(screen.getByText("VOID")).toBeInTheDocument();
  });

  it("supports event search & filtering when authenticated", async () => {
    const user = userEvent.setup();
    localStorage.setItem("gatherly_access_token", "fake-token");
    vi.mocked(authApi.me).mockResolvedValue({
      id: "u1",
      full_name: "Alex",
      email: "alex@gatherly.test",
      role: "user",
      is_verified: true,
      created_at: new Date().toISOString(),
    });
    vi.mocked(eventsApi.discover).mockResolvedValue({
      featured: [],
      trending: [],
      recommended: [],
    });
    vi.mocked(eventsApi.search).mockResolvedValue({
      items: [
        {
          id: "e1",
          event_code: "TECH-1",
          name: "React Summit",
          description: "Frontend engineering",
          venue: "Pier 27",
          category: "Technology",
          event_datetime: new Date(Date.now() + 86400000).toISOString(),
          ticket_price: "80.00",
          total_seats: 100,
          seats_available: 42,
          is_featured: true,
          image_url: null,
          created_by: "admin1",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          average_rating: 4.8,
          review_count: 10,
        },
      ],
      total: 1,
      page: 1,
      page_size: 20,
    });
    vi.mocked(bookingsApi.myBookings).mockResolvedValue([]);

    render(
      <MemoryRouter initialEntries={["/"]}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText("React Summit")).toBeInTheDocument();
    const searchInput = screen.getByPlaceholderText(/search events by name or venue/i);
    await user.type(searchInput, "React");
    await waitFor(() =>
      expect(eventsApi.search).toHaveBeenCalledWith(
        expect.objectContaining({ q: "React" })
      )
    );
  });

  it("renders Admin Ticket Verification and displays valid vs cancelled states", async () => {
    const user = userEvent.setup();
    localStorage.setItem("gatherly_access_token", "admin-token");
    vi.mocked(authApi.me).mockResolvedValue({
      id: "a1",
      full_name: "Admin",
      email: "admin@gatherly.test",
      role: "admin",
      is_verified: true,
      created_at: new Date().toISOString(),
    });
    vi.mocked(bookingsApi.verify).mockResolvedValue({
      valid: false,
      status: "cancelled",
      message: "Ticket has been cancelled and is VOID",
      booking_reference: "GTH-VOID9999",
      tickets_count: 2,
      holder_name: "Alex",
      event_name: "Jazz Gala",
      venue: "Blue Note",
      event_datetime: new Date().toISOString(),
      booked_at: new Date().toISOString(),
      cancelled_at: new Date().toISOString(),
    });

    render(
      <MemoryRouter initialEntries={["/admin/verify"]}>
        <App />
      </MemoryRouter>
    );

    const input = await screen.findByLabelText(/booking reference/i);
    await user.type(input, "GTH-VOID9999");
    await user.click(screen.getByRole("button", { name: /verify ticket/i }));

    expect(await screen.findByText(/cancelled and is void/i)).toBeInTheDocument();
  });

  it("supports cancelling a booking in MyBookingsPage and creating an event in AdminEventsPage", async () => {
    const user = userEvent.setup();
    localStorage.setItem("gatherly_access_token", "admin-token");
    vi.mocked(authApi.me).mockResolvedValue({
      id: "a1",
      full_name: "Admin",
      email: "admin@gatherly.test",
      role: "admin",
      is_verified: true,
      created_at: new Date().toISOString(),
    });

    const futureIso = new Date(Date.now() + 86400000 * 5).toISOString();
    const confirmedBooking = {
      id: "bk-1",
      booking_reference: "GTH-CANCEL01",
      user_id: "a1",
      event_id: "ev-1",
      tickets_count: 2,
      unit_price_at_booking: "40.00",
      total_price: "80.00",
      status: "confirmed" as const,
      booked_at: new Date().toISOString(),
      cancelled_at: null,
      qr_signature: "sig",
      qr_payload: "GATHERLY|ref=GTH-CANCEL01|sig=sig",
      event: {
        id: "ev-1",
        event_code: "MUS-1",
        name: "Live Synth Gala",
        venue: "Main Hall",
        category: "Music",
        event_datetime: futureIso,
        image_url: null,
      },
    };
    vi.mocked(bookingsApi.myBookings).mockResolvedValue([confirmedBooking]);
    vi.mocked(bookingsApi.cancel).mockResolvedValue({
      ...confirmedBooking,
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={["/bookings"]}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText("GTH-CANCEL01")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^cancel$/i }));
    await user.click(
      await screen.findByRole("button", { name: /confirm cancellation/i })
    );
    await waitFor(() => expect(bookingsApi.cancel).toHaveBeenCalledWith("bk-1"));
    unmount();

    // Admin Event Management creation flow
    vi.mocked(eventsApi.search).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      page_size: 50,
    });
    vi.mocked(eventsApi.create).mockResolvedValue({
      id: "ev-new",
      event_code: "NEW-01",
      name: "New Conference",
      description: "Detailed engineering conference description",
      venue: "Civic Center",
      category: "Technology",
      event_datetime: futureIso,
      ticket_price: "49.00",
      total_seats: 100,
      seats_available: 100,
      is_featured: false,
      image_url: null,
      created_by: "a1",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      average_rating: null,
      review_count: 0,
    });

    render(
      <MemoryRouter initialEntries={["/admin/events"]}>
        <App />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole("button", { name: /create event/i }));
    await user.type(screen.getByLabelText(/event code/i), "NEW-01");
    await user.type(screen.getByLabelText(/event name/i), "New Conference");
    await user.type(screen.getByLabelText(/^venue$/i), "Civic Center");
    const descBox = document.querySelector("textarea")!;
    await user.type(descBox, "Detailed engineering conference description");
    const submitButtons = screen.getAllByRole("button", { name: /create event/i });
    await user.click(submitButtons[submitButtons.length - 1]);

    await waitFor(() => expect(eventsApi.create).toHaveBeenCalled());
  });
});
