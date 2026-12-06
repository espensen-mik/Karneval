import "server-only";
import { dbRequest } from "@/lib/server-db";
import { buildMaterial, buildMedia, curatedMaterial, type Material } from "./material";
import { demoMedia, fallbackCarnival, showDemoMedia } from "./content";

// Henter offentligt materiale og holder det i hukommelsen i 10 minutter. Kun læsning.
// Standard er kurateret: godkendte citater + Udvalgte stemmer. Sæt SJAELEN_MATERIALE=alle
// for at bruge alle spørgeskemasvar med publiceringsaccept (fornavn og alder).
// Kontaktoplysninger ligger i en anden tabel og hentes aldrig.
const TTL = 10 * 60 * 1000;
let cache: { at: number; data: Material } | null = null;
let pending: Promise<Material | null> | null = null;

export const materialMode = () => (process.env.SJAELEN_MATERIALE === "alle" ? "alle" : "kurateret");

const json = (path: string, init: RequestInit = {}) => dbRequest(path, { signal: AbortSignal.timeout(15000), ...init }).then(r => r.json());

async function curatedVoices() {
  const entries: unknown[] = [];
  for (let page = 0; page < 20; page++) {
    const data = await json("rpc/read_soul_voices", { method: "POST", body: JSON.stringify({ p_page: page }) });
    if (!Array.isArray(data?.entries)) break;
    entries.push(...data.entries);
    if (data.entries.length < 24 || entries.length >= Number(data.matched)) break;
  }
  return entries;
}

// Fotos, video og fakta. Findes tabellerne ikke endnu (før migrationen), er listerne bare tomme.
async function media() {
  const [mediaRows, factRows] = await Promise.all([
    json("media_items?select=id,kind,caption,alt_text,credit,blob_url,mux_playback_id,status,published&published=eq.true&status=eq.ready&order=created_at.desc&limit=2000").catch(() => []),
    json("facts?select=id,fact_text,source,published&published=eq.true&order=created_at.desc&limit=2000").catch(() => []),
  ]);
  return buildMedia(mediaRows, factRows);
}

// Kategori og foto på citater kom med migrationen 20261206120000. Før den hentes citaterne uden.
const quotesQuery = "status=eq.approved&publication_consent=eq.true&limit=5000";
const readQuotes = () => json(`quotes?select=quote_text,person_name,person_title,category,photo_id&${quotesQuery}`)
  .catch(() => json(`quotes?select=quote_text,person_name,person_title&${quotesQuery}`));

async function load(): Promise<Material | null> {
  try {
    const quotes = readQuotes();
    const extra = await media();
    const data = materialMode() === "alle"
      ? buildMaterial(await json("survey_responses?select=first_name,age,answers,publication_permission&publication_permission=eq.true&order=created_at.asc&limit=10000"), await quotes, extra.photoUrls)
      : curatedMaterial(await curatedVoices(), await quotes, extra.photoUrls);
    data.photos = extra.photos;
    data.videos = extra.videos;
    data.facts = extra.facts;
    if (showDemoMedia() && !data.photos.length && !data.videos.length && !data.facts.length) Object.assign(data, demoMedia());
    if (!data.voices.length) return cache?.data ?? null;
    // Kurateret har få "Karneval er…"-udsagn; suppler med udtrykkene fra citatbanken.
    if (data.carnival.length < 12) data.carnival.push(...fallbackCarnival);
    cache = { at: Date.now(), data };
    return data;
  } catch {
    return cache?.data ?? null;
  }
}

export async function readMaterial(): Promise<Material | null> {
  if (cache && Date.now() - cache.at < TTL) return cache.data;
  pending ??= load().finally(() => { pending = null; });
  return pending;
}
