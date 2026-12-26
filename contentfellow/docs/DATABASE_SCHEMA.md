# Database schema

Made by `npm run docs` from the live database. The source is `db/migrations`. Applied migrations are never edited: add a new numbered file.

**How to read it**

- Money is stored as whole pence or cents in columns ending `_minor`, with a currency beside it. Rates ending `_bps` are hundredths of a percent (1500 = 15%).
- "Row rules" means PostgreSQL row-level security decides which rows a login can see. Tables without it are public reference data, or are closed to the website login altogether.
- `cf_owner` changes the structure, `cf_app` serves people and always obeys row rules, `cf_system` runs background and staff work after the app has checked permission.
- Places use PostGIS points (WGS 84), so distances are true ground distances.

## admin1

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **country_code** | character(2) | yes | countries |
| **code** | text | yes |  |
| name | text | yes |  |
| slug | text | yes |  |

## ai_cache

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **key** | text | yes |  |
| value | jsonb | yes |  |
| model | text | yes |  |
| created_at | timestamp with time zone | yes |  |
| expires_at | timestamp with time zone | yes |  |

## api_usage

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **day** | date | yes |  |
| **provider** | text | yes |  |
| **sku** | text | yes |  |
| calls | integer | yes |  |
| units | bigint | yes |  |
| cost_micros_usd | bigint | yes |  |
| errors | integer | yes |  |

## audit_log

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | bigint | yes |  |
| at | timestamp with time zone | yes |  |
| actor_kind | text | yes |  |
| actor_id | text |  |  |
| action | text | yes |  |
| target | text |  |  |
| detail | jsonb | yes |  |
| ip_hash | text |  |  |

## auth_tokens

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **token_hash** | text | yes |  |
| user_id | uuid | yes | users |
| purpose | text | yes |  |
| expires_at | timestamp with time zone | yes |  |
| used_at | timestamp with time zone |  |  |

## booking_events

Row rules: on. `be_sel` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | bigint | yes |  |
| booking_id | uuid | yes | bookings |
| actor | text | yes |  |
| user_id | uuid |  |  |
| from_state | text |  |  |
| to_state | text | yes |  |
| note | text | yes |  |
| created_at | timestamp with time zone | yes |  |

## bookings

Row rules: on. `b_sel` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| public_id | text | yes |  |
| deal_id | uuid | yes | deals |
| offer_id | uuid | yes | offers |
| brand_org_id | uuid | yes | orgs |
| creator_id | uuid | yes | creators |
| campaign_id | uuid |  | campaigns |
| fee_id | uuid | yes | fee_snapshots |
| state | text | yes |  |
| state_before_dispute | text |  |  |
| contract | jsonb | yes |  |
| contract_hash | text | yes |  |
| brand_signed_at | timestamp with time zone |  |  |
| creator_signed_at | timestamp with time zone |  |  |
| revisions_used | integer | yes |  |
| due_date | date |  |  |
| published_url | text |  |  |
| report | jsonb |  |  |
| is_demo | boolean | yes |  |
| created_at | timestamp with time zone | yes |  |
| updated_at | timestamp with time zone | yes |  |
| completed_at | timestamp with time zone |  |  |

## businesses

Row rules: on. `biz_all` (all)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| org_id | uuid | yes | orgs |
| provider | text | yes |  |
| provider_ref | text |  |  |
| name | text | yes |  |
| category | text |  |  |
| address | text |  |  |
| website | text |  |  |
| description | text |  |  |
| country_code | character(2) |  | countries |
| city | text |  |  |
| geog | geography(Point,4326) |  |  |
| geog_expires_at | timestamp with time zone |  |  |
| ownership | text | yes |  |
| ownership_token | text | yes |  |
| profile | jsonb | yes |  |
| profile_source | text |  |  |
| profile_confidence | numeric(3,2) |  |  |
| profile_updated_at | timestamp with time zone |  |  |
| created_at | timestamp with time zone | yes |  |

## campaign_creators

Row rules: on. `cc_ins` (insert), `cc_sel` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| campaign_id | uuid | yes | campaigns |
| creator_id | uuid | yes | creators |
| origin | text | yes |  |
| status | text | yes |  |
| message | text | yes |  |
| proposed_minor | integer |  |  |
| created_at | timestamp with time zone | yes |  |

## campaign_templates

Row rules: on. `ct_del` (delete), `ct_mod` (insert), `ct_sel` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| org_id | uuid |  | orgs |
| name | text | yes |  |
| data | jsonb | yes |  |
| created_at | timestamp with time zone | yes |  |

## campaigns

Row rules: on. `ca_ins` (insert), `ca_sel` (select), `ca_upd` (update)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| public_id | text | yes |  |
| org_id | uuid | yes | orgs |
| business_id | uuid |  | businesses |
| title | text | yes |  |
| summary | text | yes |  |
| product | text | yes |  |
| objective | text | yes |  |
| industry | text |  |  |
| niches | text[] | yes |  |
| mode | text | yes |  |
| visibility | text | yes |  |
| pricing | text | yes |  |
| recurring | boolean | yes |  |
| platforms | text[] | yes |  |
| formats | text[] | yes |  |
| deliverables | text | yes |  |
| usage_rights | text | yes |  |
| exclusivity | text | yes |  |
| target_countries | text[] | yes |  |
| target_audience | text | yes |  |
| currency | character(3) | yes |  |
| total_budget_minor | integer | yes |  |
| pay_min_minor | integer | yes |  |
| pay_max_minor | integer | yes |  |
| creators_wanted | integer | yes |  |
| deadline | date |  |  |
| place_id | bigint |  | places |
| country_code | character(2) |  | countries |
| geog | geography(Point,4326) |  |  |
| status | text | yes |  |
| is_demo | boolean | yes |  |
| created_at | timestamp with time zone | yes |  |
| published_at | timestamp with time zone |  |  |

## categories

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **kind** | text | yes |  |
| **slug** | text | yes |  |
| label | text | yes |  |
| parent | text |  |  |
| keywords | text[] | yes |  |
| related | text[] | yes |  |
| min_followers | bigint |  |  |
| max_followers | bigint |  |  |
| sort | integer | yes |  |
| active | boolean | yes |  |

## channels

Row rules: on. `channels_del` (delete), `channels_honest_ins` (insert), `channels_ins` (insert), `channels_sel` (select), `channels_honest_upd` (update), `channels_upd` (update)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| creator_id | uuid | yes | creators |
| platform | text | yes |  |
| handle | text | yes |  |
| url | text |  |  |
| followers | bigint |  |  |
| avg_views | bigint |  |  |
| median_views | bigint |  |  |
| monthly_views | bigint |  |  |
| engagement_rate | numeric(5,4) |  |  |
| metric_source | text | yes |  |
| metrics_at | timestamp with time zone | yes |  |
| oauth_enc | text |  |  |

## content_items

Row rules: on. `ci_del` (delete), `ci_ins` (insert), `ci_sel` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| channel_id | uuid | yes | channels |
| title | text | yes |  |
| description | text | yes |  |
| url | text |  |  |
| views | bigint |  |  |
| published_at | timestamp with time zone |  |  |
| source | text | yes |  |

## content_pages

Row rules: on. `pages_pub` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **slug** | text | yes |  |
| section | text | yes |  |
| title | text | yes |  |
| description | text | yes |  |
| answer | text | yes |  |
| body_md | text | yes |  |
| published | boolean | yes |  |
| updated_at | timestamp with time zone | yes |  |

## conversation_reads

Row rules: on. `cr_all` (all)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **conversation_id** | uuid | yes | conversations |
| **user_id** | uuid | yes | users |
| read_at | timestamp with time zone | yes |  |

## conversations

Row rules: on. `co_sel` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| brand_org_id | uuid | yes | orgs |
| creator_id | uuid | yes | creators |
| campaign_id | uuid |  | campaigns |
| blocked_by | uuid |  | orgs |
| last_message_at | timestamp with time zone |  |  |
| created_at | timestamp with time zone | yes |  |

## countries

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **code** | character(2) | yes |  |
| geoname_id | bigint |  |  |
| name | text | yes |  |
| continent | character(2) |  |  |
| currency | character(3) |  |  |
| languages | text |  |  |
| population | bigint |  |  |
| slug | text | yes |  |

## creator_niches

Row rules: on. `creator_niches_del` (delete), `creator_niches_ins` (insert), `creator_niches_sel` (select), `creator_niches_upd` (update)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **creator_id** | uuid | yes | creators |
| **niche** | text | yes |  |
| is_primary | boolean | yes |  |
| confidence | numeric(3,2) | yes |  |
| source | text | yes |  |
| updated_at | timestamp with time zone | yes |  |

## creator_private

Row rules: on. `cp_all` (all)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **creator_id** | uuid | yes | creators |
| min_acceptable_minor | integer | yes |  |
| contact_email | citext |  |  |
| contact_phone | text |  |  |
| notes | text |  |  |
| lawful_basis | text |  |  |
| consent_at | timestamp with time zone |  |  |
| data_source | text |  |  |

## creators

Row rules: on. `cr_sel` (select), `cr_upd` (update)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| org_id | uuid |  | orgs |
| slug | text | yes |  |
| display_name | text | yes |  |
| headline | text | yes |  |
| bio | text | yes |  |
| avatar_upload_id | uuid |  |  |
| creator_type | text | yes |  |
| place_id | bigint |  | places |
| country_code | character(2) |  | countries |
| geog | geography(Point,4326) |  |  |
| travel_radius_km | integer | yes |  |
| onsite_ok | boolean | yes |  |
| remote_ok | boolean | yes |  |
| currency | character(3) | yes |  |
| starting_minor | integer |  |  |
| languages | text[] | yes |  |
| audience | jsonb | yes |  |
| availability | text | yes |  |
| previous_sponsorships | integer | yes |  |
| name_public | boolean | yes |  |
| links_public | boolean | yes |  |
| instant_book | boolean | yes |  |
| featured_until | timestamp with time zone |  |  |
| status | text | yes |  |
| claim | text | yes |  |
| verification | text | yes |  |
| celebrity_verified | boolean | yes |  |
| rating_avg | numeric(3,2) |  |  |
| rating_count | integer | yes |  |
| completed_bookings | integer | yes |  |
| cancelled_bookings | integer | yes |  |
| is_demo | boolean | yes |  |
| created_at | timestamp with time zone | yes |  |
| updated_at | timestamp with time zone | yes |  |

## deals

Row rules: on. `d_sel` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| public_id | text | yes |  |
| brand_org_id | uuid | yes | orgs |
| creator_id | uuid | yes | creators |
| campaign_id | uuid |  | campaigns |
| origin | text | yes |  |
| status | text | yes |  |
| created_at | timestamp with time zone | yes |  |
| updated_at | timestamp with time zone | yes |  |

## disputes

Row rules: on. `di_sel` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| booking_id | uuid | yes | bookings |
| opened_by | uuid |  | orgs |
| kind | text | yes |  |
| reason | text | yes |  |
| status | text | yes |  |
| proposed_refund_minor | integer |  |  |
| proposed_by | uuid |  | users |
| decided_by | uuid |  | users |
| resolution | text |  |  |
| created_at | timestamp with time zone | yes |  |
| resolved_at | timestamp with time zone |  |  |

## email_outbox

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| to_email | citext | yes |  |
| template | text | yes |  |
| subject | text | yes |  |
| body | text | yes |  |
| provider | text |  |  |
| sent_at | timestamp with time zone |  |  |
| created_at | timestamp with time zone | yes |  |

## enquiries

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| public_id | text | yes |  |
| kind | text | yes |  |
| name | text | yes |  |
| email | citext | yes |  |
| company | text | yes |  |
| message | text | yes |  |
| status | text | yes |  |
| user_id | uuid |  | users |
| created_at | timestamp with time zone | yes |  |

## feature_flags

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **key** | text | yes |  |
| enabled | boolean | yes |  |
| description | text | yes |  |

## fee_snapshots

Row rules: on. `fs_sel` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| currency | character(3) | yes |  |
| subtotal_minor | integer | yes |  |
| brand_fee_bps | integer | yes |  |
| brand_fee_minor | integer | yes |  |
| creator_fee_bps | integer | yes |  |
| creator_fee_minor | integer | yes |  |
| discount_minor | integer | yes |  |
| brand_total_minor | integer | yes |  |
| creator_net_minor | integer | yes |  |
| platform_fee_minor | integer | yes |  |
| rule | jsonb | yes |  |
| created_at | timestamp with time zone | yes |  |

## fx_rates

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **currency** | character(3) | yes |  |
| per_gbp | numeric(14,6) | yes |  |
| source | text | yes |  |
| updated_at | timestamp with time zone | yes |  |

## geo_imports

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | bigint | yes |  |
| source | text | yes |  |
| version | text |  |  |
| rows | integer | yes |  |
| imported_at | timestamp with time zone | yes |  |

## import_rows

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **import_id** | uuid | yes | imports |
| **line** | integer | yes |  |
| data | jsonb | yes |  |
| issues | text[] | yes |  |
| action | text | yes |  |
| creator_id | uuid |  |  |

## imports

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| filename | text | yes |  |
| mapping | jsonb | yes |  |
| source | text | yes |  |
| lawful_basis | text | yes |  |
| status | text | yes |  |
| totals | jsonb | yes |  |
| created_by | uuid |  | users |
| created_at | timestamp with time zone | yes |  |

## invoices

Row rules: on. `in_sel` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| number | text | yes |  |
| booking_id | uuid | yes | bookings |
| to_org_id | uuid | yes | orgs |
| kind | text | yes |  |
| lines | jsonb | yes |  |
| total_minor | integer | yes |  |
| currency | character(3) | yes |  |
| tax_note | text | yes |  |
| created_at | timestamp with time zone | yes |  |

## jobs

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| kind | text | yes |  |
| payload | jsonb | yes |  |
| dedupe_key | text |  |  |
| status | text | yes |  |
| attempts | integer | yes |  |
| max_attempts | integer | yes |  |
| run_at | timestamp with time zone | yes |  |
| locked_at | timestamp with time zone |  |  |
| last_error | text |  |  |
| created_at | timestamp with time zone | yes |  |
| finished_at | timestamp with time zone |  |  |

## messages

Row rules: on. `me_ins` (insert), `me_sel` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| conversation_id | uuid | yes | conversations |
| sender_org_id | uuid |  | orgs |
| sender_id | uuid |  | users |
| kind | text | yes |  |
| body | text | yes |  |
| offer_id | uuid |  | offers |
| upload_id | uuid |  | uploads |
| created_at | timestamp with time zone | yes |  |

## mgmt_changes

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| token_id | uuid |  | mgmt_tokens |
| action | text | yes |  |
| payload | jsonb | yes |  |
| status | text | yes |  |
| decided_by | uuid |  | users |
| created_at | timestamp with time zone | yes |  |
| decided_at | timestamp with time zone |  |  |

## mgmt_tokens

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| name | text | yes |  |
| token_hash | text | yes |  |
| scopes | text[] | yes |  |
| created_by | uuid |  | users |
| created_at | timestamp with time zone | yes |  |
| expires_at | timestamp with time zone | yes |  |
| last_used_at | timestamp with time zone |  |  |
| revoked_at | timestamp with time zone |  |  |

## notification_prefs

Row rules: on. `np_all` (all)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **user_id** | uuid | yes | users |
| **category** | text | yes |  |
| in_app | boolean | yes |  |
| email | boolean | yes |  |

## notifications

Row rules: on. `no_sel` (select), `no_upd` (update)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| user_id | uuid |  | users |
| audience | text | yes |  |
| category | text | yes |  |
| priority | text | yes |  |
| title | text | yes |  |
| body | text | yes |  |
| link | text |  |  |
| dedupe_key | text |  |  |
| read_at | timestamp with time zone |  |  |
| created_at | timestamp with time zone | yes |  |

## offers

Row rules: on. `o_sel` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| deal_id | uuid | yes | deals |
| version | integer | yes |  |
| made_by | text | yes |  |
| user_id | uuid |  | users |
| currency | character(3) | yes |  |
| price_minor | integer | yes |  |
| travel_minor | integer | yes |  |
| licence_minor | integer | yes |  |
| exclusivity_minor | integer | yes |  |
| deliverables | text | yes |  |
| due_date | date |  |  |
| usage_rights | text | yes |  |
| exclusivity | text | yes |  |
| revisions | integer | yes |  |
| message | text | yes |  |
| terms_hash | text | yes |  |
| status | text | yes |  |
| expires_at | timestamp with time zone | yes |  |
| created_at | timestamp with time zone | yes |  |
| decided_at | timestamp with time zone |  |  |

## org_invites

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| org_id | uuid | yes | orgs |
| email | citext | yes |  |
| role | text | yes |  |
| token_hash | text | yes |  |
| expires_at | timestamp with time zone | yes |  |
| accepted_at | timestamp with time zone |  |  |
| created_at | timestamp with time zone | yes |  |

## org_members

Row rules: on. `om_sel` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **org_id** | uuid | yes | orgs |
| **user_id** | uuid | yes | users |
| role | text | yes |  |
| created_at | timestamp with time zone | yes |  |

## orgs

Row rules: on. `orgs_sel` (select), `orgs_upd` (update)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| public_id | text | yes |  |
| kind | text | yes |  |
| name | text | yes |  |
| country_code | character(2) |  | countries |
| place_id | bigint |  | places |
| plan_id | text |  | plans |
| status | text | yes |  |
| verification | text | yes |  |
| payout_ref | text |  |  |
| payout_ready | boolean | yes |  |
| payout_changed_at | timestamp with time zone |  |  |
| is_demo | boolean | yes |  |
| created_at | timestamp with time zone | yes |  |

## packages

Row rules: on. `packages_del` (delete), `packages_ins` (insert), `packages_sel` (select), `packages_upd` (update)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| creator_id | uuid | yes | creators |
| kind | text | yes |  |
| platform | text |  |  |
| title | text | yes |  |
| description | text | yes |  |
| price_type | text | yes |  |
| price_minor | integer |  |  |
| price_max_minor | integer |  |  |
| currency | character(3) | yes |  |
| delivery_days | integer | yes |  |
| revisions | integer | yes |  |
| usage_rights | text | yes |  |
| extras | jsonb | yes |  |
| active | boolean | yes |  |
| sort | integer | yes |  |

## page_events

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **day** | date | yes |  |
| **name** | text | yes |  |
| **path** | text | yes |  |
| hits | integer | yes |  |

## payments

Row rules: on. `pa_sel` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| booking_id | uuid |  | bookings |
| org_id | uuid |  | orgs |
| provider | text | yes |  |
| provider_ref | text |  |  |
| kind | text | yes |  |
| status | text | yes |  |
| amount_minor | integer | yes |  |
| currency | character(3) | yes |  |
| idempotency_key | text | yes |  |
| created_at | timestamp with time zone | yes |  |
| settled_at | timestamp with time zone |  |  |

## place_names

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **place_id** | bigint | yes | places |
| name | text | yes |  |
| **norm** | text | yes |  |

## places

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | bigint | yes |  |
| name | text | yes |  |
| ascii_name | text | yes |  |
| country_code | character(2) | yes | countries |
| admin1_code | text |  |  |
| admin2_name | text |  |  |
| feature_code | text |  |  |
| population | bigint | yes |  |
| timezone | text |  |  |
| slug | text | yes |  |
| geog | geography(Point,4326) | yes |  |

## plans

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | text | yes |  |
| audience | text | yes |  |
| name | text | yes |  |
| monthly_minor | integer | yes |  |
| currency | character(3) | yes |  |
| booking_fee_bps | integer |  |  |
| description | text | yes |  |
| active | boolean | yes |  |
| sort | integer | yes |  |

## postcodes

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| country_code | character(2) | yes |  |
| code | text | yes |  |
| norm | text | yes |  |
| place_name | text |  |  |
| geog | geography(Point,4326) | yes |  |

## privacy_requests

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| user_id | uuid |  | users |
| kind | text | yes |  |
| status | text | yes |  |
| note | text | yes |  |
| created_at | timestamp with time zone | yes |  |
| done_at | timestamp with time zone |  |  |

## rate_limits

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **bucket** | text | yes |  |
| **window_start** | timestamp with time zone | yes |  |
| hits | integer | yes |  |

## reports

Row rules: on. `rp_ins` (insert)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| reporter_org_id | uuid |  | orgs |
| subject_kind | text | yes |  |
| subject_id | uuid | yes |  |
| reason | text | yes |  |
| status | text | yes |  |
| created_at | timestamp with time zone | yes |  |

## reviews

Row rules: on. `re_sel` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| booking_id | uuid | yes | bookings |
| by_side | text | yes |  |
| rating | integer | yes |  |
| body | text | yes |  |
| status | text | yes |  |
| created_at | timestamp with time zone | yes |  |

## saved_campaigns

Row rules: on. `sc_all` (all)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **creator_id** | uuid | yes | creators |
| **campaign_id** | uuid | yes | campaigns |

## saved_searches

Row rules: on. `saved_searches_all` (all)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| org_id | uuid | yes | orgs |
| name | text | yes |  |
| query | jsonb | yes |  |
| created_at | timestamp with time zone | yes |  |

## schema_migrations

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **name** | text | yes |  |
| checksum | text | yes |  |
| applied_at | timestamp with time zone | yes |  |

## security_events

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | bigint | yes |  |
| at | timestamp with time zone | yes |  |
| kind | text | yes |  |
| user_id | uuid |  |  |
| ip_hash | text |  |  |
| detail | jsonb | yes |  |

## sessions

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| token_hash | text | yes |  |
| user_id | uuid | yes | users |
| active_org_id | uuid |  | orgs |
| user_agent | text |  |  |
| ip_hash | text |  |  |
| mfa_at | timestamp with time zone |  |  |
| stepup_at | timestamp with time zone |  |  |
| created_at | timestamp with time zone | yes |  |
| last_seen_at | timestamp with time zone | yes |  |
| expires_at | timestamp with time zone | yes |  |
| revoked_at | timestamp with time zone |  |  |

## settings

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **key** | text | yes |  |
| value | jsonb | yes |  |
| updated_at | timestamp with time zone | yes |  |
| updated_by | uuid |  |  |

## sheet_sandbox

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **sheet** | text | yes |  |
| **record_id** | text | yes |  |
| row | jsonb | yes |  |
| updated_at | timestamp with time zone | yes |  |

## shortlist_items

Row rules: on. `si_all` (all)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **shortlist_id** | uuid | yes | shortlists |
| **creator_id** | uuid | yes | creators |
| added_at | timestamp with time zone | yes |  |

## shortlists

Row rules: on. `shortlists_all` (all)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| org_id | uuid | yes | orgs |
| name | text | yes |  |
| share_token | text |  |  |
| created_at | timestamp with time zone | yes |  |

## submissions

Row rules: on. `su_sel` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| booking_id | uuid | yes | bookings |
| url | text |  |  |
| upload_id | uuid |  | uploads |
| note | text | yes |  |
| feedback | text |  |  |
| created_at | timestamp with time zone | yes |  |

## unavailable_dates

Row rules: on. `unavailable_dates_del` (delete), `unavailable_dates_ins` (insert), `unavailable_dates_sel` (select), `unavailable_dates_upd` (update)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **creator_id** | uuid | yes | creators |
| **starts** | date | yes |  |
| ends | date | yes |  |

## uploads

Row rules: on. `up_ins` (insert), `up_sel` (select)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| org_id | uuid | yes | orgs |
| user_id | uuid |  | users |
| mime | text | yes |  |
| bytes | integer | yes |  |
| sha256 | text | yes |  |
| storage_key | text | yes |  |
| filename | text | yes |  |
| is_public | boolean | yes |  |
| created_at | timestamp with time zone | yes |  |

## users

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **id** | uuid | yes |  |
| public_id | text | yes |  |
| email | citext | yes |  |
| name | text | yes |  |
| password_hash | text | yes |  |
| email_verified_at | timestamp with time zone |  |  |
| adult_confirmed_at | timestamp with time zone |  |  |
| staff_role | text |  |  |
| mfa_secret_enc | text |  |  |
| mfa_enabled_at | timestamp with time zone |  |  |
| mfa_last_step | bigint |  |  |
| recovery_hashes | text[] | yes |  |
| status | text | yes |  |
| failed_logins | integer | yes |  |
| locked_until | timestamp with time zone |  |  |
| terms_version | text |  |  |
| marketing_opt_in | boolean | yes |  |
| created_at | timestamp with time zone | yes |  |
| last_login_at | timestamp with time zone |  |  |

## webhook_events

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| **provider** | text | yes |  |
| **event_id** | text | yes |  |
| type | text | yes |  |
| received_at | timestamp with time zone | yes |  |
| processed_at | timestamp with time zone |  |  |

## campaign_listings (view)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| id | uuid |  |  |
| public_id | text |  |  |
| title | text |  |  |
| summary | text |  |  |
| product | text |  |  |
| objective | text |  |  |
| industry | text |  |  |
| niches | text[] |  |  |
| mode | text |  |  |
| visibility | text |  |  |
| pricing | text |  |  |
| recurring | boolean |  |  |
| platforms | text[] |  |  |
| formats | text[] |  |  |
| deliverables | text |  |  |
| usage_rights | text |  |  |
| exclusivity | text |  |  |
| target_countries | text[] |  |  |
| target_audience | text |  |  |
| currency | character(3) |  |  |
| pay_min_minor | integer |  |  |
| pay_max_minor | integer |  |  |
| creators_wanted | integer |  |  |
| deadline | date |  |  |
| place_id | bigint |  |  |
| country_code | character(2) |  |  |
| geog | geography(Point,4326) |  |  |
| is_demo | boolean |  |  |
| published_at | timestamp with time zone |  |  |
| brand_name | text |  |  |
| brand_verification | text |  |  |
| city | text |  |  |
| mine | boolean |  |  |

## public_reviews (view)

| Column | Type | Required | Points to |
| --- | --- | --- | --- |
| id | uuid |  |  |
| creator_id | uuid |  |  |
| rating | integer |  |  |
| body | text |  |  |
| created_at | timestamp with time zone |  |  |
