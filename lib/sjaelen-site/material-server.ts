import "server-only";
import { dbRequest } from "@/lib/server-db";
import { buildMaterial, type Material } from "./material";

// Henter offentligt materiale én gang og holder det i hukommelsen i 10 minutter.
// Kun læsning. Kontaktoplysninger ligger i en anden tabel og hentes aldrig.
const TTL = 10 * 60 * 1000;
let cache: { at: number; data: Material } | null = null;
let pending: Promise<Material | null> | null = null;

async function load(): Promise<Material | null> {
  try {
    const [responses, quotes] = await Promise.all([
      dbRequest("survey_responses?select=first_name,age,answers,publication_permission&publication_permission=eq.true&order=created_at.asc&limit=10000", { signal: AbortSignal.timeout(15000) }).then(r => r.json()),
      dbRequest("quotes?select=quote_text,person_name,person_title&status=eq.approved&publication_consent=eq.true&limit=5000", { signal: AbortSignal.timeout(15000) }).then(r => r.json()),
    ]);
    const data = buildMaterial(responses, quotes);
    if (!data.voices.length) return cache?.data ?? null;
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
