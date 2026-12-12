alter table public.projects add column project_kind text generated always as (coalesce(data->>'kind','foguete')) stored;
create index projects_rocket_gallery on public.projects(updated_at desc) where is_public and project_kind='foguete';
