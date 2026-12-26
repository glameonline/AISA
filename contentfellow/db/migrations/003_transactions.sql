-- Deals, offers, bookings, money. Amounts are integer minor units.
create table deals (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique,
  brand_org_id uuid not null references orgs(id),
  creator_id uuid not null references creators(id),
  campaign_id uuid references campaigns(id) on delete set null,
  origin text not null default 'marketplace' check (origin in ('marketplace','creator')),
  status text not null default 'negotiating' check (status in ('negotiating','agreed','declined','expired','withdrawn')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index deals_brand_ix on deals (brand_org_id); create index deals_creator_ix on deals (creator_id);
create table offers (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references deals(id) on delete cascade,
  version int not null,
  made_by text not null check (made_by in ('brand','creator')),
  user_id uuid references users(id) on delete set null,
  currency char(3) not null,
  price_minor int not null check (price_minor > 0),
  travel_minor int not null default 0 check (travel_minor >= 0),
  licence_minor int not null default 0 check (licence_minor >= 0),
  exclusivity_minor int not null default 0 check (exclusivity_minor >= 0),
  deliverables text not null, due_date date, usage_rights text not null default '', exclusivity text not null default '',
  revisions int not null default 1 check (revisions between 0 and 20),
  message text not null default '',
  terms_hash text not null,             -- both sides accept this exact hash
  status text not null default 'open' check (status in ('open','accepted','declined','countered','expired','withdrawn')),
  expires_at timestamptz not null, created_at timestamptz not null default now(), decided_at timestamptz,
  unique (deal_id, version)
);
create unique index offers_one_open_ix on offers (deal_id) where status = 'open';

create table fee_snapshots (
  id uuid primary key default gen_random_uuid(),
  currency char(3) not null, subtotal_minor int not null,
  brand_fee_bps int not null, brand_fee_minor int not null,
  creator_fee_bps int not null, creator_fee_minor int not null,
  discount_minor int not null default 0,
  brand_total_minor int not null, creator_net_minor int not null, platform_fee_minor int not null,
  rule jsonb not null, created_at timestamptz not null default now(),
  check (brand_total_minor = subtotal_minor + brand_fee_minor - discount_minor),
  check (creator_net_minor = subtotal_minor - creator_fee_minor),
  check (platform_fee_minor = brand_total_minor - creator_net_minor)
);
create table bookings (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique,
  deal_id uuid not null unique references deals(id),
  offer_id uuid not null unique references offers(id),
  brand_org_id uuid not null references orgs(id), creator_id uuid not null references creators(id),
  campaign_id uuid references campaigns(id) on delete set null,
  fee_id uuid not null unique references fee_snapshots(id),
  state text not null default 'awaiting_contract' check (state in ('awaiting_contract','awaiting_payment','in_production','submitted','revision_requested','approved','published','completed','cancelled','disputed','refunded')),
  state_before_dispute text,
  contract jsonb not null, contract_hash text not null,
  brand_signed_at timestamptz, creator_signed_at timestamptz,
  revisions_used int not null default 0, due_date date,
  published_url text, report jsonb,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), completed_at timestamptz
);
create index bookings_brand_ix on bookings (brand_org_id); create index bookings_creator_ix on bookings (creator_id);
create table booking_events (id bigint generated always as identity primary key, booking_id uuid not null references bookings(id) on delete cascade, actor text not null, user_id uuid, from_state text, to_state text not null, note text not null default '', created_at timestamptz not null default now());
create index booking_events_ix on booking_events (booking_id);
create table submissions (id uuid primary key default gen_random_uuid(), booking_id uuid not null references bookings(id) on delete cascade, url text, upload_id uuid references uploads(id), note text not null default '', feedback text, created_at timestamptz not null default now());

create table payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references bookings(id), org_id uuid references orgs(id),
  provider text not null, provider_ref text,
  kind text not null check (kind in ('charge','payout','refund')),
  status text not null default 'pending' check (status in ('pending','succeeded','failed','cancelled')),
  amount_minor int not null check (amount_minor >= 0), currency char(3) not null,
  idempotency_key text not null unique,
  created_at timestamptz not null default now(), settled_at timestamptz
);
create unique index payments_one_live_charge_ix on payments (booking_id) where kind = 'charge' and status in ('pending','succeeded');
create unique index payments_one_payout_ix on payments (booking_id) where kind = 'payout' and status in ('pending','succeeded');
create index payments_ref_ix on payments (provider, provider_ref);
create table webhook_events (provider text not null, event_id text not null, type text not null, received_at timestamptz not null default now(), processed_at timestamptz, primary key (provider, event_id));
create table invoices (id uuid primary key default gen_random_uuid(), number text not null unique, booking_id uuid not null references bookings(id), to_org_id uuid not null references orgs(id), kind text not null check (kind in ('brand_invoice','creator_statement')), lines jsonb not null, total_minor int not null, currency char(3) not null, tax_note text not null default '', created_at timestamptz not null default now(), unique (booking_id, kind));
create sequence invoice_seq start 1001;
create table disputes (id uuid primary key default gen_random_uuid(), booking_id uuid not null references bookings(id), opened_by uuid references orgs(id), kind text not null check (kind in ('dispute','refund_request')), reason text not null, status text not null default 'open' check (status in ('open','proposed','resolved','rejected')), proposed_refund_minor int, proposed_by uuid references users(id), decided_by uuid references users(id), resolution text, created_at timestamptz not null default now(), resolved_at timestamptz, check (decided_by is null or decided_by is distinct from proposed_by));
create unique index disputes_one_open_ix on disputes (booking_id) where status in ('open','proposed');
create table reviews (id uuid primary key default gen_random_uuid(), booking_id uuid not null references bookings(id), by_side text not null check (by_side in ('brand','creator')), rating int not null check (rating between 1 and 5), body text not null default '', status text not null default 'published' check (status in ('published','hidden')), created_at timestamptz not null default now(), unique (booking_id, by_side));

-- Append-only tables.
create function app.immutable() returns trigger language plpgsql as $$ begin raise exception '% is append-only', tg_table_name; end $$;
create trigger fee_snapshots_immutable before update or delete on fee_snapshots for each row execute function app.immutable();
create trigger booking_events_immutable before update on booking_events for each row execute function app.immutable();

-- ---------- Messaging ----------
create table conversations (id uuid primary key default gen_random_uuid(), brand_org_id uuid not null references orgs(id) on delete cascade, creator_id uuid not null references creators(id) on delete cascade, campaign_id uuid references campaigns(id) on delete set null, blocked_by uuid references orgs(id), last_message_at timestamptz, created_at timestamptz not null default now());
create unique index conversations_uq on conversations (brand_org_id, creator_id, coalesce(campaign_id, '00000000-0000-0000-0000-000000000000'));
create table messages (id uuid primary key default gen_random_uuid(), conversation_id uuid not null references conversations(id) on delete cascade, sender_org_id uuid references orgs(id) on delete set null, sender_id uuid references users(id) on delete set null, kind text not null default 'text' check (kind in ('text','offer','system')), body text not null, offer_id uuid references offers(id) on delete set null, upload_id uuid references uploads(id), created_at timestamptz not null default now());
create index messages_ix on messages (conversation_id, created_at);
create table conversation_reads (conversation_id uuid not null references conversations(id) on delete cascade, user_id uuid not null references users(id) on delete cascade, read_at timestamptz not null default now(), primary key (conversation_id, user_id));
create table reports (id uuid primary key default gen_random_uuid(), reporter_org_id uuid references orgs(id), subject_kind text not null check (subject_kind in ('creator','campaign','conversation','ip_complaint')), subject_id uuid not null, reason text not null, status text not null default 'open' check (status in ('open','closed')), created_at timestamptz not null default now());

-- ---------- Operations ----------
create table notifications (id uuid primary key default gen_random_uuid(), user_id uuid references users(id) on delete cascade, audience text not null default 'user' check (audience in ('user','admin')), category text not null, priority text not null default 'normal' check (priority in ('low','normal','high','critical')), title text not null, body text not null default '', link text, dedupe_key text unique, read_at timestamptz, created_at timestamptz not null default now(), check ((audience = 'user') = (user_id is not null)));
create index notifications_user_ix on notifications (user_id, created_at desc); create index notifications_admin_ix on notifications (created_at desc) where audience = 'admin';
create table notification_prefs (user_id uuid not null references users(id) on delete cascade, category text not null, in_app boolean not null default true, email boolean not null default true, primary key (user_id, category));
create table jobs (id uuid primary key default gen_random_uuid(), kind text not null, payload jsonb not null default '{}', dedupe_key text unique, status text not null default 'queued' check (status in ('queued','running','done','dead')), attempts int not null default 0, max_attempts int not null default 8, run_at timestamptz not null default now(), locked_at timestamptz, last_error text, created_at timestamptz not null default now(), finished_at timestamptz);
create index jobs_ready_ix on jobs (run_at) where status = 'queued';
create table email_outbox (id uuid primary key default gen_random_uuid(), to_email citext not null, template text not null, subject text not null, body text not null, provider text, sent_at timestamptz, created_at timestamptz not null default now());
create table sheet_sandbox (sheet text not null, record_id text not null, row jsonb not null, updated_at timestamptz not null default now(), primary key (sheet, record_id));
create table enquiries (id uuid primary key default gen_random_uuid(), public_id text not null unique, kind text not null default 'business' check (kind in ('business','support','ip_complaint','managed_campaign')), name text not null, email citext not null, company text not null default '', message text not null, status text not null default 'open' check (status in ('open','in_progress','closed')), user_id uuid references users(id) on delete set null, created_at timestamptz not null default now());
create table audit_log (id bigint generated always as identity primary key, at timestamptz not null default now(), actor_kind text not null check (actor_kind in ('user','staff','system','mgmt_api')), actor_id text, action text not null, target text, detail jsonb not null default '{}', ip_hash text);
create index audit_log_ix on audit_log (at desc);
create trigger audit_immutable before update or delete on audit_log for each row execute function app.immutable();
create table security_events (id bigint generated always as identity primary key, at timestamptz not null default now(), kind text not null, user_id uuid, ip_hash text, detail jsonb not null default '{}');
create table imports (id uuid primary key default gen_random_uuid(), filename text not null, mapping jsonb not null, source text not null, lawful_basis text not null, status text not null default 'preview' check (status in ('preview','committed','discarded')), totals jsonb not null default '{}', created_by uuid references users(id), created_at timestamptz not null default now());
create table import_rows (import_id uuid not null references imports(id) on delete cascade, line int not null, data jsonb not null, issues text[] not null default '{}', action text not null check (action in ('create','duplicate','invalid')), creator_id uuid, primary key (import_id, line));
create table api_usage (day date not null default current_date, provider text not null, sku text not null, calls int not null default 0, units bigint not null default 0, cost_micros_usd bigint not null default 0, errors int not null default 0, primary key (day, provider, sku));
create table ai_cache (key text primary key, value jsonb not null, model text not null, created_at timestamptz not null default now(), expires_at timestamptz not null);
create table mgmt_tokens (id uuid primary key default gen_random_uuid(), name text not null, token_hash text not null unique, scopes text[] not null, created_by uuid references users(id), created_at timestamptz not null default now(), expires_at timestamptz not null, last_used_at timestamptz, revoked_at timestamptz);
create table mgmt_changes (id uuid primary key default gen_random_uuid(), token_id uuid references mgmt_tokens(id), action text not null, payload jsonb not null, status text not null default 'awaiting_approval' check (status in ('awaiting_approval','applied','rejected')), decided_by uuid references users(id), created_at timestamptz not null default now(), decided_at timestamptz);
create table content_pages (slug text primary key, section text not null check (section in ('guide','help','legal')), title text not null, description text not null, answer text not null default '', body_md text not null, published boolean not null default false, updated_at timestamptz not null default now());
create table privacy_requests (id uuid primary key default gen_random_uuid(), user_id uuid references users(id) on delete set null, kind text not null check (kind in ('export','delete','correct')), status text not null default 'open' check (status in ('open','done','rejected')), note text not null default '', created_at timestamptz not null default now(), done_at timestamptz);
create table page_events (day date not null default current_date, name text not null, path text not null default '', hits int not null default 0, primary key (day, name, path));
