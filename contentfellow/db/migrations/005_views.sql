-- Public reviews without exposing the booking behind them.
create view public_reviews with (security_barrier) as
  select r.id, b.creator_id, r.rating, r.body, r.created_at from reviews r join bookings b on b.id = r.booking_id
  where r.by_side = 'brand' and r.status = 'published';
grant select on public_reviews to cf_app, cf_system;
-- A creator's rating always equals its visible reviews.
create function app.refresh_rating() returns trigger language plpgsql security definer set search_path = public as $$
declare c uuid; begin
  select creator_id into c from bookings where id = coalesce(new.booking_id, old.booking_id);
  update creators set rating_avg = s.a, rating_count = s.n from (select round(avg(rating), 2) as a, count(*)::int as n from public_reviews where creator_id = c) s where creators.id = c;
  return null; end $$;
create trigger reviews_rating after insert or update or delete on reviews for each row execute function app.refresh_rating();
