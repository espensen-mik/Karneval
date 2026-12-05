import "server-only";
import { dbRequest } from "@/lib/server-db";
import { publicVoices, type PublicVoiceData } from "./public-voices";

// Læser "Udvalgte stemmer" (samme kuratering som Den digitale sjæl) til den offentlige side.
// Kun læsning via den eksisterende RPC. Der sendes kun tekst, fornavn, alder og temanavne videre.
const MAX_PAGES = 10;

export async function readPublicVoices(): Promise<PublicVoiceData | null> {
  try {
    const entries: unknown[] = [];
    let themes: unknown = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const response = await dbRequest("rpc/read_soul_voices", { method: "POST", body: JSON.stringify({ p_page: page }), signal: AbortSignal.timeout(10000) });
      const data = await response.json();
      if (!data || !Array.isArray(data.entries)) return null;
      entries.push(...data.entries);
      themes = data.themes;
      if (data.entries.length < 24 || entries.length >= Number(data.matched)) break;
    }
    return publicVoices(entries, themes);
  } catch {
    return null;
  }
}
