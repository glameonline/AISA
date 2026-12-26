-- Businesses, creators, campaigns.
create table businesses (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id) on delete cascade,
  provider text not null,
  provider_ref text,
  name text not null,
  category text,
  address text,
  website text,
  description text,
  country_code char(2) references countries(code),
  city text,
  geog geography(point,4326),
  geog_expires_at timestamptz,           -- set when the provider licence limits caching
  ownership text not null default 'unverified' check (ownership in ('unverified','pending','verified','rejected')),
  ownership_token text not null default encode(gen_random_bytes(12),'hex'),
  profile jsonb not null default '{}',    -- AI / rules classification, editable by the brand
  profile_source text, profile_confidence numeric(3,2), profile_updated_at timestamptz,
  created_at timestamptz not null default now()
);
create index businesses_org_ix on businesses (org_id);

create table creators (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references orgs(id) on delete set null,      -- null = imported, unclaimed
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,48}$'),
  display_name text not null,
  headline text not null default '',
  bio text not null default '',
  avatar_upload_id uuid,
  creator_type text not null default 'influencer',
  place_id bigint references places(id),
  country_code char(2) references countries(code),
  geog geography(point,4326),            -- city centroid only, never a home address
  travel_radius_km int not null default 40 check (travel_radius_km between 0 and 20000),
  onsite_ok boolean not null default true,
  remote_ok boolean not null default true,
  currency char(3) not null default 'GBP',
  starting_minor int check (starting_minor >= 0),
  languages text[] not null default '{en}',
  audience jsonb not null default '{}',  -- {countries:{GB:0.8}, cities:{}, source, as_of}
  availability text not null default 'available' check (availability in ('available','limited','unavailable')),
  previous_sponsorships int not null default 0,
  name_public boolean not null default true,
  links_public boolean not null default true,
  instant_book boolean not null default false,
  featured_until timestamptz,
  status text not null default 'draft' check (status in ('draft','pending','approved','rejected','suspended')),
  claim text not null default 'claimed' check (claim in ('claimed','unclaimed')),
  verification text not null default 'unverified' check (verification in ('unverified','pending','verified','rejected')),
  celebrity_verified boolean not null default false,
  rating_avg numeric(3,2), rating_count int not null default 0,
  completed_bookings int not null default 0, cancelled_bookings int not null default 0,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index creators_geog_ix on creators using gist (geog) where status = 'approved';
create index creators_country_ix on creators (country_code, status);
create index creators_place_ix on creators (place_id, status);
create index creators_org_ix on creators (org_id);
-- Commercially sensitive fields live apart from anything public.
create table creator_private (
  creator_id uuid primary key references creators(id) on delete cascade,
  min_acceptable_minor int not null default 0 check (min_acceptable_minor >= 0),
  contact_email citext, contact_phone text, notes text,
  lawful_basis text, consent_at timestamptz, data_source text
);
create table creator_niches (
  creator_id uuid not null references creators(id) on delete cascade,
  niche text not null,
  is_primary boolean not null default false,
  confidence numeric(3,2) not null default 1,
  source text not null check (source in ('creator','rules','ai','import','admin')),
  updated_at timestamptz not null default now(),
  primary key (creator_id, niche)
);
create index creator_niches_ix on creator_niches (niche, creator_id);
create table channels (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references creators(id) on delete cascade,
  platform text not null check (platform in ('youtube','instagram','tiktok','facebook','twitch','linkedin','x','snapchat','pinterest','spotify','podcast','newsletter','website')),
  handle text not null,
  url text,
  followers bigint check (followers >= 0),
  avg_views bigint, median_views bigint, monthly_views bigint,
  engagement_rate numeric(5,4),
  metric_source text not null default 'self_reported' check (metric_source in ('verified_api','public','self_reported','estimated','missing')),
  metrics_at timestamptz not null default now(),
  oauth_enc text,                       -- encrypted token bundle; never selected by public queries
  unique (platform, handle)
);
create index channels_creator_ix on channels (creator_id);
create table content_items (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references channels(id) on delete cascade,
  title text not null, description text not null default '', url text, views bigint,
  published_at timestamptz, source text not null default 'self_reported'
);
create index content_items_ix on content_items (channel_id);
create table packages (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references creators(id) on delete cascade,
  kind text not null,
  platform text,
  title text not null, description text not null default '',
  price_type text not null default 'fixed' check (price_type in ('fixed','from','range','quote')),
  price_minor int check (price_minor >= 0), price_max_minor int,
  currency char(3) not null default 'GBP',
  delivery_days int not null default 14, revisions int not null default 1,
  usage_rights text not null default 'Organic use on the brand''s own channels for 30 days',
  extras jsonb not null default '{}',   -- {travel_minor, revision_minor, rush_minor, licence_minor, exclusivity_minor}
  active boolean not null default true, sort int not null default 0
);
create index packages_ix on packages (creator_id);
create table unavailable_dates (creator_id uuid not null references creators(id) on delete cascade, starts date not null, ends date not null, check (ends >= starts), primary key (creator_id, starts));

create table campaigns (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique,
  org_id uuid not null references orgs(id) on delete cascade,
  business_id uuid references businesses(id) on delete set null,
  title text not null, summary text not null default '',
  product text not null default '', objective text not null default 'awareness',
  industry text, niches text[] not null default '{}',
  mode text not null default 'onsite' check (mode in ('onsite','remote','hybrid')),
  visibility text not null default 'public' check (visibility in ('public','private','invite')),
  pricing text not null default 'fixed' check (pricing in ('fixed','quote','affiliate')),
  recurring boolean not null default false,
  platforms text[] not null default '{}', formats text[] not null default '{}',
  deliverables text not null default '', usage_rights text not null default '', exclusivity text not null default '',
  target_countries text[] not null default '{}', target_audience text not null default '',
  currency char(3) not null default 'GBP',
  total_budget_minor int not null check (total_budget_minor > 0),      -- confidential to the brand
  pay_min_minor int not null check (pay_min_minor >= 0), pay_max_minor int not null,
  creators_wanted int not null default 1 check (creators_wanted between 1 and 500),
  deadline date, place_id bigint references places(id), country_code char(2) references countries(code),
  geog geography(point,4326),
  status text not null default 'draft' check (status in ('draft','pending','live','paused','closed','rejected')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(), published_at timestamptz,
  check (pay_max_minor >= pay_min_minor)
);
create index campaigns_geog_ix on campaigns using gist (geog) where status = 'live';
create index campaigns_org_ix on campaigns (org_id);
create table campaign_creators (       -- applications and invitations
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns(id) on delete cascade,
  creator_id uuid not null references creators(id) on delete cascade,
  origin text not null check (origin in ('application','invite')),
  status text not null default 'pending' check (status in ('pending','shortlisted','accepted','declined','withdrawn')),
  message text not null default '', proposed_minor int, created_at timestamptz not null default now(),
  unique (campaign_id, creator_id)
);
create index campaign_creators_creator_ix on campaign_creators (creator_id);
create table campaign_templates (id uuid primary key default gen_random_uuid(), org_id uuid references orgs(id) on delete cascade, name text not null, data jsonb not null, created_at timestamptz not null default now());

create table shortlists (id uuid primary key default gen_random_uuid(), org_id uuid not null references orgs(id) on delete cascade, name text not null default 'Saved creators', share_token text unique, created_at timestamptz not null default now());
create index shortlists_org_ix on shortlists (org_id);
create table shortlist_items (shortlist_id uuid not null references shortlists(id) on delete cascade, creator_id uuid not null references creators(id) on delete cascade, added_at timestamptz not null default now(), primary key (shortlist_id, creator_id));
create table saved_campaigns (creator_id uuid not null references creators(id) on delete cascade, campaign_id uuid not null references campaigns(id) on delete cascade, primary key (creator_id, campaign_id));
create table saved_searches (id uuid primary key default gen_random_uuid(), org_id uuid not null references orgs(id) on delete cascade, name text not null, query jsonb not null, created_at timestamptz not null default now());
create table uploads (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id) on delete cascade,
  user_id uuid references users(id) on delete set null,
  mime text not null, bytes int not null, sha256 text not null, storage_key text not null,
  filename text not null, is_public boolean not null default false, created_at timestamptz not null default now()
);
