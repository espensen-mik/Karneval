"use client";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./reel.module.css";
import { FILTERS, mix, TOPICS, type Filter, type Material, type MixItem } from "@/lib/sjaelen-site/material";

type Look = "photoPanel" | "photoDark" | "photoRed" | "roed" | "bordeaux" | "creme" | "tone";
const VOICE_LOOKS: Look[] = ["photoDark", "bordeaux", "photoPanel", "creme", "photoRed", "tone", "photoDark", "roed", "creme", "photoPanel", "bordeaux", "photoRed"];
const KARNEVAL_LOOKS: Look[] = ["roed", "photoDark", "creme", "photoRed", "bordeaux"];
const FACT_LOOKS: Look[] = ["creme", "roed", "bordeaux", "tone"];
const PHOTO_LOOKS = new Set<Look>(["photoPanel", "photoDark", "photoRed"]);
const MAX_SLIDES = 500;
const STORE = "sjaelen-hjerter";
const SHOUTS: Record<number, string> = { 10: "Ti stemmer!", 25: "Nu er du karnevalist", 50: "Halvtreds! Bliv ved", 100: "Hundrede stemmer", 250: "Du kan ikke stoppe, vel?" };

type Saved = { kind: MixItem["kind"]; text: string; name: string; topic: MixItem["topic"]; image?: string; playbackId?: string; source?: string };
const likeKey = (item: Saved) => `${item.kind}:${item.kind === "photo" ? item.image : item.kind === "video" ? item.playbackId : item.text}`;
const topicLabel = (item: Saved) => {
  if (item.kind === "karneval") return "Aalborg Karneval er…";
  if (item.kind === "photo") return "Billede";
  if (item.kind === "video") return "Video";
  if (item.kind === "fact") return "Fakta";
  return TOPICS.find(t => t.id === item.topic)?.label ?? "";
};
const muxPoster = (playbackId: string) => `https://image.mux.com/${playbackId}/thumbnail.webp?width=720&time=1`;
type Available = { billeder: boolean; video: boolean; fakta: boolean };
const sizeClass = (text: string) => (text.length < 80 ? styles.xl : text.length < 170 ? styles.lg : text.length < 290 ? styles.md : styles.sm);

// Vælger et look pr. kort i rækkefølge, så to kort i træk aldrig har samme look.
function assignLooks(items: MixItem[]) {
  const out: Look[] = [];
  let voice = 0;
  let karneval = 0;
  let fact = 0;
  const next = (item: MixItem) => (item.kind === "karneval" ? KARNEVAL_LOOKS[karneval++ % KARNEVAL_LOOKS.length] : item.kind === "fact" ? FACT_LOOKS[fact++ % FACT_LOOKS.length] : VOICE_LOOKS[voice++ % VOICE_LOOKS.length]);
  for (const item of items) {
    // Fotos og videoer fylder hele kortet; et citat med eget foto vises over fotoet.
    if (item.kind === "photo" || item.kind === "video") { out.push("bordeaux"); continue; }
    if (item.photo) { out.push(item.kind === "karneval" ? "photoDark" : "photoPanel"); continue; }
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

type IconName = "heart" | "share" | "down" | "close" | "alle" | "citater" | "billeder" | "video" | "fakta" | "sound" | "muted";
function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, string> = {
    heart: "M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z",
    share: "M12 3v12M7.5 7.5 12 3l4.5 4.5M5 13v6.5h14V13",
    down: "M6 9.5 12 15.5 18 9.5",
    close: "M6 6l12 12M18 6 6 18",
    alle: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    citater: "M5 18c2-1.5 3-3.5 3-6V7H4v5h3M14 18c2-1.5 3-3.5 3-6V7h-4v5h3",
    billeder: "M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.5h.01",
    video: "M4 6h11v12H4zM15 10.5l5-3v9l-5-3",
    fakta: "M12 8h.01M11 11h1v6h1M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
    sound: "M4 9.5h4l5-4v13l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12",
    muted: "M4 9.5h4l5-4v13l-5-4H4zM16 9.5l5 5M21 9.5l-5 5",
  };
  return <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

// Billed- eller videotekst nederst på kortet, som i reels.
function Caption({ item }: { item: MixItem }) {
  if (!item.text && !item.name) return null;
  return (
    <div className={styles.caption}>
      {item.text && <p>{item.text}</p>}
      {item.name && <span>{item.kind === "video" ? "Video" : "Foto"}: {item.name}</span>}
    </div>
  );
}

// Video fra Mux. Safari afspiller HLS selv; andre browsere får hls.js, som først hentes, når der er en video.
// Afspiller kun det aktive kort. Afspilning forsøges igen, når kilden er klar,
// og falder tilbage til lydløs, hvis telefonen ikke må afspille med lyd uden et tryk.
// Hvis telefonen helt blokerer (fx strømsparetilstand), vises en afspil-knap.
function MuxVideo({ playbackId, active, muted, onForcedMute }: { playbackId: string; active: boolean; muted: boolean; onForcedMute: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const activeRef = useRef(active);
  const [blocked, setBlocked] = useState(false);
  activeRef.current = active;

  const tryPlay = useCallback(() => {
    const video = ref.current;
    if (!video || !activeRef.current || !video.paused) return;
    video.play().then(() => setBlocked(false)).catch((error: DOMException) => {
      if (!activeRef.current) return; // scrollet videre i mellemtiden
      if (error?.name === "NotAllowedError" && !video.muted) {
        video.muted = true;
        onForcedMute();
        video.play().then(() => setBlocked(false)).catch(() => setBlocked(true));
      } else if (error?.name === "NotAllowedError") setBlocked(true);
      // Andre fejl (kilden ikke klar endnu, afbrudt af pause) prøves igen ved canplay.
    });
  }, [onForcedMute]);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const src = `https://stream.mux.com/${playbackId}.m3u8`;
    let hls: { destroy(): void } | null = null;
    let cancelled = false;
    video.addEventListener("canplay", tryPlay);
    if (video.canPlayType("application/vnd.apple.mpegurl")) { video.src = src; tryPlay(); }
    else void import("hls.js").then(({ default: Hls }) => {
      if (cancelled || !Hls.isSupported()) return;
      const player = new Hls({ capLevelToPlayerSize: true });
      player.loadSource(src);
      player.attachMedia(video);
      hls = player;
      tryPlay();
    });
    return () => { cancelled = true; video.removeEventListener("canplay", tryPlay); hls?.destroy(); };
  }, [playbackId, tryPlay]);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (active) tryPlay();
    else { video.pause(); setBlocked(false); }
  }, [active, tryPlay]);

  useEffect(() => { if (ref.current) ref.current.muted = muted; }, [muted]);

  return (
    <>
      <video ref={ref} className={styles.video} poster={muxPoster(playbackId)} muted={muted} loop playsInline preload="metadata" aria-label="Video fra Aalborg Karneval" />
      {blocked && active && (
        <button type="button" className={styles.playButton} aria-label="Afspil video" onClick={event => { event.stopPropagation(); setBlocked(false); void ref.current?.play().catch(() => setBlocked(true)); }}>
          <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true" fill="currentColor"><path d="M8 5.5v13l11-6.5z" /></svg>
        </button>
      )}
    </>
  );
}

export default function Reel({ initial, photos, fallback, available }: { initial: MixItem[]; photos: string[]; fallback: Material; available: Available }) {
  const [items, setItems] = useState<MixItem[]>(initial);
  const [filter, setFilter] = useState<Filter>("alle");
  const [generation, setGeneration] = useState(0);
  const [muted, setMuted] = useState(true);
  const forceMute = useCallback(() => setMuted(true), []);
  const filterRef = useRef<Filter>("alle");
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

  const fetchMix = useCallback(async (wanted: Filter) => {
    try {
      const response = await fetch(`/api/sjaelen-af-karneval?kind=mix&n=12&filter=${wanted}`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      return (await response.json()).items as MixItem[];
    } catch {
      return mix(fallback, 12, Math.random, wanted);
    }
  }, [fallback]);

  const loadMore = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    const wanted = filterRef.current;
    const more = await fetchMix(wanted);
    if (filterRef.current === wanted) setItems(list => [...list, ...more].slice(0, MAX_SLIDES));
    loading.current = false;
  }, [fetchMix]);

  // Skift filter: listen starter forfra med kun den valgte slags kort.
  const choose = async (next: Filter) => {
    if (next === filterRef.current) { scroller.current?.querySelector<HTMLElement>('section[data-index="0"]')?.scrollIntoView({ behavior: "smooth" }); return; }
    filterRef.current = next;
    setFilter(next);
    const fresh = await fetchMix(next);
    if (filterRef.current !== next) return;
    setItems(fresh);
    setGeneration(value => value + 1);
    setActive(fresh.length ? 0 : -1);
    requestAnimationFrame(() => scroller.current?.querySelector<HTMLElement>('section[data-index="0"]')?.scrollIntoView());
  };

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
  }, [items.length, generation]);

  useEffect(() => { if (items.length && active >= items.length - 4) void loadMore(); }, [active, items.length, loadMore]);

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
  }, [items.length, generation]);

  const current = active >= 0 ? items[active] : undefined;
  const like = (item: MixItem | undefined, onlyAdd = false) => {
    if (!item) return;
    const entry: Saved = { kind: item.kind, text: item.text, name: item.name, topic: item.topic, image: item.image ?? item.photo, playbackId: item.playbackId, source: item.source };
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
    const text = item.kind === "karneval" ? `Aalborg Karneval er… ${item.text}`
      : item.kind === "fact" ? item.text
      : item.kind === "photo" ? item.text || "Et billede fra Aalborg Karneval"
      : item.kind === "video" ? item.text || "En video fra Aalborg Karneval"
      : `“${item.text}”`;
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
      <header className={styles.top} data-light={light || undefined} data-media={current?.kind === "photo" || current?.kind === "video" || undefined}>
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

        {items.length === 0 && (
          <section className={`${styles.slide} ${styles.bordeaux}`} data-index={0}>
            <p className={styles.empty}>Her er ikke noget endnu. Prøv et andet filter.</p>
          </section>
        )}

        {items.map((item, index) => {
          const look = looks[index];
          const key = `${generation}-${index}-${item.id}`;
          if (item.kind === "photo" && item.image) {
            return (
              <section key={key} data-index={index} className={`${styles.slide} ${styles.media}`} onClick={() => tap(item)} aria-roledescription="kort" aria-label={`${index + 1}: Billede`}>
                {/* Fotos er skaleret ned ved upload, så de vises direkte uden billedoptimering. */}
                <img src={item.image} alt={item.alt || item.text} className={styles.mediaImg} loading={index < 2 ? "eager" : "lazy"} decoding="async" />
                <Caption item={item} />
                {burst > 0 && index === active && <img key={burst} src="/ak/bomaerke-creme.svg" alt="" className={styles.burst} />}
              </section>
            );
          }
          if (item.kind === "video" && item.playbackId) {
            const near = Math.abs(index - active) <= 1;
            return (
              <section key={key} data-index={index} className={`${styles.slide} ${styles.media}`} onClick={() => tap(item)} aria-roledescription="kort" aria-label={`${index + 1}: Video`}>
                {near ? <MuxVideo playbackId={item.playbackId} active={index === active} muted={muted} onForcedMute={forceMute} /> : <img src={muxPoster(item.playbackId)} alt="" className={styles.mediaImg} loading="lazy" />}
                <Caption item={item} />
                {burst > 0 && index === active && <img key={burst} src="/ak/bomaerke-creme.svg" alt="" className={styles.burst} />}
              </section>
            );
          }
          const ownPhoto = item.photo;
          const photo = PHOTO_LOOKS.has(look) && (!!ownPhoto || photos.length > 0);
          const shout = item.kind === "voice" && item.text.length < 70 && (look === "roed" || look === "bordeaux" || look === "tone" || look === "photoDark");
          return (
            <section key={key} data-index={index} className={`${styles.slide} ${styles[look]}`} onClick={() => tap(item)} aria-roledescription="kort" aria-label={`${index + 1}: ${topicLabel(item)}`}>
              {photo && (ownPhoto
                ? <img src={ownPhoto} alt="" className={`${styles.photoImg} ${styles.ownPhoto}`} loading={index < 2 ? "eager" : "lazy"} />
                : <Image src={photos[index % photos.length]} alt="" fill sizes="(max-width: 480px) 100vw, 480px" className={styles.photoImg} priority={index < 2} />)}
              {photo && look !== "photoPanel" && <span className={styles.filter} aria-hidden="true" />}
              <div className={item.kind === "karneval" ? styles.karneval : styles.body} data-fit-box>
                {item.kind === "karneval" ? (
                  <>
                    <p className={styles.karnevalLead}>Aalborg Karneval er…</p>
                    <p className={item.text.length <= 26 ? styles.karnevalShout : styles.karnevalSentence} data-fit-text>{item.text}</p>
                  </>
                ) : item.kind === "fact" ? (
                  <>
                    <span className={styles.topic}>Fakta</span>
                    <p className={`${styles.fact} ${sizeClass(item.text)}`} data-fit-text>{item.text}</p>
                  </>
                ) : (
                  <>
                    <span className={styles.topic}>{topicLabel(item)}</span>
                    <blockquote className={`${styles.quote} ${shout ? styles.shout : sizeClass(item.text)}`} data-fit-text>{item.text}</blockquote>
                  </>
                )}
                {item.name && <p className={styles.name}>{item.name}</p>}
                {item.kind === "fact" && item.source && <p className={styles.source}>Kilde: {item.source}</p>}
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
          {current.kind === "video" && (
            <button type="button" className={styles.railButton} aria-pressed={!muted} aria-label={muted ? "Slå lyd til" : "Slå lyd fra"} onClick={() => setMuted(value => !value)}><Icon name={muted ? "muted" : "sound"} /></button>
          )}
        </div>
      )}

      <nav className={styles.filters} aria-label="Vis kun">
        {FILTERS.filter(item => item.id === "alle" || item.id === "citater" || available[item.id]).map(item => (
          <button key={item.id} type="button" className={styles.filterButton} aria-pressed={filter === item.id} aria-label={item.label} title={item.label} onClick={() => void choose(item.id)}>
            <Icon name={item.id} />
          </button>
        ))}
      </nav>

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
                  {item.image && <img src={item.image} alt="" className={styles.sheetImage} loading="lazy" />}
                  {item.kind === "video" && item.playbackId && <img src={muxPoster(item.playbackId)} alt="Video" className={styles.sheetImage} loading="lazy" />}
                  {item.text && <p className={styles.sheetQuote}>{item.kind === "karneval" ? `Aalborg Karneval er… ${item.text}` : item.text}</p>}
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
