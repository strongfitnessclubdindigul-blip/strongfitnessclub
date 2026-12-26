/**
 * Idempotent schema setup, run once per server start before the first query.
 * Plain SQL so it works the same on PGlite (local) and Neon (Vercel).
 * When you change ./schema.ts, add matching statements here (ALTER ... IF NOT EXISTS).
 */
export const migrationSql = [
  `CREATE TABLE IF NOT EXISTS users (
    id serial PRIMARY KEY,
    name text NOT NULL,
    email text NOT NULL UNIQUE,
    phone text,
    role text NOT NULL,
    password_hash text NOT NULL,
    must_change_password boolean NOT NULL DEFAULT false,
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    last_login_at timestamptz
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id text PRIMARY KEY,
    user_id integer NOT NULL,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    user_agent text
  )`,
  `CREATE TABLE IF NOT EXISTS login_logs (
    id serial PRIMARY KEY,
    user_id integer,
    email text NOT NULL,
    success boolean NOT NULL,
    ip text,
    user_agent text,
    at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS settings (key text PRIMARY KEY, value jsonb NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS plans (
    id serial PRIMARY KEY,
    name text NOT NULL,
    kind text NOT NULL DEFAULT 'membership',
    months integer NOT NULL,
    price integer NOT NULL,
    active boolean NOT NULL DEFAULT true,
    sort integer NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS members (
    id serial PRIMARY KEY,
    code text NOT NULL UNIQUE,
    name text NOT NULL,
    gender text,
    dob date,
    phone text NOT NULL,
    email text,
    address text,
    emergency_name text,
    emergency_phone text,
    blood_group text,
    health_notes text,
    batch text,
    guardian_name text,
    photo text,
    signature text,
    terms_accepted_at timestamptz,
    consent_whatsapp boolean NOT NULL DEFAULT true,
    consent_offers boolean NOT NULL DEFAULT false,
    card_token text NOT NULL UNIQUE,
    notes text,
    created_by integer,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS memberships (
    id serial PRIMARY KEY,
    member_id integer NOT NULL,
    plan_id integer,
    plan_name text NOT NULL,
    kind text NOT NULL DEFAULT 'membership',
    start_date date NOT NULL,
    end_date date NOT NULL,
    price integer NOT NULL,
    discount integer NOT NULL DEFAULT 0,
    created_by integer,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS payments (
    id serial PRIMARY KEY,
    member_id integer NOT NULL,
    membership_id integer,
    amount integer NOT NULL,
    taxable integer NOT NULL,
    cgst integer NOT NULL DEFAULT 0,
    sgst integer NOT NULL DEFAULT 0,
    mode text NOT NULL,
    reference text,
    doc_type text NOT NULL,
    doc_no text NOT NULL UNIQUE,
    description text NOT NULL,
    paid_at timestamptz NOT NULL DEFAULT now(),
    received_by integer,
    voided boolean NOT NULL DEFAULT false,
    void_reason text
  )`,
  `CREATE TABLE IF NOT EXISTS measurements (
    id serial PRIMARY KEY,
    member_id integer NOT NULL,
    taken_on date NOT NULL,
    weight real, height real, body_fat real, chest real, waist real, hips real, arms real, thighs real, calves real,
    notes text,
    by_user integer,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS messages (
    id serial PRIMARY KEY,
    member_id integer,
    channel text NOT NULL,
    "to" text NOT NULL,
    template text NOT NULL,
    subject text,
    body text NOT NULL,
    status text NOT NULL DEFAULT 'pending',
    error text,
    created_at timestamptz NOT NULL DEFAULT now(),
    sent_at timestamptz
  )`,
  `CREATE TABLE IF NOT EXISTS audit_log (
    id serial PRIMARY KEY,
    user_id integer,
    action text NOT NULL,
    entity text NOT NULL,
    entity_id text,
    detail jsonb,
    at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS counters (key text PRIMARY KEY, value integer NOT NULL)`,
  // v2: personal training needs a trainer and can be stopped early
  `ALTER TABLE memberships ADD COLUMN IF NOT EXISTS trainer_id integer`,
  `ALTER TABLE memberships ADD COLUMN IF NOT EXISTS stopped_at timestamptz`,
  `ALTER TABLE memberships ADD COLUMN IF NOT EXISTS stop_reason text`,
  // v3: scanned paper forms, incoming WhatsApp messages
  `ALTER TABLE members ADD COLUMN IF NOT EXISTS paper_front text`,
  `ALTER TABLE members ADD COLUMN IF NOT EXISTS paper_back text`,
  `CREATE TABLE IF NOT EXISTS wa_inbound (
    id serial PRIMARY KEY,
    wa_id text NOT NULL,
    name text,
    body text,
    type text NOT NULL,
    message_id text UNIQUE,
    member_id integer,
    at timestamptz NOT NULL DEFAULT now()
  )`,
  // v4: attendance, PT sheet, enquiries, offers, diet plans, WhatsApp conversations
  `ALTER TABLE memberships ADD COLUMN IF NOT EXISTS extended_days integer NOT NULL DEFAULT 0`,
  `ALTER TABLE measurements ADD COLUMN IF NOT EXISTS bp text, ADD COLUMN IF NOT EXISTS blood_sugar real, ADD COLUMN IF NOT EXISTS hemoglobin real, ADD COLUMN IF NOT EXISTS fatty_liver text`,
  `ALTER TABLE messages ADD COLUMN IF NOT EXISTS params jsonb, ADD COLUMN IF NOT EXISTS offer_id integer, ADD COLUMN IF NOT EXISTS wa_message_id text`,
  `ALTER TABLE wa_inbound ADD COLUMN IF NOT EXISTS direction text NOT NULL DEFAULT 'in', ADD COLUMN IF NOT EXISTS by_user integer`,
  `CREATE TABLE IF NOT EXISTS attendance (
    id serial PRIMARY KEY,
    member_id integer,
    user_id integer,
    day date NOT NULL,
    in_at timestamptz NOT NULL DEFAULT now(),
    out_at timestamptz,
    method text NOT NULL,
    by_user integer
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS attendance_member_day_idx ON attendance (member_id, day)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS attendance_user_day_idx ON attendance (user_id, day)`,
  `CREATE INDEX IF NOT EXISTS attendance_day_idx ON attendance (day)`,
  `CREATE TABLE IF NOT EXISTS pt_sessions (
    id serial PRIMARY KEY,
    membership_id integer NOT NULL,
    member_id integer NOT NULL,
    trainer_id integer,
    day date NOT NULL,
    trainer_present boolean NOT NULL,
    member_present boolean NOT NULL,
    start_time text,
    end_time text,
    workout text,
    next_workout text,
    notes text,
    by_user integer,
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (membership_id, day)
  )`,
  `CREATE TABLE IF NOT EXISTS enquiries (
    id serial PRIMARY KEY,
    name text,
    phone text NOT NULL,
    source text NOT NULL,
    interest text,
    status text NOT NULL DEFAULT 'new',
    wants_call boolean NOT NULL DEFAULT false,
    notes text,
    follow_up_on date,
    member_id integer,
    created_by integer,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS enquiries_phone_idx ON enquiries (phone)`,
  `CREATE TABLE IF NOT EXISTS offers (
    id serial PRIMARY KEY,
    title text NOT NULL,
    code text,
    body text NOT NULL,
    valid_till date,
    audience text NOT NULL,
    created_by integer,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS diet_plans (
    id serial PRIMARY KEY,
    member_id integer NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    by_user integer,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS wa_inbound_wa_idx ON wa_inbound (wa_id, at)`,
  `CREATE INDEX IF NOT EXISTS messages_offer_idx ON messages (offer_id)`,
  `CREATE INDEX IF NOT EXISTS messages_wa_idx ON messages (wa_message_id)`,
  `CREATE INDEX IF NOT EXISTS memberships_member_idx ON memberships (member_id, end_date)`,
  `CREATE INDEX IF NOT EXISTS payments_paid_idx ON payments (paid_at)`,
  `CREATE INDEX IF NOT EXISTS payments_member_idx ON payments (member_id)`,
  `CREATE INDEX IF NOT EXISTS measurements_member_idx ON measurements (member_id, taken_on)`,
  `CREATE INDEX IF NOT EXISTS login_logs_at_idx ON login_logs (at)`,
  `CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id)`,
  // Default plans (same prices as the website) – only when the table is empty
  `INSERT INTO plans (name, kind, months, price, sort)
   SELECT * FROM (VALUES
     ('Monthly', 'membership', 1, 149900, 1),
     ('Quarterly', 'membership', 3, 399900, 2),
     ('Half-Yearly', 'membership', 6, 699900, 3),
     ('Annual', 'membership', 12, 1199900, 4),
     ('Personal Training', 'pt', 1, 450000, 5)
   ) AS v(name, kind, months, price, sort)
   WHERE NOT EXISTS (SELECT 1 FROM plans)`,
];
