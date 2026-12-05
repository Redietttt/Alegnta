-- Alengta · Feature 2 (Phase 1): anonymous incident reports.
-- Content-bearing columns are stored as AES-256-GCM ciphertext produced by the
-- API. Only coarse, non-identifying attributes remain readable for triage.

create table if not exists incident_reports (
  id uuid primary key,
  reference_code text not null unique,
  category text not null,
  transport_type text,
  time_of_day text,
  occurred_on date,
  approximate_location_ciphertext text,
  description_ciphertext text,
  precise_location_ciphertext text,
  locale text not null default 'en',
  status text not null default 'received',
  created_at timestamptz not null default now(),
  constraint incident_reports_category_check check (
    category in (
      'sexual_harassment',
      'unwanted_physical_contact',
      'stalking_intimidation',
      'transit_harassment',
      'unsafe_stop',
      'other'
    )
  ),
  constraint incident_reports_transport_check check (
    transport_type is null or transport_type in (
      'minibus',
      'bus',
      'bajaj',
      'taxi',
      'walking',
      'waiting_area',
      'other'
    )
  ),
  constraint incident_reports_time_of_day_check check (
    time_of_day is null or time_of_day in (
      'early_morning',
      'morning',
      'midday',
      'afternoon',
      'evening',
      'night',
      'unknown'
    )
  ),
  constraint incident_reports_status_check check (status in ('received', 'reviewing', 'closed')),
  constraint incident_reports_locale_check check (locale in ('en', 'am'))
);

create index if not exists incident_reports_created_at_idx on incident_reports (created_at desc);
create index if not exists incident_reports_category_idx on incident_reports (category);
