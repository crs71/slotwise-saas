// Generated from the Supabase schema (supabase gen types), trimmed to what the app uses.
// Regenerate after a migration changes a table or a function.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Table<Row, Insert, Update> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] };

type BookingRow = {
  added_by_owner: boolean;
  business_id: string;
  created_at: string;
  customer_email: string | null;
  customer_name: string;
  ends_at: string;
  id: string;
  moved_at: string | null;
  note: string | null;
  price_cents: number;
  service_id: string;
  starts_at: string;
  status: string;
};
type BusinessRow = {
  calendar_token: string;
  created_at: string;
  id: string;
  is_demo: boolean;
  name: string;
  owner_id: string;
  plan: string;
  slug: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  timezone: string;
  subscription_status: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
};
type ProfileRow = { created_at: string; id: string; role: string };
type ServiceRow = {
  active: boolean;
  business_id: string;
  created_at: string;
  duration_min: number;
  id: string;
  name: string;
  price_cents: number;
};
type HoursRow = { business_id: string; break_end: string | null; break_start: string | null; closes_at: string; opens_at: string; weekday: number };
type StripeEventRow = { id: string; received_at: string; type: string };
type DayOffRow = { business_id: string; created_at: string; ends_on: string; id: string; note: string | null; starts_on: string };

export type Database = {
  __InternalSupabase: { PostgrestVersion: '17.1' };
  public: {
    Tables: {
      bookings: Table<BookingRow, Partial<BookingRow> & Pick<BookingRow, 'business_id' | 'customer_email' | 'customer_name' | 'ends_at' | 'service_id' | 'starts_at'>, Partial<BookingRow>>;
      businesses: Table<BusinessRow, Partial<BusinessRow> & Pick<BusinessRow, 'name' | 'owner_id' | 'slug'>, Partial<BusinessRow>>;
      days_off: Table<DayOffRow, Pick<DayOffRow, 'business_id' | 'ends_on' | 'starts_on'> & Partial<DayOffRow>, Partial<DayOffRow>>;
      profiles: Table<ProfileRow, Partial<ProfileRow> & Pick<ProfileRow, 'id'>, Partial<ProfileRow>>;
      services: Table<ServiceRow, Partial<ServiceRow> & Pick<ServiceRow, 'business_id' | 'duration_min' | 'name' | 'price_cents'>, Partial<ServiceRow>>;
      stripe_events: Table<StripeEventRow, Pick<StripeEventRow, 'id' | 'type'>, Partial<StripeEventRow>>;
      working_hours: Table<HoursRow, Omit<HoursRow, 'break_start' | 'break_end'> & Partial<Pick<HoursRow, 'break_start' | 'break_end'>>, Partial<HoursRow>>;
    };
    Views: { [_ in never]: never };
    Functions: {
      available_slots: { Args: { p_day: string; p_service: string; p_slug: string }; Returns: string[] };
      business_slug_exists: { Args: { p_slug: string }; Returns: boolean };
      book_slot: { Args: { p_email: string; p_name: string; p_service: string; p_slug: string; p_start: string }; Returns: string };
      customer_booking: { Args: { p_id: string }; Returns: { business_name: string; business_slug: string; timezone: string; service_name: string; duration_min: number; price_cents: number; starts_at: string; status: string; service_id: string }[] };
      owner_move_booking: { Args: { p_id: string; p_start: string }; Returns: undefined };
      owner_add_booking: { Args: { p_service: string; p_start: string; p_name: string; p_email?: string | null }; Returns: string };
      reschedule_customer_booking: { Args: { p_id: string; p_start: string }; Returns: string };
      cancel_customer_booking: { Args: { p_id: string }; Returns: undefined };
      calendar_feed: { Args: { p_token: string }; Returns: Json };
      reset_calendar_token: { Args: Record<PropertyKey, never>; Returns: string };
      public_business: { Args: { p_slug: string }; Returns: Json };
      reset_demo_data: { Args: Record<PropertyKey, never>; Returns: string };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Business = BusinessRow;
export type Service = ServiceRow;
export type Booking = BookingRow;
export type WorkingHours = HoursRow;
