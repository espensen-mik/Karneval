-- Sjælen udvides med fotos, video og fakta til /app, og "Karneval er…" bliver sin egen citatkategori.
-- Kun nye tabeller og kolonner. Ingen eksisterende data slettes.
-- Som de øvrige tabeller: RLS slået til uden policies, så kun serveren (service_role) har adgang.

-- 1. Fotos og videoer. Fotos ligger i Vercel Blob (blob_url), videoer hos Mux (mux_*).
create table public.media_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('photo', 'video')),
  caption text check (caption is null or char_length(btrim(caption)) between 1 and 300),
  alt_text text check (alt_text is null or char_length(btrim(alt_text)) <= 300),
  credit text check (credit is null or char_length(btrim(credit)) <= 200),
  blob_url text check (blob_url is null or blob_url ~ '^https://'),
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  mux_upload_id text,
  mux_asset_id text,
  mux_playback_id text,
  status text not null default 'ready' check (status in ('processing', 'ready', 'error')),
  published boolean not null default true,
  created_at timestamptz not null default now(),
  constraint media_items_photo_has_file check (kind <> 'photo' or blob_url is not null),
  constraint media_items_video_has_upload check (kind <> 'video' or mux_upload_id is not null),
  constraint media_items_video_no_caption check (kind <> 'video' or caption is null)
);
create index media_items_kind_created_idx on public.media_items (kind, created_at desc);

-- 2. Fakta, fx "Det første Karneval i Aalborg fandt sted i 1983". Kilden er valgfri.
create table public.facts (
  id uuid primary key default gen_random_uuid(),
  fact_text text not null check (char_length(btrim(fact_text)) between 1 and 600),
  source text check (source is null or char_length(btrim(source)) <= 300),
  published boolean not null default true,
  created_at timestamptz not null default now()
);
create index facts_created_idx on public.facts (created_at desc);

alter table public.media_items enable row level security;
alter table public.facts enable row level security;
revoke all on public.media_items, public.facts from public, anon, authenticated;
grant select, insert, update, delete on public.media_items, public.facts to service_role;

-- 3. Et citat kan få et foto koblet på. Slettes fotoet, beholdes citatet uden foto.
alter table public.quotes add column photo_id uuid references public.media_items (id) on delete set null;
create index quotes_photo_id_idx on public.quotes (photo_id) where photo_id is not null;

-- 4. Ny kategori "Karneval er…".
alter table public.quotes drop constraint if exists quotes_category_check;
alter table public.quotes add constraint quotes_category_check
  check (category in ('Generel', 'Parade', 'Kildeparken', 'Børnekarneval', 'Gløden', 'Karneval er…'));

-- Citater, der allerede er hentet fra spørgsmålet "Aalborg Karneval er…", flyttes til den nye kategori.
update public.quotes set category = 'Karneval er…'
where survey_answer_key ~ ':carnival_is:[0-9]{1,2}$';
