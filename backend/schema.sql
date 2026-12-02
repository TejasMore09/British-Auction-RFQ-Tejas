CREATE TABLE IF NOT EXISTS rfqs (
    id                      SERIAL PRIMARY KEY,
    reference_id            VARCHAR(50)  NOT NULL UNIQUE,
    name                    VARCHAR(200) NOT NULL,
    bid_start_time          TIMESTAMPTZ  NOT NULL,
    bid_close_time          TIMESTAMPTZ  NOT NULL,
    original_bid_close_time TIMESTAMPTZ  NOT NULL,
    forced_close_time       TIMESTAMPTZ  NOT NULL,
    pickup_date             DATE         NOT NULL,
    trigger_window_minutes  INT          NOT NULL CHECK (trigger_window_minutes > 0),
    extension_minutes       INT          NOT NULL CHECK (extension_minutes > 0),
    trigger_type            VARCHAR(20)  NOT NULL CHECK (trigger_type IN ('BID_RECEIVED', 'ANY_RANK_CHANGE', 'L1_RANK_CHANGE')),
    created_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CHECK (forced_close_time > original_bid_close_time),
    CHECK (bid_close_time <= forced_close_time)
);

CREATE TABLE IF NOT EXISTS bids (
    id                  SERIAL PRIMARY KEY,
    rfq_id              INT           NOT NULL REFERENCES rfqs(id) ON DELETE CASCADE,
    carrier_name        VARCHAR(150)  NOT NULL,
    freight_charges     NUMERIC(12,2) NOT NULL CHECK (freight_charges >= 0),
    origin_charges      NUMERIC(12,2) NOT NULL CHECK (origin_charges >= 0),
    destination_charges NUMERIC(12,2) NOT NULL CHECK (destination_charges >= 0),
    total_amount        NUMERIC(12,2) GENERATED ALWAYS AS (freight_charges + origin_charges + destination_charges) STORED,
    transit_time_days   INT           NOT NULL CHECK (transit_time_days > 0),
    quote_valid_until   DATE          NOT NULL,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activity_logs (
    id                  SERIAL PRIMARY KEY,
    rfq_id              INT          NOT NULL REFERENCES rfqs(id) ON DELETE CASCADE,
    event_type          VARCHAR(20)  NOT NULL,
    description         TEXT         NOT NULL,
    previous_close_time TIMESTAMPTZ,
    new_close_time      TIMESTAMPTZ,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bids_rfq ON bids (rfq_id);
CREATE INDEX IF NOT EXISTS idx_logs_rfq ON activity_logs (rfq_id);
