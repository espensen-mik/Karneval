// Offentligt materiale til /sjaelen-af-karneval. Rene funktioner, så de kan testes.
// Kilder: spørgeskemasvar med publiceringsaccept (fornavn og alder) og godkendte citater fra citatbanken.

export type Topic = "invitation" | "difference" | "traditions" | "memory" | "community" | "citat";
export type MaterialItem = { id: string; text: string; name: string; topic: Topic };
export type Material = { voices: MaterialItem[]; carnival: MaterialItem[] };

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

const personName = (firstName: unknown, age: unknown) => {
  const name = clean(firstName).split(" ")[0] || "Deltager";
  const years = Number(age);
  return Number.isInteger(years) && years > 0 && years < 130 ? `${name}, ${years} år` : name;
};

export function buildMaterial(responses: unknown, quotes: unknown): Material {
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
    const text = voiceText(clean(quote?.quote_text).replace(/^["“”]+|["“”]+$/gu, ""));
    if (!text) continue;
    const title = clean(quote?.person_title);
    const name = clean(quote?.person_name) + (title && !/spørgeskema/i.test(title) ? ` · ${title}` : "");
    voices.push({ id: `v${voices.length}`, text, name: name || "Karnevalist", topic: "citat" });
  }
  return { voices, carnival };
}

// Kurateret materiale: rækker fra read_soul_voices (Udvalgte stemmer) laves om til samme form som svar.
export function curatedMaterial(voiceEntries: unknown, quotes: unknown): Material {
  const responses = (Array.isArray(voiceEntries) ? voiceEntries : []).map(entry => ({
    first_name: entry?.first_name,
    age: entry?.age,
    publication_permission: true,
    answers: typeof entry?.question_id === "string" ? { [entry.question_id]: [entry.text] } : {},
  }));
  return buildMaterial(responses, quotes);
}

export type MixItem = MaterialItem & { kind: "voice" | "karneval" };

// En blanding til reel-appen: cirka hver fjerde er et "Karneval er…"-udsagn.
export function mix(material: Material, count: number, random: () => number = Math.random): MixItem[] {
  const karnevalCount = material.carnival.length ? Math.max(1, Math.round(count / 4)) : 0;
  const voices = sample(material.voices, count - karnevalCount, random).map(item => ({ ...item, kind: "voice" as const }));
  const karneval = sample(material.carnival, karnevalCount, random).map(item => ({ ...item, kind: "karneval" as const }));
  const out: MixItem[] = [...voices];
  karneval.forEach((item, index) => out.splice(Math.min(out.length, 2 + index * 4), 0, item));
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
