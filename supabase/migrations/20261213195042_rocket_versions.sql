create table public.rocket_versions (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 saved_at timestamptz not null default now(), data jsonb not null
);
create index rocket_versions_history on public.rocket_versions(user_id,project_id,saved_at desc);
alter table public.rocket_versions enable row level security;
revoke all on public.rocket_versions from anon, authenticated;
grant select on public.rocket_versions to authenticated;
create policy "read own versions" on public.rocket_versions for select to authenticated using ((select auth.uid())=user_id);
create function public.archive_rocket_version() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.project_kind='foguete' and old.data is distinct from new.data then
  insert into public.rocket_versions(project_id,user_id,data,saved_at) values(old.id,old.user_id,old.data,old.updated_at);
  delete from public.rocket_versions where id in (select id from public.rocket_versions where user_id=old.user_id and project_id=old.id order by saved_at desc,id offset 20);
 end if;
 return new;
end $$;
revoke all on function public.archive_rocket_version() from public,anon,authenticated;
create trigger archive_rocket after update of data on public.projects for each row execute function public.archive_rocket_version();
