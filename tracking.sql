-- Facebook Wrapped anonymous visit counter. Run once in Supabase SQL Editor.
create table if not exists public.wrapped_visits(id int primary key, visits bigint not null default 0);
insert into public.wrapped_visits(id,visits) values(1,0) on conflict(id) do nothing;
alter table public.wrapped_visits enable row level security;
create or replace function public.wrapped_ping() returns bigint language plpgsql security definer set search_path=public as $$
declare v bigint;
begin
  update public.wrapped_visits set visits=visits+1 where id=1 returning visits into v;
  return v;
end $$;
create or replace function public.wrapped_count() returns bigint language sql security definer set search_path=public as $$
  select visits from public.wrapped_visits where id=1;
$$;
revoke all on function public.wrapped_ping() from public;
revoke all on function public.wrapped_count() from public;
grant execute on function public.wrapped_ping() to anon, authenticated;
grant execute on function public.wrapped_count() to anon, authenticated;
select public.wrapped_count() as wrapped_visits;
