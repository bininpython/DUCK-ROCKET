create table public.flight_conditions (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null check (char_length(trim(name)) between 1 and 48),
 altitude numeric not null check (altitude between -500 and 5000),
 temperature numeric not null check (temperature between -40 and 55),
 wind numeric not null check (wind between 0 and 30),
 direction numeric not null check (direction between 0 and 360),
 primary key(user_id,name)
);
alter table public.flight_conditions enable row level security;
revoke all on public.flight_conditions from public,anon,authenticated;
grant select,insert,update,delete on public.flight_conditions to authenticated;
create policy "private weather presets" on public.flight_conditions for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
