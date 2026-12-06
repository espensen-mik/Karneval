import { randomUUID } from "node:crypto";
import { del, put } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { requireResearchSession, requireResearchWriteSession } from "@/lib/research-auth";
import { dbRequest } from "@/lib/server-db";
import { isUuid, MAX_PHOTO_BYTES, MEDIA_COLUMNS, muxVideoState, parsePhotoText, PHOTO_TYPES, type MediaRow } from "@/lib/media";
import { deleteMuxAsset, cancelMuxUpload, muxConfigured, readMuxAsset, readMuxUpload } from "@/lib/mux";

// Fotos (Vercel Blob) og videoer (Mux) til /app. Læsning for alle med login, ændringer kun for admin.
export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: noStore });
// Vercel Blob: enten en read-write-nøgle eller (nyere forbindelser) OIDC med BLOB_STORE_ID.
const blobReady = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);

// En video, der stadig behandles hos Mux, slås op og opdateres, når den er klar.
async function refreshVideo(row: MediaRow): Promise<MediaRow> {
  if (row.kind !== "video" || row.status !== "processing" || !row.mux_upload_id || !muxConfigured()) return row;
  try {
    let assetId = row.mux_asset_id;
    if (!assetId) {
      const upload = await readMuxUpload(row.mux_upload_id);
      if (upload.failed) return await save(row.id, { status: "error" }) ?? row;
      assetId = upload.assetId;
      if (!assetId) return row;
    }
    const state = muxVideoState(await readMuxAsset(assetId));
    if (state.status === "processing" && assetId === row.mux_asset_id) return row;
    return await save(row.id, { mux_asset_id: assetId, status: state.status, mux_playback_id: state.playbackId }) ?? row;
  } catch {
    return row;
  }
}

async function save(id: string, patch: Record<string, unknown>): Promise<MediaRow | null> {
  const response = await dbRequest(`media_items?id=eq.${id}&select=${MEDIA_COLUMNS}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(patch) });
  return (await response.json())[0] ?? null;
}

export async function GET() {
  const denied = await requireResearchSession(); if (denied) return denied;
  try {
    const response = await dbRequest(`media_items?select=${MEDIA_COLUMNS}&order=created_at.desc&limit=2000`);
    const rows: MediaRow[] = await response.json();
    const fresh = await Promise.all(rows.map((row, index) => (index < 20 ? refreshVideo(row) : row)));
    return NextResponse.json({ items: fresh, blob: blobReady(), mux: muxConfigured() }, { headers: noStore });
  } catch {
    return fail("Billeder og video kan ikke hentes. Er databasen opdateret med de nye tabeller?", 502);
  }
}

// Upload af et foto. Browseren har allerede skaleret det ned.
export async function POST(request: NextRequest) {
  const denied = await requireResearchWriteSession(); if (denied) return denied;
  if (!blobReady()) return fail("Fotolageret (Vercel Blob) er ikke sat op endnu.", 503);
  let form: FormData;
  try { form = await request.formData(); } catch { return fail("Fotoet kunne ikke læses.", 400); }
  const file = form.get("file");
  if (!(file instanceof File) || !PHOTO_TYPES.includes(file.type as (typeof PHOTO_TYPES)[number]) || file.size < 100 || file.size > MAX_PHOTO_BYTES) return fail("Vælg et JPG-, PNG- eller WebP-foto på højst 4 MB.", 400);
  const texts = parsePhotoText(Object.fromEntries(form.entries()));
  if (!texts.ok) return fail(texts.error, 400);
  const width = Number(form.get("width"));
  const height = Number(form.get("height"));
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  let url = "";
  try {
    const blob = await put(`sjaelen/fotos/${randomUUID()}.${extension}`, file, { access: "public", contentType: file.type, addRandomSuffix: false, cacheControlMaxAge: 31536000 });
    url = blob.url;
    const response = await dbRequest(`media_items?select=${MEDIA_COLUMNS}`, {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ kind: "photo", blob_url: url, ...texts.value, width: Number.isInteger(width) && width > 0 ? width : null, height: Number.isInteger(height) && height > 0 ? height : null, status: "ready" }),
    });
    return NextResponse.json((await response.json())[0], { status: 201, headers: noStore });
  } catch {
    if (url) await del(url).catch(() => undefined);
    return fail("Fotoet kunne ikke gemmes. Prøv igen.", 502);
  }
}

export async function PATCH(request: NextRequest) {
  const denied = await requireResearchWriteSession(); if (denied) return denied;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return fail("Ændringen kunne ikke læses.", 400); }
  if (!isUuid(body.id)) return fail("Ugyldigt id.", 400);
  const patch: Record<string, unknown> = {};
  if ("published" in body) patch.published = body.published === true;
  if ("caption" in body || "alt_text" in body || "credit" in body) {
    const texts = parsePhotoText(body);
    if (!texts.ok) return fail(texts.error, 400);
    Object.assign(patch, texts.value);
  }
  try {
    const current: MediaRow[] = await (await dbRequest(`media_items?id=eq.${body.id}&select=kind`)).json();
    if (!current[0]) return fail("Fandt ikke billedet eller videoen.", 404);
    // Videoer har ingen tekst i appen.
    if (current[0].kind === "video") { delete patch.caption; delete patch.alt_text; }
    const row = await save(body.id, patch);
    return row ? NextResponse.json(row, { headers: noStore }) : fail("Fandt ikke billedet eller videoen.", 404);
  } catch {
    return fail("Ændringen kunne ikke gemmes.", 502);
  }
}

export async function DELETE(request: NextRequest) {
  const denied = await requireResearchWriteSession(); if (denied) return denied;
  const id = request.nextUrl.searchParams.get("id");
  if (!isUuid(id)) return fail("Ugyldigt id.", 400);
  try {
    const rows: MediaRow[] = await (await dbRequest(`media_items?id=eq.${id}&select=${MEDIA_COLUMNS}`, { method: "DELETE", headers: { Prefer: "return=representation" } })).json();
    const row = rows[0];
    if (!row) return fail("Fandt ikke billedet eller videoen.", 404);
    // Filen fjernes bagefter. Fejler det, ligger den blot ubrugt hen; rækken er væk.
    if (row.blob_url && blobReady()) await del(row.blob_url).catch(() => undefined);
    if (row.mux_asset_id && muxConfigured()) await deleteMuxAsset(row.mux_asset_id).catch(() => undefined);
    else if (row.mux_upload_id && muxConfigured()) await cancelMuxUpload(row.mux_upload_id).catch(() => undefined);
    return NextResponse.json({ success: true }, { headers: noStore });
  } catch {
    return fail("Sletningen kunne ikke gennemføres.", 502);
  }
}
