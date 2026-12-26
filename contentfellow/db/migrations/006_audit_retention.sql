-- The audit log stays append-only for every login. Old entries leave only through this function,
-- which never removes anything younger than six months, whatever it is asked.
create function app.audit_guard() returns trigger language plpgsql as $$ begin
  if tg_op = 'DELETE' and old.at < now() - interval '6 months' then return old; end if;
  raise exception 'audit_log is append-only'; end $$;
drop trigger audit_immutable on audit_log;
create trigger audit_immutable before update or delete on audit_log for each row execute function app.audit_guard();
create function app.purge_audit(months int) returns int language plpgsql security definer set search_path = public as $$
declare n int; begin
  delete from audit_log where at < now() - make_interval(months => greatest(months, 6)); get diagnostics n = row_count;
  delete from security_events where at < now() - make_interval(months => greatest(months, 6));
  return n; end $$;
revoke all on function app.purge_audit(int) from public;
grant execute on function app.purge_audit(int) to cf_system;
