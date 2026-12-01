-- BLIND EYES Website (im wherezup-Projekt, alles mit be_ davor): Konzerte + Fotos
-- Einmal im Supabase SQL-Editor ausführen.

-- Wer darf ins Admin (E-Mail-Adressen, klein geschrieben)
create table if not exists be_admins (email text primary key);
insert into be_admins(email) values ('management@blindeyes.band'), ('kobald_tobias@icloud.com') on conflict do nothing;

create or replace function be_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from be_admins where email = lower(auth.jwt() ->> 'email'));
$$;

-- Konzerte
create table if not exists be_gigs (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  time text,
  title text not null,
  city text,
  info text,
  ticket_url text,
  created_at timestamptz default now()
);

-- Fotos (kind: 'band' = Bandfoto für Start/Band-Bereich, 'galerie' = Galerie)
create table if not exists be_gallery (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  storage_path text,
  caption text,
  kind text not null default 'galerie' check (kind in ('band', 'galerie')),
  sort int not null default 0,
  created_at timestamptz default now()
);

alter table be_admins  enable row level security;
alter table be_gigs    enable row level security;
alter table be_gallery enable row level security;

drop policy if exists "be_gigs lesen" on be_gigs;
create policy "be_gigs lesen" on be_gigs for select using (date >= (now() at time zone 'Europe/Vienna')::date or be_is_admin());
drop policy if exists "be_gigs admin" on be_gigs;
create policy "be_gigs admin" on be_gigs for all using (be_is_admin()) with check (be_is_admin());

drop policy if exists "be_gallery lesen" on be_gallery;
create policy "be_gallery lesen" on be_gallery for select using (true);
drop policy if exists "be_gallery admin" on be_gallery;
create policy "be_gallery admin" on be_gallery for all using (be_is_admin()) with check (be_is_admin());

drop policy if exists "be_admins selbst" on be_admins;
create policy "be_admins selbst" on be_admins for select using (be_is_admin());

-- Speicher für Fotos (öffentlich lesbar, nur Admins schreiben)
insert into storage.buckets (id, name, public) values ('blindeyes', 'blindeyes', true)
  on conflict (id) do update set public = true;
drop policy if exists "blindeyes upload" on storage.objects;
create policy "blindeyes upload" on storage.objects for insert to authenticated with check (bucket_id = 'blindeyes' and be_is_admin());
drop policy if exists "blindeyes sehen" on storage.objects;
create policy "blindeyes sehen" on storage.objects for select to authenticated using (bucket_id = 'blindeyes' and be_is_admin());
drop policy if exists "blindeyes loeschen" on storage.objects;
create policy "blindeyes loeschen" on storage.objects for delete to authenticated using (bucket_id = 'blindeyes' and be_is_admin());

-- Vergangene Konzerte jede Nacht automatisch löschen
create extension if not exists pg_cron;
select cron.unschedule('blindeyes-alte-gigs') where exists (select 1 from cron.job where jobname = 'blindeyes-alte-gigs');
select cron.schedule('blindeyes-alte-gigs', '7 0 * * *',
  $$delete from public.be_gigs where date < (now() at time zone 'Europe/Vienna')::date$$);
