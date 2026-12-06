-- Videoer må nu også have en beskrivende tekst (som billeder).
alter table public.media_items drop constraint if exists media_items_video_no_caption;
