-- Roles and row-level security.
--   cf_app    : every user-facing query. No BYPASSRLS. Policies below decide what it sees.
--   cf_system : auth, webhooks, worker and staff paths, after the application has authorised the caller.
do $$ begin
  if not exists (select from pg_roles where rolname = 'cf_app') then create role cf_app login; end if;
  if not exists (select from pg_roles where rolname = 'cf_system') then create role cf_system login bypassrls; end if;
end $$;
grant usage on schema public, app to cf_app, cf_system;
grant execute on all functions in schema app to cf_app, cf_system;
grant select, insert, update, delete on all tables in schema public to cf_system;
grant usage on all sequences in schema public to cf_system;
revoke update, delete, truncate on fee_snapshots, audit_log, booking_events from cf_system;

create function app.is_member(o uuid) returns boolean language sql stable security definer set search_path = public as
$$ select o is not null and o = app.org() and exists (select 1 from org_members where org_id = o and user_id = app.uid()) $$;
create function app.owns_creator(c uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from creators where id = c and app.is_member(org_id)) $$;
create function app.creator_public(c uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from creators where id = c and status = 'approved') $$;
create function app.in_deal(d uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from deals where id = d and (app.is_member(brand_org_id) or app.owns_creator(creator_id))) $$;
create function app.in_booking(b uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from bookings where id = b and (app.is_member(brand_org_id) or app.owns_creator(creator_id))) $$;
create function app.in_conversation(c uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from conversations where id = c and (app.is_member(brand_org_id) or app.owns_creator(creator_id))) $$;
create function app.brand_owns_campaign(c uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from campaigns where id = c and app.is_member(org_id)) $$;
create function app.invited_to(c uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from campaign_creators cc where cc.campaign_id = c and app.owns_creator(cc.creator_id)) $$;
create function app.shares_deal(o uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from deals d join creators c on c.id = d.creator_id where (d.brand_org_id = o and app.is_member(c.org_id)) or (c.org_id = o and app.is_member(d.brand_org_id))) $$;
grant execute on all functions in schema app to cf_app, cf_system;

-- Public reference data.
grant select on countries, admin1, places, place_names, postcodes, categories, plans, fx_rates, feature_flags, content_pages to cf_app;
alter table content_pages enable row level security;
create policy pages_pub on content_pages for select to cf_app using (published);

-- Column grants keep confidential columns out of reach even for a buggy query.
grant select (id, public_id, kind, name, country_code, place_id, plan_id, status, verification, payout_ready, is_demo, created_at) on orgs to cf_app;
grant update (name, country_code, place_id) on orgs to cf_app;
grant select on org_members to cf_app;
grant select, insert, update, delete on businesses, campaign_templates, shortlists, shortlist_items, saved_campaigns, saved_searches, packages, creator_niches, content_items, unavailable_dates, notification_prefs to cf_app;
grant select, insert, update on creator_private to cf_app;
grant select on creators, campaigns, campaign_creators, deals, offers, bookings, booking_events, submissions, fee_snapshots, payments, invoices, disputes, reviews, conversations, messages, conversation_reads, notifications, uploads to cf_app;
grant update (display_name, headline, bio, avatar_upload_id, creator_type, place_id, country_code, geog, travel_radius_km, onsite_ok, remote_ok, currency, starting_minor, languages, audience, availability, name_public, links_public, instant_book, updated_at) on creators to cf_app;
grant select (id, creator_id, platform, handle, url, followers, avg_views, median_views, monthly_views, engagement_rate, metric_source, metrics_at), insert (creator_id, platform, handle, url, followers, avg_views, median_views, monthly_views, engagement_rate, metric_source, metrics_at), update (handle, url, followers, avg_views, median_views, monthly_views, engagement_rate, metric_source, metrics_at), delete on channels to cf_app;
grant insert, update on campaigns to cf_app;
grant insert on campaign_creators to cf_app;
grant insert on messages, uploads, reports to cf_app;
grant insert, update on conversation_reads to cf_app;
grant update (read_at) on notifications to cf_app;

alter table orgs enable row level security;
create policy orgs_sel on orgs for select to cf_app using (app.is_member(id) or app.shares_deal(id));
create policy orgs_upd on orgs for update to cf_app using (app.is_member(id)) with check (app.is_member(id));
alter table org_members enable row level security;
create policy om_sel on org_members for select to cf_app using (user_id = app.uid() or app.is_member(org_id));

alter table businesses enable row level security;
create policy biz_all on businesses for all to cf_app using (app.is_member(org_id)) with check (app.is_member(org_id));

alter table creators enable row level security;
create policy cr_sel on creators for select to cf_app using (status = 'approved' or app.is_member(org_id));
create policy cr_upd on creators for update to cf_app using (app.is_member(org_id)) with check (app.is_member(org_id));
alter table creator_private enable row level security;
create policy cp_all on creator_private for all to cf_app using (app.owns_creator(creator_id)) with check (app.owns_creator(creator_id));
do $$ declare t text; begin
  foreach t in array array['creator_niches','packages','unavailable_dates','channels'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy %I on %I for select to cf_app using (app.creator_public(creator_id) or app.owns_creator(creator_id))', t||'_sel', t);
    execute format('create policy %I on %I for insert to cf_app with check (app.owns_creator(creator_id))', t||'_ins', t);
    execute format('create policy %I on %I for update to cf_app using (app.owns_creator(creator_id)) with check (app.owns_creator(creator_id))', t||'_upd', t);
    execute format('create policy %I on %I for delete to cf_app using (app.owns_creator(creator_id))', t||'_del', t);
  end loop;
end $$;
-- A creator may only record self-reported numbers; verified figures come from cf_system.
create policy channels_honest_ins on channels as restrictive for insert to cf_app with check (metric_source in ('self_reported','missing'));
create policy channels_honest_upd on channels as restrictive for update to cf_app using (true) with check (metric_source in ('self_reported','missing'));
alter table content_items enable row level security;
create policy ci_sel on content_items for select to cf_app using (exists (select 1 from channels ch where ch.id = channel_id));
create policy ci_ins on content_items for insert to cf_app with check (exists (select 1 from channels ch where ch.id = channel_id and app.owns_creator(ch.creator_id)));
create policy ci_del on content_items for delete to cf_app using (exists (select 1 from channels ch where ch.id = channel_id and app.owns_creator(ch.creator_id)));

alter table campaigns enable row level security;
-- Creators never read campaigns directly (total_budget is confidential): they go through campaign_listings.
create policy ca_sel on campaigns for select to cf_app using (app.is_member(org_id));
create policy ca_ins on campaigns for insert to cf_app with check (app.is_member(org_id) and status in ('draft','pending'));
create policy ca_upd on campaigns for update to cf_app using (app.is_member(org_id)) with check (app.is_member(org_id) and status in ('draft','pending','paused','closed'));
create view campaign_listings with (security_barrier) as
  select c.id, c.public_id, c.title, c.summary, c.product, c.objective, c.industry, c.niches, c.mode, c.visibility, c.pricing, c.recurring,
    c.platforms, c.formats, c.deliverables, c.usage_rights, c.exclusivity, c.target_countries, c.target_audience, c.currency,
    c.pay_min_minor, c.pay_max_minor, c.creators_wanted, c.deadline, c.place_id, c.country_code, c.geog, c.is_demo, c.published_at,
    o.name as brand_name, o.verification as brand_verification, p.name as city,
    app.is_member(c.org_id) as mine
  from campaigns c join orgs o on o.id = c.org_id left join places p on p.id = c.place_id
  where c.status = 'live' and o.status = 'active' and (c.deadline is null or c.deadline >= current_date)
    and (c.visibility = 'public' or app.invited_to(c.id) or app.is_member(c.org_id));
grant select on campaign_listings to cf_app, cf_system;

alter table campaign_creators enable row level security;
create policy cc_sel on campaign_creators for select to cf_app using (app.owns_creator(creator_id) or app.brand_owns_campaign(campaign_id));
create policy cc_ins on campaign_creators for insert to cf_app with check (status = 'pending' and ((origin = 'application' and app.owns_creator(creator_id) and exists (select 1 from campaign_listings l where l.id = campaign_id)) or (origin = 'invite' and app.brand_owns_campaign(campaign_id) and app.creator_public(creator_id))));

do $$ declare t text; begin
  foreach t in array array['shortlists','saved_searches'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy %I on %I for all to cf_app using (app.is_member(org_id)) with check (app.is_member(org_id))', t||'_all', t);
  end loop;
end $$;
alter table campaign_templates enable row level security;
create policy ct_sel on campaign_templates for select to cf_app using (org_id is null or app.is_member(org_id));
create policy ct_mod on campaign_templates for insert to cf_app with check (app.is_member(org_id));
create policy ct_del on campaign_templates for delete to cf_app using (app.is_member(org_id));
alter table shortlist_items enable row level security;
create policy si_all on shortlist_items for all to cf_app using (exists (select 1 from shortlists s where s.id = shortlist_id)) with check (exists (select 1 from shortlists s where s.id = shortlist_id));
alter table saved_campaigns enable row level security;
create policy sc_all on saved_campaigns for all to cf_app using (app.owns_creator(creator_id)) with check (app.owns_creator(creator_id));

alter table deals enable row level security;       create policy d_sel on deals for select to cf_app using (app.is_member(brand_org_id) or app.owns_creator(creator_id));
alter table offers enable row level security;      create policy o_sel on offers for select to cf_app using (app.in_deal(deal_id));
alter table bookings enable row level security;    create policy b_sel on bookings for select to cf_app using (app.is_member(brand_org_id) or app.owns_creator(creator_id));
alter table booking_events enable row level security; create policy be_sel on booking_events for select to cf_app using (app.in_booking(booking_id));
alter table submissions enable row level security; create policy su_sel on submissions for select to cf_app using (app.in_booking(booking_id));
alter table fee_snapshots enable row level security; create policy fs_sel on fee_snapshots for select to cf_app using (exists (select 1 from bookings b where b.fee_id = fee_snapshots.id));
alter table payments enable row level security;    create policy pa_sel on payments for select to cf_app using (app.is_member(org_id));
alter table invoices enable row level security;    create policy in_sel on invoices for select to cf_app using (app.is_member(to_org_id));
alter table disputes enable row level security;    create policy di_sel on disputes for select to cf_app using (app.in_booking(booking_id));
alter table reviews enable row level security;     create policy re_sel on reviews for select to cf_app using (status = 'published' or app.in_booking(booking_id));
alter table conversations enable row level security; create policy co_sel on conversations for select to cf_app using (app.is_member(brand_org_id) or app.owns_creator(creator_id));
alter table messages enable row level security;
create policy me_sel on messages for select to cf_app using (app.in_conversation(conversation_id));
create policy me_ins on messages for insert to cf_app with check (kind = 'text' and sender_id = app.uid() and app.is_member(sender_org_id) and exists (select 1 from conversations c where c.id = conversation_id and c.blocked_by is null));
alter table conversation_reads enable row level security; create policy cr_all on conversation_reads for all to cf_app using (user_id = app.uid()) with check (user_id = app.uid() and app.in_conversation(conversation_id));
alter table notifications enable row level security;
create policy no_sel on notifications for select to cf_app using (user_id = app.uid());
create policy no_upd on notifications for update to cf_app using (user_id = app.uid());
alter table notification_prefs enable row level security; create policy np_all on notification_prefs for all to cf_app using (user_id = app.uid()) with check (user_id = app.uid());
alter table uploads enable row level security;
create policy up_sel on uploads for select to cf_app using (is_public or app.is_member(org_id) or exists (select 1 from messages m where m.upload_id = uploads.id) or exists (select 1 from submissions s where s.upload_id = uploads.id));
create policy up_ins on uploads for insert to cf_app with check (app.is_member(org_id) and user_id = app.uid());
alter table reports enable row level security; create policy rp_ins on reports for insert to cf_app with check (app.is_member(reporter_org_id));
