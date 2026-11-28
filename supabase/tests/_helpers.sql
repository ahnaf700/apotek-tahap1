-- Pembantu tes (pengganti pgTAP). Hanya untuk lingkungan tes.
create schema if not exists t;
grant usage on schema t to public;

create or replace function t.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAIL: %', msg; end if;
  raise notice 'ok - %', msg;
end $$;

create or replace function t.eq(actual anyelement, expected anyelement, msg text) returns void language plpgsql as $$
begin
  if actual is distinct from expected then
    raise exception 'FAIL: % (didapat %, diharapkan %)', msg, actual, expected;
  end if;
  raise notice 'ok - %', msg;
end $$;

-- Menjalankan SQL dan mengharapkan galat yang pesannya memuat `expected`.
create or replace function t.throws(stmt text, expected text, msg text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlerrm like '%' || expected || '%' then
      raise notice 'ok - %', msg;
      return;
    end if;
    raise exception 'FAIL: % (galat berbeda: %)', msg, sqlerrm;
  end;
  raise exception 'FAIL: % (tidak ada galat, diharapkan %)', msg, expected;
end $$;

grant execute on all functions in schema t to public;

-- Meniru identitas pemanggil seperti yang dilakukan PostgREST/Supabase.
create or replace function t.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', uid::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('role', 'authenticated', true);
end $$;

create or replace function t.login_service() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', 'service_role', true);
  perform set_config('role', 'service_role', true);
end $$;

create or replace function t.login_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', 'anon', true);
  perform set_config('role', 'anon', true);
end $$;

create or replace function t.logout() returns void language plpgsql as $$
begin
  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', '', true);
end $$;

grant execute on all functions in schema t to public;
