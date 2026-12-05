// Gør rækker fra read_soul_voices klar til den offentlige side. Ren funktion, så den kan testes.

export type PublicVoice = { id: string; text: string; name: string; themes: string[] };
export type PublicVoiceData = { voices: PublicVoice[]; themes: string[] };

const asText = (value: unknown) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "");

export function publicVoices(entries: unknown, themes: unknown): PublicVoiceData {
  const themeNames = new Map<string, string>();
  const themeCounts = new Map<string, number>();
  for (const theme of Array.isArray(themes) ? themes : []) {
    const id = asText(theme?.id), name = asText(theme?.name);
    if (id && name) themeNames.set(id, name);
  }
  const voices: PublicVoice[] = [];
  const seen = new Set<string>();
  for (const entry of Array.isArray(entries) ? entries : []) {
    const id = asText(entry?.id);
    let text = asText(entry?.text);
    const firstName = asText(entry?.first_name);
    const age = Number(entry?.age);
    if (!id || !text || seen.has(id)) continue;
    seen.add(id);
    if (entry?.question_id === "carnival_is" && !/^aalborg karneval er\b/iu.test(text)) text = `Aalborg Karneval er… ${text}`;
    const names = (Array.isArray(entry?.theme_ids) ? entry.theme_ids : [])
      .map((themeId: unknown) => themeNames.get(asText(themeId)))
      .filter((name: string | undefined): name is string => Boolean(name));
    for (const name of names) themeCounts.set(name, (themeCounts.get(name) ?? 0) + 1);
    const ageText = Number.isInteger(age) && age > 0 && age < 130 ? `, ${age} år` : "";
    voices.push({ id, text, name: (firstName || "Deltager") + ageText, themes: names });
  }
  const sortedThemes = [...themeCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "da"))
    .map(([name]) => name);
  return { voices, themes: sortedThemes };
}
