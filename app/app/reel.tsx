"use client";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./reel.module.css";
import { mix, TOPICS, type Material, type MixItem } from "@/lib/sjaelen-site/material";

type Look = "photoPanel" | "photoDark" | "photoRed" | "roed" | "bordeaux" | "creme" | "tone";
const VOICE_LOOKS: Look[] = ["photoDark", "bordeaux", "photoPanel", "creme", "photoRed", "tone", "photoDark", "roed", "creme", "photoPanel", "bordeaux", "photoRed"];
const KARNEVAL_LOOKS: Look[] = ["roed", "photoDark", "creme", "photoRed", "bordeaux"];
const PHOTO_LOOKS = new Set<Look>(["photoPanel", "photoDark", "photoRed"]);
const MAX_SLIDES = 500;
const STORE = "sjaelen-hjerter";
const SHOUTS: Record<number, string> = { 10: "Ti stemmer!", 25: "Nu er du karnevalist", 50: "Halvtreds! Bliv ved", 100: "Hundrede stemmer", 250: "Du kan ikke stoppe, vel?" };

type Saved = { kind: MixItem["kind"]; text: string; name: string; topic: MixItem["topic"] };
const likeKey = (item: Saved) => `${item.kind}:${item.text}`;
const topicLabel = (item: Saved) => (item.kind === "karneval" ? "Aalborg Karneval er…" : TOPICS.find(t => t.id === item.topic)?.label ?? "");
const sizeClass = (text: string) => (text.length < 80 ? styles.xl : text.length < 170 ? styles.lg : text.length < 290 ? styles.md : styles.sm);

// Vælger et look pr. kort i rækkefølge, så to kort i træk aldrig har samme look.
function assignLooks(items: MixItem[]) {
  const out: Look[] = [];
  let voice = 0;
  let karneval = 0;
  const next = (item: MixItem) => (item.kind === "karneval" ? KARNEVAL_LOOKS[karneval++ % KARNEVAL_LOOKS.length] : VOICE_LOOKS[voice++ % VOICE_LOOKS.length]);
  for (const item of items) {
    let look = next(item);
    if (look === out[out.length - 1]) look = next(item);
    out.push(look);
  }
  return out;
}

// Skalerer citatet (eller "Karneval er…"-teksten) ned i trin, til indholdet passer i kortet,
// og til det længste ord kan stå på én linje. Er et ord så langt, at teksten skulle under 65 % af
// sin størrelse, deles ordet i stedet med bindestreg efter danske orddelingsregler.
// Ord knækkes kun midt i, hvis intet andet hjælper.
const MIN_FONT = 16;
function fitSlide(slide: HTMLElement) {
  const content = slide.querySelector<HTMLElement>("[data-fit-box]");
  const text = slide.querySelector<HTMLElement>("[data-fit-text]");
  if (!content || !text) return;
  text.style.fontSize = "";
  text.style.overflowWrap = "normal";
  text.style.hyphens = "manual";
  const style = getComputedStyle(slide);
  const room = () => slide.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  const wordTooWide = () => text.scrollWidth > text.clientWidth + 1;
  const tooTall = () => content.offsetHeight > room();
  const start = parseFloat(getComputedStyle(text).fontSize);
  let size = start;
  const shrink = (floor: number, test: () => boolean) => {
    for (let step = 0; step < 60 && test() && size > floor; step++) {
      size = Math.max(floor, size * 0.95);
      text.style.fontSize = `${size}px`;
    }
  };
  shrink(Math.max(MIN_FONT, start * 0.65), () => tooTall() || wordTooWide());
  if (wordTooWide()) text.style.hyphens = "auto";
  shrink(MIN_FONT, () => tooTall() || wordTooWide());
  if (wordTooWide()) text.style.overflowWrap = "anywhere";
}

function Icon({ name }: { name: "heart" | "share" | "down" | "close" }) {
  const paths = {
    heart: "M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z",
    share: "M12 3v12M7.5 7.5 12 3l4.5 4.5M5 13v6.5h14V13",
    down: "M6 9.5 12 15.5 18 9.5",
    close: "M6 6l12 12M18 6 6 18",
  };
  return <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

export default function Reel({ initial, photos, fallback }: { initial: MixItem[]; photos: string[]; fallback: Material }) {
  const [items, setItems] = useState<MixItem[]>(initial);
  const [active, setActive] = useState(-1); // -1 = introkortet
  const [seen, setSeen] = useState(0);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [burst, setBurst] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const loading = useRef(false);
  const lastTap = useRef(0);
  const looks = useMemo(() => assignLooks(items), [items]);

  const flash = (text: string) => { setToast(text); window.setTimeout(() => setToast(null), 2200); };

  // Hjerter gemmes kun i telefonens egen browser. Intet sendes til serveren.
  useEffect(() => {
    try { const stored = JSON.parse(localStorage.getItem(STORE) ?? "[]"); if (Array.isArray(stored)) setSaved(stored); } catch { /* tom */ }
  }, []);
  const persist = (next: Saved[]) => { setSaved(next); try { localStorage.setItem(STORE, JSON.stringify(next.slice(0, 300))); } catch { /* fuld */ } };
  const isSaved = (item?: Saved) => !!item && saved.some(s => likeKey(s) === likeKey(item));

  const loadMore = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    let more: MixItem[];
    try {
      const response = await fetch("/api/sjaelen-af-karneval?kind=mix&n=12", { cache: "no-store" });
      if (!response.ok) throw new Error();
      more = (await response.json()).items;
    } catch {
      more = mix(fallback, 12);
    }
    setItems(list => [...list, ...more].slice(0, MAX_SLIDES));
    loading.current = false;
  }, [fallback]);

  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const index = Number((entry.target as HTMLElement).dataset.index);
        setActive(index);
        setSeen(value => {
          const next = Math.max(value, index + 1);
          if (next > value && SHOUTS[next]) flash(SHOUTS[next]);
          return next;
        });
      }
    }, { root, threshold: 0.6 });
    root.querySelectorAll("[data-index]").forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, [items.length]);

  useEffect(() => { if (active >= items.length - 4) void loadMore(); }, [active, items.length, loadMore]);

  // Gør teksten mindre, til kortets indhold passer under topbaren. Kører for nye kort og ved ny skærmstørrelse.
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const fitAll = (force: boolean) => {
      root.querySelectorAll<HTMLElement>("section[data-index]").forEach(slide => {
        if (!force && slide.dataset.fit) return;
        slide.dataset.fit = "1";
        fitSlide(slide);
      });
    };
    let cancelled = false;
    void document.fonts.ready.then(() => { if (!cancelled) fitAll(false); });
    const onResize = () => fitAll(true);
    window.addEventListener("resize", onResize);
    return () => { cancelled = true; window.removeEventListener("resize", onResize); };
  }, [items.length]);

  const current = active >= 0 ? items[active] : undefined;
  const like = (item: MixItem | undefined, onlyAdd = false) => {
    if (!item) return;
    const entry: Saved = { kind: item.kind, text: item.text, name: item.name, topic: item.topic };
    if (isSaved(entry)) { if (!onlyAdd) persist(saved.filter(s => likeKey(s) !== likeKey(entry))); else setBurst(value => value + 1); return; }
    persist([entry, ...saved]);
    setBurst(value => value + 1);
  };
  const tap = (item: MixItem) => {
    const now = Date.now();
    if (now - lastTap.current < 320) like(item, true);
    lastTap.current = now;
  };
  const share = async (item?: Saved) => {
    if (!item) return;
    const text = item.kind === "karneval" ? `Aalborg Karneval er… ${item.text}` : `“${item.text}”`;
    const payload = { title: "Sjælen af Aalborg Karneval", text: item.name ? `${text} – ${item.name}` : text, url: window.location.origin + window.location.pathname };
    try {
      if (navigator.share) await navigator.share(payload);
      else { await navigator.clipboard.writeText(`${payload.text}\n${payload.url}`); flash("Kopieret"); }
    } catch { /* deling afbrudt */ }
  };

  const activeLook: Look = active < 0 ? "roed" : looks[active] ?? "roed";
  const light = activeLook === "creme";
  const liked = isSaved(current);

  return (
    <div className={styles.app}>
      <header className={styles.top} data-light={light || undefined}>
        <img src={light ? "/ak/logo-primaer-bordeaux.svg" : "/ak/logo-primaer-creme.svg"} alt="Aalborg Karneval" className={styles.topLogo} />
        <div className={styles.topRight}>
          <span className={styles.seen} aria-live="polite">{seen} {seen === 1 ? "stemme" : "stemmer"}</span>
          <button type="button" className={styles.savedButton} onClick={() => setSheet(true)} aria-label={`Dine hjerter: ${saved.length}`}>
            <Icon name="heart" /><span>{saved.length}</span>
          </button>
        </div>
      </header>
      {toast && <p className={styles.toast} role="status">{toast}</p>}

      <div ref={scroller} className={styles.scroller}>
        <section className={`${styles.slide} ${styles.roed} ${styles.intro}`} data-index={-1}>
          <img src="/ak/bomaerke-creme.svg" alt="" className={styles.introMark} />
          <h1 className={styles.introTitle}>Sjælen af karneval</h1>
          <p className={styles.introText}>Tusindvis af ord fra karnevallets egne folk. Swipe op. Og bliv ved.</p>
          <span className={styles.hint} aria-hidden="true"><Icon name="down" /></span>
        </section>

        {items.map((item, index) => {
          const look = looks[index];
          const photo = PHOTO_LOOKS.has(look) && photos.length > 0;
          const shout = item.kind === "voice" && item.text.length < 70 && (look === "roed" || look === "bordeaux" || look === "tone" || look === "photoDark");
          return (
            <section key={`${index}-${item.id}`} data-index={index} className={`${styles.slide} ${styles[look]}`} onClick={() => tap(item)} aria-roledescription="kort" aria-label={`${index + 1}: ${topicLabel(item)}`}>
              {photo && <Image src={photos[index % photos.length]} alt="" fill sizes="(max-width: 480px) 100vw, 480px" className={styles.photoImg} priority={index < 2} />}
              {photo && look !== "photoPanel" && <span className={styles.filter} aria-hidden="true" />}
              <div className={item.kind === "karneval" ? styles.karneval : styles.body} data-fit-box>
                {item.kind === "karneval" ? (
                  <>
                    <p className={styles.karnevalLead}>Aalborg Karneval er…</p>
                    <p className={item.text.length <= 26 ? styles.karnevalShout : styles.karnevalSentence} data-fit-text>{item.text}</p>
                  </>
                ) : (
                  <>
                    <span className={styles.topic}>{topicLabel(item)}</span>
                    <blockquote className={`${styles.quote} ${shout ? styles.shout : sizeClass(item.text)}`} data-fit-text>{item.text}</blockquote>
                  </>
                )}
                {item.name && <p className={styles.name}>{item.name}</p>}
              </div>
              {burst > 0 && index === active && <img key={burst} src="/ak/bomaerke-creme.svg" alt="" className={styles.burst} />}
            </section>
          );
        })}
      </div>

      {current && (
        <div className={styles.rail} data-light={light || undefined} data-look={activeLook}>
          <button type="button" className={styles.railButton} aria-pressed={liked} aria-label={liked ? "Fjern hjerte" : "Giv et hjerte"} onClick={() => like(current)}>
            <span className={liked ? styles.liked : undefined}><Icon name="heart" /></span>
          </button>
          <button type="button" className={styles.railButton} aria-label="Del" onClick={() => void share(current)}><Icon name="share" /></button>
        </div>
      )}

      {sheet && (
        <div className={styles.sheet} role="dialog" aria-modal="true" aria-label="Dine hjerter">
          <div className={styles.sheetHead}>
            <h2 className={styles.sheetTitle}>Dine hjerter</h2>
            <button type="button" className={styles.sheetClose} onClick={() => setSheet(false)} aria-label="Luk"><Icon name="close" /></button>
          </div>
          <p className={styles.sheetNote}>Gemt her på din telefon. Ingen andre kan se dem.</p>
          {saved.length === 0 ? (
            <p className={styles.sheetEmpty}>Giv et hjerte til de stemmer, du vil huske. Tryk på hjertet, eller dobbelttryk på kortet.</p>
          ) : (
            <ul className={styles.sheetList}>
              {saved.map(item => (
                <li key={likeKey(item)}>
                  <p className={styles.sheetQuote}>{item.kind === "karneval" ? `Aalborg Karneval er… ${item.text}` : item.text}</p>
                  <div className={styles.sheetRow}>
                    <span>{item.name}</span>
                    <span className={styles.sheetActions}>
                      <button type="button" onClick={() => void share(item)}>Del</button>
                      <button type="button" onClick={() => persist(saved.filter(s => likeKey(s) !== likeKey(item)))}>Fjern</button>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
