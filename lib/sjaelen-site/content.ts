// Indhold til den offentlige side /sjaelen-af-karneval.
// Stemmerne og "Karneval er…" hentes live fra databasen. Listerne her bruges kun,
// hvis databasen ikke svarer: citater fra citatbanken, let forkortede.
import type { MaterialItem } from "./material";

type FallbackVoice = { id: string; text: string; name: string; context?: string; themes: string[] };

const fallback: FallbackVoice[] = [
  {
    id: "sandra",
    text: "Min kæreste og jeg mødte hinanden for første gang til karneval i 2023. Vi er flyttet i rækkehus, har bil og to katte. Alt sammen på grund af ét arrangement.",
    name: "Sandra, 20 år",
    themes: ["Kærlighed"],
  },
  {
    id: "mathilde",
    text: "En pige kom hen og ville bare fortælle mig, at jeg var dejlig og godt måtte fylde mere i verden.",
    name: "Mathilde, 23 år",
    themes: ["Kærlighed", "Frihed"],
  },
  {
    id: "bjoern",
    text: "Jeg er Napoleon. Kan du ikke se det? Han var en fransk sherif eller sådan noget.",
    name: "Bjørn, 6 år",
    context: "Børnekarneval",
    themes: ["Børnekarneval"],
  },
  {
    id: "malou",
    text: "Til karneval er alle på lige fod. Når man er klædt ud, er der ikke noget, der viser ens status. Her er alle lige, med hvert sit unikke kostume.",
    name: "Malou, 23 år",
    themes: ["Frihed", "Fællesskab"],
  },
  {
    id: "julie",
    text: "Iklædt lånte spejderuniformer spiste vi sandwich med en gruppe fremmede på en græsplæne. Den halve time var de vores bedste venner.",
    name: "Julie, 32 år",
    themes: ["Fællesskab"],
  },
  {
    id: "mette",
    text: "Den mest fantastiske fest, hvor man ironisk nok kan klæde sig ud og samtidig være sig selv 100 %.",
    name: "Mette, 38 år",
    themes: ["Frihed"],
  },
  {
    id: "johanne",
    text: "Det sjoveste er at se på det sjove tøj. Der var nogen voksne i meget flotte kjoler. Sådan en vil jeg rigtig gerne have.",
    name: "Johanne, 8 år",
    context: "Børnekarneval",
    themes: ["Børnekarneval"],
  },
  {
    id: "birthe",
    text: "Det vrimler med søde unge mennesker, der bare er glade. Alle er glade, når der er karneval. Den dag glemmer man forskellene.",
    name: "Birthe Johannesen, 75 år",
    context: "Karnevalsveteran",
    themes: ["Fællesskab"],
  },
];

export const fallbackVoices: MaterialItem[] = fallback.map(({ id, text, name, context }) => ({ id, text, name: context ? `${name} · ${context}` : name, topic: "citat" }));

export const heroPhoto = {
  src: "/billeder/54544973470_ecb2d2e3c2_k.jpg",
  alt: "Kvinde råber af glæde fra en tribune under karnevalsparaden",
  label: "Karnevalsparaden",
};

export const photoRow = [
  { src: "/billeder/54544630346_50beefa862_k.jpg", alt: "Smilende karnevalist i paraden", label: "Paraden" },
  { src: "/billeder/55294814841_c655854eda_k.jpg", alt: "Sambadanser i røde fjer", label: "Kildeparken" },
  { src: "/billeder/55295058904_b5a82108bb_k.jpg", alt: "To kvinder danser på gaden", label: "Gløden" },
];

export const chapters = [
  {
    id: "kernefortaellingen",
    title: "Kernefortællingen",
    lead: "Hvad Aalborg Karneval er, og hvorfor det betyder noget for byen. Skrevet ud fra stemmerne.",
  },
  {
    id: "historien",
    title: "Historien om Aalborg Karneval",
    lead: "Fra de første optog til i dag, fortalt af dem, der var med.",
  },
];

// Korte udtryk hentet fra citater i citatbanken (fallback til "Karneval er…"). Vises uden afsender.
export const carnivalIs = [
  "indbegrebet af livsglæde",
  "en kæmpe hyldest til livet",
  "et helt liv på én dag",
  "kærlighed i luften",
  "knib-mig-i-armen-følelser",
  "alle på lige fod",
];

export const fallbackCarnival: MaterialItem[] = carnivalIs.map((text, index) => ({ id: `f${index}`, text, name: "", topic: "citat" }));

// Eksempler på foto-, video- og faktakort. Vises kun uden for produktion (preview og lokalt),
// og kun så længe der ikke er lagt rigtige fotos, videoer eller fakta ind i Sjælen.
export const showDemoMedia = () => process.env.VERCEL_ENV !== "production";

export function demoMedia() {
  return {
    photos: [
      { id: "demo1", url: "/billeder/54544973470_ecb2d2e3c2_k.jpg", caption: "Eksempel: Tribunen koger, da paraden kommer forbi.", alt: "Kvinde råber af glæde fra en tribune under karnevalsparaden", credit: "" },
      { id: "demo2", url: "/billeder/55294814841_c655854eda_k.jpg", caption: "Eksempel: Røde fjer i Kildeparken.", alt: "Sambadanser i røde fjer", credit: "" },
      { id: "demo3", url: "/billeder/55295058904_b5a82108bb_k.jpg", caption: "", alt: "To kvinder danser på gaden", credit: "" },
    ],
    // Mux' eget offentlige testklip, så videokortet kan ses før der er uploadet rigtige videoer.
    videos: [{ id: "demo-video", playbackId: "EcHgOK9coz5K4rjSwOkoE7Y7O01201YMIC200RI6lNxnhs" }],
    facts: [
      { id: "demo-f1", text: "Eksempel: Det første Karneval i Aalborg fandt sted i 1983. Her deltog ca. 5.000.", source: "Eksempel på kilde" },
      { id: "demo-f2", text: "Eksempel: Et faktum kan også stå helt uden kilde.", source: "" },
    ],
  };
}
