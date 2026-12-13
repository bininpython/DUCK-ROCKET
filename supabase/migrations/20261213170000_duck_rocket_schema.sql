-- Duck Rocket: projetos, motores e diário de voos (cada usuário só mexe no que é seu)
-- Já aplicado no projeto Supabase "DUCKROCKET". Guarde aqui para recriar o banco se precisar.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text check (char_length(description) <= 600),
  data jsonb not null check (pg_column_size(data) < 600000),
  summary jsonb not null default '{}'::jsonb,
  is_public boolean not null default false,
  author_name text check (char_length(author_name) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_user_idx on public.projects (user_id, updated_at desc);
create index projects_public_idx on public.projects (updated_at desc) where is_public;

create table public.motors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  data jsonb not null check (pg_column_size(data) < 200000),
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);
create index motors_user_idx on public.motors (user_id);

create table public.flights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  project_name text check (char_length(project_name) <= 120),
  flown_on date not null default current_date,
  motor text check (char_length(motor) <= 80),
  wind numeric,
  apogee_sim numeric,
  apogee_real numeric,
  max_v_real numeric,
  outcome text not null default 'sucesso' check (outcome in ('sucesso','parcial','falha')),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now()
);
create index flights_user_idx on public.flights (user_id, flown_on desc);
create index flights_project_idx on public.flights (project_id);

-- updated_at automático
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger projects_touch before update on public.projects
for each row execute function public.touch_updated_at();

-- cria o perfil quando alguém se cadastra
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)), 60));
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- segurança por linha
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.motors enable row level security;
alter table public.flights enable row level security;

create policy "perfil: ler o próprio" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "perfil: editar o próprio" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "projetos: ler próprios ou públicos" on public.projects for select to anon, authenticated
  using (is_public or (select auth.uid()) = user_id);
create policy "projetos: criar" on public.projects for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "projetos: editar próprios" on public.projects for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "projetos: apagar próprios" on public.projects for delete to authenticated using ((select auth.uid()) = user_id);

create policy "motores: ler próprios ou públicos" on public.motors for select to anon, authenticated
  using (is_public or (select auth.uid()) = user_id);
create policy "motores: criar" on public.motors for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "motores: editar próprios" on public.motors for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "motores: apagar próprios" on public.motors for delete to authenticated using ((select auth.uid()) = user_id);

create policy "voos: ler próprios" on public.flights for select to authenticated using ((select auth.uid()) = user_id);
create policy "voos: criar" on public.flights for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "voos: editar próprios" on public.flights for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "voos: apagar próprios" on public.flights for delete to authenticated using ((select auth.uid()) = user_id);

grant select on public.projects, public.motors to anon;
grant select, insert, update, delete on public.projects, public.motors, public.flights to authenticated;
grant select, update on public.profiles to authenticated;
