import "server-only";

// Mux Video via REST. Nøglerne ligger i Vercel som MUX_TOKEN_ID og MUX_TOKEN_SECRET.
const API = "https://api.mux.com/video/v1";

export function muxConfigured() {
  return Boolean(process.env.MUX_TOKEN_ID && process.env.MUX_TOKEN_SECRET);
}

async function mux(path: string, init: RequestInit = {}) {
  const id = process.env.MUX_TOKEN_ID;
  const secret = process.env.MUX_TOKEN_SECRET;
  if (!id || !secret) throw new Error("Mux er ikke sat op.");
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "Content-Type": "application/json", ...init.headers },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok && response.status !== 404) throw new Error(`Mux svarede med HTTP ${response.status}.`);
  return response.status === 404 ? null : response.status === 204 ? {} : (await response.json()).data;
}

// Et direkte upload: browseren sender videoen til Mux, ikke gennem vores server.
export async function createMuxUpload(origin: string): Promise<{ id: string; url: string }> {
  const data = await mux("/uploads", {
    method: "POST",
    body: JSON.stringify({ cors_origin: origin, new_asset_settings: { playback_policies: ["public"], video_quality: "basic" } }),
  });
  if (typeof data?.id !== "string" || typeof data?.url !== "string") throw new Error("Mux gav intet upload.");
  return { id: data.id, url: data.url };
}

export async function readMuxUpload(uploadId: string): Promise<{ assetId: string | null; failed: boolean }> {
  const data = await mux(`/uploads/${encodeURIComponent(uploadId)}`);
  return { assetId: typeof data?.asset_id === "string" ? data.asset_id : null, failed: !data || data.status === "errored" || data.status === "cancelled" || data.status === "timed_out" };
}

export const readMuxAsset = (assetId: string) => mux(`/assets/${encodeURIComponent(assetId)}`);
export const deleteMuxAsset = (assetId: string) => mux(`/assets/${encodeURIComponent(assetId)}`, { method: "DELETE" });
export const cancelMuxUpload = (uploadId: string) => mux(`/uploads/${encodeURIComponent(uploadId)}/cancel`, { method: "PUT" });
