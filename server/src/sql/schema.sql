-- Alegnta · Community Safety Map (Feature 3, Phase 1)
--
-- Safe-stop reports are stored at grid-cell resolution only. There are
-- deliberately no columns for names, accounts, emails, phone numbers, IP
-- addresses, device identifiers or exact coordinates. Reports start as
-- 'pending' and are only ever exposed through the aggregated public endpoint
-- after a moderator approves them AND the cell reaches the aggregation
-- threshold (3 or more reports, see src/lib/config.js).

CREATE TABLE IF NOT EXISTS safe_stop_reports (
    id             BIGSERIAL PRIMARY KEY,
    category       TEXT NOT NULL,
    transport_type TEXT NOT NULL,
    area_key       TEXT NOT NULL,
    grid_lat       NUMERIC(8, 3) NOT NULL,
    grid_lng       NUMERIC(8, 3) NOT NULL,
    note           TEXT,
    status         TEXT NOT NULL DEFAULT 'pending',
    is_demo        BOOLEAN NOT NULL DEFAULT FALSE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    moderated_at   TIMESTAMPTZ,
    CONSTRAINT safe_stop_reports_category_check CHECK (
        category IN ('lighting', 'isolation', 'harassment', 'walking_route')
    ),
    CONSTRAINT safe_stop_reports_transport_check CHECK (
        transport_type IN ('minibus_taxi', 'city_bus', 'bajaj', 'ride_hailing', 'on_foot', 'other')
    ),
    CONSTRAINT safe_stop_reports_status_check CHECK (
        status IN ('pending', 'approved', 'rejected')
    ),
    CONSTRAINT safe_stop_reports_note_length_check CHECK (
        note IS NULL OR char_length(note) <= 300
    ),
    CONSTRAINT safe_stop_reports_area_key_check CHECK (
        area_key ~ '^-?[0-9]+\.[0-9]{3}_-?[0-9]+\.[0-9]{3}$'
    )
);

CREATE INDEX IF NOT EXISTS safe_stop_reports_public_idx
    ON safe_stop_reports (status, created_at DESC);

CREATE INDEX IF NOT EXISTS safe_stop_reports_area_idx
    ON safe_stop_reports (area_key);

CREATE INDEX IF NOT EXISTS safe_stop_reports_moderation_idx
    ON safe_stop_reports (status, created_at ASC);

COMMENT ON TABLE safe_stop_reports IS
    'Anonymous safe-stop reports. Approximate grid cells only; no identifiers or exact coordinates.';
COMMENT ON COLUMN safe_stop_reports.area_key IS
    'Grid cell key (lat_lng at 0.005 degree steps, ~550 m) used for aggregation.';
COMMENT ON COLUMN safe_stop_reports.note IS
    'Optional free text, max 300 chars. Contact details are rejected by the API.';
COMMENT ON COLUMN safe_stop_reports.is_demo IS
    'True only for seeded demonstration rows; surfaced as demo data in the UI.';
