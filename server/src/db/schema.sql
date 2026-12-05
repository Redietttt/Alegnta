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
  status text not null default 'pending_review',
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
  constraint incident_reports_status_check check (
    status in ('pending_review', 'reviewed', 'approved_for_aggregation', 'rejected')
  ),
  constraint incident_reports_locale_check check (locale in ('en', 'am'))
);

create index if not exists incident_reports_created_at_idx on incident_reports (created_at desc);
create index if not exists incident_reports_category_idx on incident_reports (category);

-- Alengta · Feature 2 (Phase 2): journey fingerprints.
-- One fingerprint belongs to exactly one incident report. Narrative fields are
-- encrypted exactly like the report itself; only the transport mode, the colour
-- and the journey length stay readable, so authorised reviewers can aggregate
-- patterns without decrypting individual rows. No column here is ever exposed
-- through a public endpoint.
create table if not exists journey_fingerprints (
  incident_id uuid primary key references incident_reports (id) on delete cascade,
  transport_mode text not null,
  journey_minutes smallint,
  vehicle_color text,
  route_ciphertext text,
  boarding_ciphertext text,
  drop_off_ciphertext text,
  vehicle_description_ciphertext text,
  registration_ciphertext text,
  created_at timestamptz not null default now(),
  constraint journey_fingerprints_transport_check check (
    transport_mode in ('minibus', 'city_bus', 'light_rail')
  ),
  constraint journey_fingerprints_minutes_check check (
    journey_minutes is null or (journey_minutes between 1 and 360)
  ),
  constraint journey_fingerprints_color_check check (
    vehicle_color is null or vehicle_color in (
      'white',
      'silver',
      'grey',
      'black',
      'blue',
      'red',
      'green',
      'yellow',
      'other'
    )
  )
);

create index if not exists journey_fingerprints_mode_idx
  on journey_fingerprints (transport_mode, created_at desc);

-- Alengta · Feature 2 (Phase 3): moderation lifecycle.
-- Databases created in Phase 1/2 still carry the old constraint and default, so
-- the constraint is dropped, legacy values are mapped once, and the new set is
-- added. Every statement is safe to run repeatedly.
alter table incident_reports drop constraint if exists incident_reports_status_check;
update incident_reports set status = 'pending_review' where status = 'received';
update incident_reports set status = 'reviewed' where status = 'reviewing';
update incident_reports set status = 'rejected' where status = 'closed';
alter table incident_reports alter column status set default 'pending_review';
alter table incident_reports add constraint incident_reports_status_check check (
  status in ('pending_review', 'reviewed', 'approved_for_aggregation', 'rejected')
);

-- Administrative audit trail. It intentionally has no column that can hold report
-- content: only the action, the report reference, the status transition and a
-- generic actor label are recorded.
create table if not exists moderation_audit_log (
  id bigserial primary key,
  incident_id uuid references incident_reports (id) on delete set null,
  reference_code text,
  action text not null,
  from_status text,
  to_status text,
  actor text not null default 'moderator',
  created_at timestamptz not null default now(),
  constraint moderation_audit_log_action_check check (
    action in ('report_viewed', 'status_changed')
  )
);

-- Feature 3 (community safety intelligence): coarse, grid-snapped area keys on
-- approved reports. Only the centre of the ~550 m aggregation cell is stored, never
-- the point a reporter selected, and the value is never exposed per report.
alter table incident_reports add column if not exists area_key text;
alter table incident_reports add column if not exists grid_lat double precision;
alter table incident_reports add column if not exists grid_lng double precision;

create index if not exists incident_reports_status_created_idx
  on incident_reports (status, created_at asc);
create index if not exists incident_reports_area_status_idx
  on incident_reports (status, area_key, category);
create index if not exists moderation_audit_log_created_idx
  on moderation_audit_log (created_at desc);
create index if not exists moderation_audit_log_incident_idx
  on moderation_audit_log (incident_id, created_at desc);

-- Feature 4 (First-Hours Support Guide): verified support directory.
-- Rows start as 'unverified' and are only published after a named reviewer
-- confirms the organisation, contact details and services directly. The public
-- endpoint reads verified rows only, so an unconfirmed listing can never appear.
create table if not exists support_directory (
  id uuid primary key default gen_random_uuid(),
  organisation_name text not null,
  organisation_name_am text,
  service_type text not null,
  area text,
  address text,
  phone text,
  hours text,
  languages text[] not null default '{}',
  services text,
  verification_status text not null default 'unverified',
  verification_note text,
  verified_at timestamptz,
  verified_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint support_directory_service_type_check check (
    service_type in ('medical', 'psychological', 'legal', 'shelter', 'hotline', 'other')
  ),
  constraint support_directory_verification_check check (
    verification_status in ('unverified', 'pending', 'verified', 'rejected')
  )
);

create index if not exists support_directory_verified_idx
  on support_directory (verification_status, service_type);
