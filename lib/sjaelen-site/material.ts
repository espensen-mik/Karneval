// Offentligt materiale til /sjaelen-af-karneval. Rene funktioner, så de kan testes.
// Kilder: spørgeskemasvar med publiceringsaccept (fornavn og alder) og godkendte citater fra citatbanken.

export type Topic = "invitation" | "difference" | "traditions" | "memory" | "community" | "citat";
// photo: et foto koblet på citatet i citatbanken (valgfrit).
export type MaterialItem = { id: string; text: string; name: string; topic: Topic; photo?: string };
export type PhotoItem = { id: string; url: string; caption: string; alt: string; credit: string };
export type VideoItem = { id: string; playbackId: string; caption?: string; credit?: string };
export type FactItem = { id: string; text: string; source: string };
export type Material = { voices: MaterialItem[]; carnival: MaterialItem[]; photos?: PhotoItem[]; videos?: VideoItem[]; facts?: FactItem[] };

// Citatkategorien for "Karneval er…"-udsagn i citatbanken.
export const CARNIVAL_CATEGORY = "Karneval er…";

// Filtrene nederst i /app.
export const FILTERS = [
  { id: "alle", label: "Alt" },
  { id: "citater", label: "Citater" },
  { id: "billeder", label: "Billeder" },
  { id: "video", label: "Video" },
  { id: "fakta", label: "Fakta" },
] as const;
export type Filter = (typeof FILTERS)[number]["id"];
export const isFilter = (value: unknown): value is Filter => FILTERS.some(item => item.id === value);

export const TOPICS: { id: Topic; label: string }[] = [
  { id: "memory", label: "Bedste oplevelse" },
  { id: "difference", label: "Det særlige" },
  { id: "community", label: "Fællesskabet" },
  { id: "invitation", label: "Tag med!" },
  { id: "traditions", label: "Traditioner" },
  { id: "citat", label: "Fortællinger" },
];

const SURVEY_TOPICS: Topic[] = ["memory", "difference", "community", "invitation", "traditions"];
const clean = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");
// Udelader tekst med mailadresser, links eller lange talrækker (telefonnumre).
const unsafe = (text: string) => /@|https?:\/\/|www\.|\d[\d\s-]{7,}\d/i.test(text);

export function voiceText(value: unknown) {
  const text = clean(value);
  return text.length >= 20 && text.length <= 450 && !unsafe(text) ? text : "";
}

export function carnivalText(value: unknown) {
  let text = clean(value).replace(/^aalborg karneval er\s*(…|\.\.\.)?\s*/iu, "").replace(/^(…|\.\.\.)\s*/u, "");
  text = text.replace(/[.!]+$/u, "").trim();
  if (text.length < 2 || text.length > 90 || unsafe(text)) return "";
  return text.charAt(0).toLocaleLowerCase("da") === text.charAt(0) || /^[A-ZÆØÅ]{2}/u.test(text) ? text : text.charAt(0).toLocaleLowerCase("da") + text.slice(1);
}

// Spørgeskema-citater gemmes som "Julie (18)" i citatbanken; i appen hedder det "Julie, 18 år".
export function quotePersonName(value: unknown) {
  const name = clean(value);
  const match = /^(.+?)\s*\((\d{1,3})\)$/u.exec(name);
  return match ? `${match[1]}, ${match[2]} år` : name;
}

const personName = (firstName: unknown, age: unknown) => {
  const name = clean(firstName).split(" ")[0] || "Deltager";
  const years = Number(age);
  return Number.isInteger(years) && years > 0 && years < 130 ? `${name}, ${years} år` : name;
};

export function buildMaterial(responses: unknown, quotes: unknown, photoUrls: Record<string, string> = {}): Material {
  const voices: MaterialItem[] = [];
  const carnival: MaterialItem[] = [];
  const seenCarnival = new Set<string>();
  for (const response of Array.isArray(responses) ? responses : []) {
    if (response?.publication_permission !== true) continue;
    const name = personName(response.first_name, response.age);
    const answers = response.answers && typeof response.answers === "object" ? response.answers : {};
    for (const topic of SURVEY_TOPICS) {
      for (const answer of Array.isArray(answers[topic]) ? answers[topic] : []) {
        const text = voiceText(answer);
        if (text) voices.push({ id: `v${voices.length}`, text, name, topic });
      }
    }
    for (const answer of Array.isArray(answers.carnival_is) ? answers.carnival_is : []) {
      const text = carnivalText(answer);
      const key = text.toLocaleLowerCase("da");
      if (text && !seenCarnival.has(key)) {
        seenCarnival.add(key);
        carnival.push({ id: `k${carnival.length}`, text, name, topic: "difference" });
      }
    }
  }
  for (const quote of Array.isArray(quotes) ? quotes : []) {
    const raw = clean(quote?.quote_text).replace(/^["“”]+|["“”]+$/gu, "");
    const title = clean(quote?.person_title);
    const person = quotePersonName(quote?.person_name);
    const photo = typeof quote?.photo_id === "string" ? photoUrls[quote.photo_id] : undefined;
    if (quote?.category === CARNIVAL_CATEGORY) {
      const text = carnivalText(raw);
      const key = text.toLocaleLowerCase("da");
      if (text && !seenCarnival.has(key)) {
        seenCarnival.add(key);
        carnival.push({ id: `k${carnival.length}`, text, name: person, topic: "citat", ...(photo ? { photo } : {}) });
      }
      continue;
    }
    const text = voiceText(raw);
    if (!text) continue;
    const name = person + (title && !/spørgeskema/i.test(title) ? ` · ${title}` : "");
    voices.push({ id: `v${voices.length}`, text, name: name || "Karnevalist", topic: "citat", ...(photo ? { photo } : {}) });
  }
  return { voices, carnival };
}

// Kurateret materiale: rækker fra read_soul_voices (Udvalgte stemmer) laves om til samme form som svar.
export function curatedMaterial(voiceEntries: unknown, quotes: unknown, photoUrls: Record<string, string> = {}): Material {
  const responses = (Array.isArray(voiceEntries) ? voiceEntries : []).map(entry => ({
    first_name: entry?.first_name,
    age: entry?.age,
    publication_permission: true,
    answers: typeof entry?.question_id === "string" ? { [entry.question_id]: [entry.text] } : {},
  }));
  return buildMaterial(responses, quotes, photoUrls);
}

const httpsUrl = (value: unknown) => (typeof value === "string" && /^https:\/\/[^\s"'<>]+$/.test(value) ? value : "");
const muxId = (value: unknown) => (typeof value === "string" && /^[A-Za-z0-9]{10,80}$/.test(value) ? value : "");

// Fotos, videoer og fakta fra Sjælens backend. Kun publicerede og færdige rækker.
export function buildMedia(mediaRows: unknown, factRows: unknown) {
  const photos: PhotoItem[] = [];
  const videos: VideoItem[] = [];
  const photoUrls: Record<string, string> = {};
  for (const row of Array.isArray(mediaRows) ? mediaRows : []) {
    if (row?.published === false || (row?.status && row.status !== "ready") || typeof row?.id !== "string") continue;
    if (row.kind === "photo") {
      const url = httpsUrl(row.blob_url);
      if (!url) continue;
      photoUrls[row.id] = url;
      photos.push({ id: row.id, url, caption: clean(row.caption), alt: clean(row.alt_text) || clean(row.caption), credit: clean(row.credit) });
    } else if (row.kind === "video") {
      const playbackId = muxId(row.mux_playback_id);
      if (playbackId) videos.push({ id: row.id, playbackId, caption: clean(row.caption), credit: clean(row.credit) });
    }
  }
  const facts: FactItem[] = [];
  for (const row of Array.isArray(factRows) ? factRows : []) {
    const text = clean(row?.fact_text);
    if (row?.published === false || !text || typeof row?.id !== "string") continue;
    facts.push({ id: row.id, text, source: clean(row.source) });
  }
  return { photos, videos, facts, photoUrls };
}

// Ét kort i reel-appen. text er citatet, fotoets billedtekst (kan være tom) eller faktaet.
// name er afsenderen eller fotografen. image er et foto (fotokort eller citat med foto).
export type MixItem = MaterialItem & {
  kind: "voice" | "karneval" | "photo" | "video" | "fact";
  image?: string;
  alt?: string;
  playbackId?: string;
  source?: string;
};

const photoCard = (item: PhotoItem): MixItem => ({ kind: "photo", id: `p-${item.id}`, text: item.caption, name: item.credit, topic: "citat", image: item.url, alt: item.alt });
const videoCard = (item: VideoItem): MixItem => ({ kind: "video", id: `m-${item.id}`, text: item.caption ?? "", name: item.credit ?? "", topic: "citat", playbackId: item.playbackId });
const factCard = (item: FactItem): MixItem => ({ kind: "fact", id: `f-${item.id}`, text: item.text, name: "", topic: "citat", source: item.source });

// Citater og "Karneval er…": cirka hver fjerde er et "Karneval er…"-udsagn.
function quoteMix(material: Material, count: number, random: () => number): MixItem[] {
  const karnevalCount = material.carnival.length ? Math.max(1, Math.round(count / 4)) : 0;
  const voices = sample(material.voices, count - karnevalCount, random).map(item => ({ ...item, kind: "voice" as const }));
  const karneval = sample(material.carnival, karnevalCount, random).map(item => ({ ...item, kind: "karneval" as const }));
  const out: MixItem[] = [...voices];
  karneval.forEach((item, index) => out.splice(Math.min(out.length, 2 + index * 4), 0, item));
  return out;
}

// En blanding til reel-appen. Med filteret "alle" er cirka hvert femte kort et foto, hvert syvende
// et faktum og hvert tiende en video, når der er nok af dem; resten er citater og "Karneval er…".
export function mix(material: Material, count: number, random: () => number = Math.random, filter: Filter = "alle"): MixItem[] {
  const photos = material.photos ?? [];
  const videos = material.videos ?? [];
  const facts = material.facts ?? [];
  if (filter === "citater") return quoteMix(material, count, random);
  if (filter === "billeder") return sample(photos, count, random).map(photoCard);
  if (filter === "video") return sample(videos, count, random).map(videoCard);
  if (filter === "fakta") return sample(facts, count, random).map(factCard);
  const extras = [
    ...sample(photos, Math.round(count / 5), random).map(photoCard),
    ...sample(facts, Math.round(count / 7), random).map(factCard),
    ...sample(videos, Math.round(count / 10), random).map(videoCard),
  ];
  const out = quoteMix(material, count - extras.length, random);
  const shuffled = sample(extras, extras.length, random);
  const step = shuffled.length ? Math.max(2, Math.floor((out.length + shuffled.length) / shuffled.length)) : 0;
  shuffled.forEach((item, index) => out.splice(Math.min(out.length, 1 + index * step), 0, item));
  return out;
}

export function sample<T>(pool: T[], count: number, random: () => number = Math.random): T[] {
  const n = Math.max(0, Math.min(count, pool.length));
  const picked = new Set<number>();
  const out: T[] = [];
  while (out.length < n) {
    const index = Math.floor(random() * pool.length);
    if (picked.has(index)) continue;
    picked.add(index);
    out.push(pool[index]);
  }
  return out;
}
