-- Foundation: extensions, geography, identity, organisations.
create extension if not exists postgis;
create extension if not exists pg_trgm;
create extension if not exists citext;
create extension if not exists pgcrypto;

create schema if not exists app;

-- Request context. Set per transaction by src/lib/db.ts; unset means "guest".
create function app.uid() returns uuid language sql stable as
$$ select nullif(current_setting('app.user_id', true), '')::uuid $$;
create function app.org() returns uuid language sql stable as
$$ select nullif(current_setting('app.org_id', true), '')::uuid $$;

-- ---------- Geography (GeoNames) ----------
create table countries (
  code char(2) primary key,
  geoname_id bigint,
  name text not null,
  continent char(2),
  currency char(3),
  languages text,
  population bigint,
  slug text not null unique
);
create table admin1 (
  country_code char(2) not null references countries(code) on delete cascade,
  code text not null,
  name text not null,
  slug text not null,
  primary key (country_code, code)
);
create table places (
  id bigint primary key,
  name text not null,
  ascii_name text not null,
  country_code char(2) not null references countries(code),
  admin1_code text,
  admin2_name text,
  feature_code text,
  population bigint not null default 0,
  timezone text,
  slug text not null,
  geog geography(point, 4326) not null
);
create index places_geog_ix on places using gist (geog);
create index places_cc_slug_ix on places (country_code, slug, population desc);
create index places_pop_ix on places (population desc);
create table place_names (
  place_id bigint not null references places(id) on delete cascade,
  name text not null,
  norm text not null,
  primary key (place_id, norm)
);
create index place_names_norm_ix on place_names (norm text_pattern_ops);
create index place_names_trgm_ix on place_names using gin (norm gin_trgm_ops);
create table postcodes (
  country_code char(2) not null,
  code text not null,
  norm text not null,
  place_name text,
  geog geography(point, 4326) not null
);
create index postcodes_ix on postcodes (norm text_pattern_ops, country_code);
create table geo_imports (
  id bigint generated always as identity primary key,
  source text not null, version text, rows int not null, imported_at timestamptz not null default now()
);

-- ---------- Configuration ----------
create table settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now(), updated_by uuid);
create table feature_flags (key text primary key, enabled boolean not null default false, description text not null default '');
create table fx_rates (currency char(3) primary key, per_gbp numeric(14,6) not null check (per_gbp > 0), source text not null, updated_at timestamptz not null default now());
create table categories (
  kind text not null check (kind in ('niche','industry','creator_type','tier')),
  slug text not null,
  label text not null,
  parent text,
  keywords text[] not null default '{}',
  related text[] not null default '{}',
  min_followers bigint, max_followers bigint,
  sort int not null default 0,
  active boolean not null default true,
  primary key (kind, slug)
);
create table plans (
  id text primary key,
  audience text not null check (audience in ('brand','creator')),
  name text not null,
  monthly_minor int not null default 0 check (monthly_minor >= 0),
  currency char(3) not null default 'GBP',
  booking_fee_bps int check (booking_fee_bps between 0 and 5000),
  description text not null default '',
  active boolean not null default true,
  sort int not null default 0
);

-- ---------- Identity ----------
create table users (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique,
  email citext not null unique,
  name text not null,
  password_hash text not null,
  email_verified_at timestamptz,
  adult_confirmed_at timestamptz,
  staff_role text check (staff_role in ('owner','finance','support','moderator')),
  mfa_secret_enc text,
  mfa_enabled_at timestamptz,
  mfa_last_step bigint,
  recovery_hashes text[] not null default '{}',
  status text not null default 'active' check (status in ('active','suspended','deleted')),
  failed_logins int not null default 0,
  locked_until timestamptz,
  terms_version text,
  marketing_opt_in boolean not null default false,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);
create table orgs (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique,
  kind text not null check (kind in ('brand','agency','creator','network')),
  name text not null,
  country_code char(2) references countries(code),
  place_id bigint references places(id),
  plan_id text references plans(id),
  status text not null default 'active' check (status in ('active','suspended','closed')),
  verification text not null default 'unverified' check (verification in ('unverified','pending','verified','rejected')),
  payout_ref text,
  payout_ready boolean not null default false,
  payout_changed_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create table org_members (
  org_id uuid not null references orgs(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','manager','member')),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index org_members_user_ix on org_members (user_id);
create table org_invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id) on delete cascade,
  email citext not null, role text not null check (role in ('manager','member')),
  token_hash text not null unique, expires_at timestamptz not null, accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create table sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  user_id uuid not null references users(id) on delete cascade,
  active_org_id uuid references orgs(id) on delete set null,
  user_agent text, ip_hash text,
  mfa_at timestamptz, stepup_at timestamptz,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index sessions_user_ix on sessions (user_id);
create table auth_tokens (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  purpose text not null check (purpose in ('verify_email','reset_password')),
  expires_at timestamptz not null,
  used_at timestamptz
);
create table rate_limits (bucket text not null, window_start timestamptz not null, hits int not null, primary key (bucket, window_start));
