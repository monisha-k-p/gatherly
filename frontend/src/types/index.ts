export type UserRole = "user" | "admin";

export interface User {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_verified: boolean;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
}

export interface VerificationDispatchResponse {
  message: string;
  masked_email: string;
  cooldown_seconds: number;
}

export interface EventItem {
  id: string;
  event_code: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  event_datetime: string;
  ticket_price: string;
  total_seats: number;
  seats_available: number;
  is_featured: boolean;
  image_url: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  average_rating: number | null;
  review_count: number;
}

export interface PaginatedEvents {
  items: EventItem[];
  total: number;
  page: number;
  page_size: number;
}

export interface BookingEventSummary {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  event_datetime: string;
  image_url: string | null;
}

export interface BookingItem {
  id: string;
  booking_reference: string;
  user_id: string;
  event_id: string;
  tickets_count: number;
  unit_price_at_booking: string;
  total_price: string;
  status: "confirmed" | "cancelled";
  confirmation_email_status?: string;
  confirmation_email_sent_at?: string | null;
  booked_at: string;
  cancelled_at: string | null;
  qr_signature: string;
  qr_payload: string;
  event: BookingEventSummary | null;
}

export interface TicketVerification {
  valid: boolean;
  status: string;
  message: string;
  booking_reference: string;
  tickets_count: number | null;
  holder_name: string | null;
  event_name: string | null;
  venue: string | null;
  event_datetime: string | null;
  booked_at: string | null;
  cancelled_at: string | null;
}

export interface WishlistItem {
  id: string;
  event_id: string;
  created_at: string;
  event: EventItem;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  booking_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface DiscoveryResponse {
  featured: EventItem[];
  trending: EventItem[];
  recommended: EventItem[];
}

export interface EventAnalyticsItem {
  event_id: string;
  event_code: string;
  name: string;
  category: string;
  tickets_sold: number;
  total_bookings: number;
  revenue: string;
}

export interface TimeSeriesPoint {
  date: string;
  revenue: string;
  bookings: number;
}

export interface CancellationTrendPoint {
  date: string;
  confirmed: number;
  cancelled: number;
}

export interface AdminAnalytics {
  total_users: number;
  total_events: number;
  upcoming_events: number;
  total_revenue: string;
  tickets_sold: number;
  total_bookings: number;
  confirmed_bookings: number;
  cancelled_bookings: number;
  cancellation_rate: number;
  most_popular_events: EventAnalyticsItem[];
  revenue_by_event: EventAnalyticsItem[];
  revenue_over_time: TimeSeriesPoint[];
  bookings_over_time: TimeSeriesPoint[];
  cancellation_trends: CancellationTrendPoint[];
}

export interface AdminBookingItem {
  id: string;
  booking_reference: string;
  customer_id: string;
  customer_name: string;
  customer_email: string;
  event_id: string;
  event_code: string;
  event_name: string;
  tickets_count: number;
  unit_price_at_booking: string;
  total_price: string;
  status: "confirmed" | "cancelled";
  confirmation_email_status: string;
  booked_at: string;
  cancelled_at: string | null;
}

export interface PaginatedAdminBookings {
  items: AdminBookingItem[];
  total: number;
  page: number;
  page_size: number;
}

export interface AdminUserItem {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_verified: boolean;
  created_at: string;
  bookings_count: number;
  total_spent: string;
}

export interface PaginatedAdminUsers {
  items: AdminUserItem[];
  total: number;
  page: number;
  page_size: number;
}

export interface ReviewItem {
  id: string;
  user_id: string;
  event_id: string;
  reviewer_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface EventSearchParams {
  q?: string;
  category?: string;
  min_price?: number;
  max_price?: number;
  start_date?: string;
  end_date?: string;
  sort_by?: "date_asc" | "date_desc" | "price_asc" | "price_desc";
  page?: number;
  page_size?: number;
}
