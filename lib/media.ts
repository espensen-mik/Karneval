// Fotos, video og fakta i Sjælen. Rene funktioner, så de kan testes.

export const QUOTE_CATEGORIES = ["Generel", "Parade", "Kildeparken", "Børnekarneval", "Gløden", "Karneval er…"] as const;
export const CARNIVAL_QUOTE_CATEGORY = "Karneval er…";

// Fotos skaleres ned i browseren før upload, så de holder sig langt under Vercels grænse på 4,5 MB pr. kald.
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
export const PHOTO_MAX_EDGE = 2000;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export type MediaRow = {
  id: string;
  kind: "photo" | "video";
  caption: string | null;
  alt_text: string | null;
  credit: string | null;
  blob_url: string | null;
  width: number | null;
  height: number | null;
  mux_upload_id: string | null;
  mux_asset_id: string | null;
  mux_playback_id: string | null;
  status: "processing" | "ready" | "error";
  published: boolean;
  created_at: string;
};
export type FactRow = { id: string; fact_text: string; source: string | null; published: boolean; created_at: string };

export const MEDIA_COLUMNS = "id,kind,caption,alt_text,credit,blob_url,width,height,mux_upload_id,mux_asset_id,mux_playback_id,status,published,created_at";
export const FACT_COLUMNS = "id,fact_text,source,published,created_at";

export const isUuid = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const text = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

// Tekst til et foto: billedtekst (vises i appen), alt-tekst (til skærmlæsere) og fotograf. Alle valgfrie.
export function parsePhotoText(body: Record<string, unknown>): Result<{ caption: string | null; alt_text: string | null; credit: string | null }> {
  const caption = text(body.caption);
  const alt = text(body.alt_text);
  const credit = text(body.credit);
  if (caption.length > 300) return { ok: false, error: "Billedteksten må højst være 300 tegn." };
  if (alt.length > 300) return { ok: false, error: "Beskrivelsen må højst være 300 tegn." };
  if (credit.length > 200) return { ok: false, error: "Fotografens navn må højst være 200 tegn." };
  return { ok: true, value: { caption: caption || null, alt_text: alt || null, credit: credit || null } };
}

export function parseFact(body: Record<string, unknown>): Result<{ fact_text: string; source: string | null }> {
  const fact = text(body.fact_text);
  const source = text(body.source);
  if (!fact) return { ok: false, error: "Skriv faktaet." };
  if (fact.length > 600) return { ok: false, error: "Faktaet må højst være 600 tegn." };
  if (source.length > 300) return { ok: false, error: "Kilden må højst være 300 tegn." };
  return { ok: true, value: { fact_text: fact, source: source || null } };
}

// Svar fra Mux: et upload peger på en asset, og en færdig asset har et offentligt playback-id.
export function muxVideoState(asset: unknown): { status: "processing" | "ready" | "error"; playbackId: string | null } {
  const data = asset && typeof asset === "object" ? (asset as Record<string, unknown>) : {};
  if (data.status === "errored") return { status: "error", playbackId: null };
  const ids = Array.isArray(data.playback_ids) ? data.playback_ids : [];
  const pub = ids.find(item => item && typeof item === "object" && (item as Record<string, unknown>).policy === "public") as Record<string, unknown> | undefined;
  const playbackId = typeof pub?.id === "string" ? pub.id : null;
  return data.status === "ready" && playbackId ? { status: "ready", playbackId } : { status: "processing", playbackId: null };
}

export const muxThumbnail = (playbackId: string, width = 480) => `https://image.mux.com/${playbackId}/thumbnail.webp?width=${width}&time=1`;
