import { apiClient } from "./client";
import type {
  AdminAnalytics,
  AuthTokenResponse,
  BookingItem,
  DiscoveryResponse,
  EventItem,
  EventSearchParams,
  NotificationItem,
  PaginatedAdminBookings,
  PaginatedAdminUsers,
  PaginatedEvents,
  ReviewItem,
  TicketVerification,
  User,
  VerificationDispatchResponse,
  WishlistItem,
} from "../types";

export const authApi = {
  async login(email: string, password: string): Promise<AuthTokenResponse> {
    const { data } = await apiClient.post<AuthTokenResponse>("/auth/login", {
      email,
      password,
    });
    return data;
  },

  async register(
    full_name: string,
    email: string,
    password: string
  ): Promise<AuthTokenResponse> {
    const { data } = await apiClient.post<AuthTokenResponse>("/auth/register", {
      full_name,
      email,
      password,
    });
    return data;
  },

  async me(): Promise<User> {
    const { data } = await apiClient.get<User>("/auth/me");
    return data;
  },

  async updateMe(full_name: string): Promise<User> {
    const { data } = await apiClient.patch<User>("/auth/me", { full_name });
    return data;
  },

  async logout(refresh_token: string | null): Promise<void> {
    await apiClient.post("/auth/logout", { refresh_token });
  },

  async forgotPassword(email: string): Promise<{ message: string }> {
    const { data } = await apiClient.post<{ message: string }>(
      "/auth/forgot-password",
      { email }
    );
    return data;
  },

  async resetPassword(
    token: string,
    new_password: string
  ): Promise<{ message: string }> {
    const { data } = await apiClient.post<{ message: string }>(
      "/auth/reset-password",
      { token, new_password }
    );
    return data;
  },

  async resendVerification(): Promise<VerificationDispatchResponse> {
    const { data } = await apiClient.post<VerificationDispatchResponse>(
      "/auth/resend-verification"
    );
    return data;
  },

  async verifyEmail(token: string): Promise<User> {
    const { data } = await apiClient.post<User>("/auth/verify-email", {
      token,
    });
    return data;
  },
};

export const eventsApi = {
  async list(params?: EventSearchParams): Promise<PaginatedEvents> {
    const { data } = await apiClient.get<PaginatedEvents>("/events", { params });
    return data;
  },

  async search(params: EventSearchParams): Promise<PaginatedEvents> {
    const { data } = await apiClient.get<PaginatedEvents>("/events/search", {
      params,
    });
    return data;
  },

  async discover(): Promise<DiscoveryResponse> {
    const { data } = await apiClient.get<DiscoveryResponse>("/events/discover");
    return data;
  },

  async getById(eventId: string): Promise<EventItem> {
    const { data } = await apiClient.get<EventItem>(`/events/${eventId}`);
    return data;
  },

  async create(payload: {
    event_code: string;
    name: string;
    description: string;
    venue: string;
    category: string;
    event_datetime: string;
    ticket_price: string;
    total_seats: number;
    is_featured: boolean;
    image_url?: string | null;
  }): Promise<EventItem> {
    const { data } = await apiClient.post<EventItem>("/events", payload);
    return data;
  },

  async update(
    eventId: string,
    payload: Partial<{
      name: string;
      description: string;
      venue: string;
      category: string;
      event_datetime: string;
      ticket_price: string;
      total_seats: number;
      is_featured: boolean;
      image_url: string | null;
    }>
  ): Promise<EventItem> {
    const { data } = await apiClient.put<EventItem>(`/events/${eventId}`, payload);
    return data;
  },

  async remove(eventId: string): Promise<void> {
    await apiClient.delete(`/events/${eventId}`);
  },

  async addSeats(eventId: string, additional_seats: number): Promise<EventItem> {
    const { data } = await apiClient.post<EventItem>(
      `/events/${eventId}/add-seats`,
      { additional_seats }
    );
    return data;
  },

  async uploadImage(file: File): Promise<{ image_url: string }> {
    const formData = new FormData();
    formData.append("file", file);
    const { data } = await apiClient.post<{ image_url: string }>(
      "/events/upload-image",
      formData,
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return data;
  },
};

export const bookingsApi = {
  async book(
    eventId: string,
    tickets_count: number,
    idempotencyKey?: string
  ): Promise<BookingItem> {
    const { data } = await apiClient.post<BookingItem>(
      `/events/${eventId}/book`,
      { tickets_count },
      idempotencyKey
        ? { headers: { "Idempotency-Key": idempotencyKey } }
        : undefined
    );
    return data;
  },

  async myBookings(): Promise<BookingItem[]> {
    const { data } = await apiClient.get<BookingItem[]>("/bookings/me");
    return data;
  },

  async cancel(bookingId: string): Promise<BookingItem> {
    const { data } = await apiClient.post<BookingItem>(
      `/bookings/${bookingId}/cancel`
    );
    return data;
  },

  async verify(
    bookingReference: string,
    sig?: string
  ): Promise<TicketVerification> {
    const { data } = await apiClient.get<TicketVerification>(
      `/bookings/verify/${encodeURIComponent(bookingReference)}`,
      { params: sig ? { sig } : undefined }
    );
    return data;
  },
};

export const wishlistApi = {
  async list(): Promise<WishlistItem[]> {
    const { data } = await apiClient.get<WishlistItem[]>("/wishlist");
    return data;
  },

  async add(eventId: string): Promise<WishlistItem> {
    const { data } = await apiClient.post<WishlistItem>(`/wishlist/${eventId}`);
    return data;
  },

  async remove(eventId: string): Promise<void> {
    await apiClient.delete(`/wishlist/${eventId}`);
  },
};

export const notificationsApi = {
  async list(): Promise<NotificationItem[]> {
    const { data } = await apiClient.get<NotificationItem[]>("/notifications");
    return data;
  },

  async markRead(id: string): Promise<NotificationItem> {
    const { data } = await apiClient.patch<NotificationItem>(
      `/notifications/${id}/read`
    );
    return data;
  },

  async markAllRead(): Promise<void> {
    await apiClient.patch("/notifications/read-all");
  },
};

export const analyticsApi = {
  async getAdminAnalytics(): Promise<AdminAnalytics> {
    const { data } = await apiClient.get<AdminAnalytics>("/admin/analytics");
    return data;
  },

  async listBookings(params?: {
    q?: string;
    status?: string;
    sort_by?: string;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedAdminBookings> {
    const { data } = await apiClient.get<PaginatedAdminBookings>(
      "/admin/bookings",
      { params }
    );
    return data;
  },

  async listUsers(params?: {
    q?: string;
    role?: string;
    is_verified?: boolean;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedAdminUsers> {
    const { data } = await apiClient.get<PaginatedAdminUsers>("/admin/users", {
      params,
    });
    return data;
  },

  async getUserBookings(userId: string): Promise<BookingItem[]> {
    const { data } = await apiClient.get<BookingItem[]>(
      `/admin/users/${userId}/bookings`
    );
    return data;
  },
};

export const reviewsApi = {
  async list(eventId: string): Promise<ReviewItem[]> {
    const { data } = await apiClient.get<ReviewItem[]>(
      `/events/${eventId}/reviews`
    );
    return data;
  },

  async create(
    eventId: string,
    rating: number,
    comment: string
  ): Promise<ReviewItem> {
    const { data } = await apiClient.post<ReviewItem>(
      `/events/${eventId}/reviews`,
      { rating, comment }
    );
    return data;
  },
};
