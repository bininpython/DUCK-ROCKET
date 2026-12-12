alter table public.profiles
 add column editor_level text check(editor_level in ('basic','pro')),
 add column tour_completed boolean not null default false;
