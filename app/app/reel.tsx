"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./reel.module.css";
import { mix, TOPICS, type Material, type MixItem } from "@/lib/sjaelen-site/material";

type Look = "photo" | "roed" | "bordeaux" | "creme" | "tone";
const VOICE_LOOKS: Look[] = ["photo", "bordeaux", "creme", "photo", "tone", "bordeaux", "photo", "creme"];
const MAX_SLIDES = 500;
const topicLabel = (item: MixItem) => item.kind === "karneval" ? "Aalborg Karneval er…" : TOPICS.find(t => t.id === item.topic)?.label ?? "";
const sizeClass = (text: string) => text.length < 80 ? styles.xl : text.length < 170 ? styles.lg : text.length < 290 ? styles.md : styles.sm;
const SHOUTS: Record<number, string> = { 10: "Ti stemmer!", 25: "Nu er du karnevalist", 50: "Halvtreds! Bliv ved", 100: "Hundrede stemmer", 250: "Du kan ikke stoppe, vel?" };

function Icon({ name }: { name: "heart" | "share" | "down" }) {
  const paths = {
    heart: "M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z",
    share: "M12 3v12M7.5 7.5 12 3l4.5 4.5M5 13v6.5h14V13",
    down: "M6 9.5 12 15.5 18 9.5",
  };
  return <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

export default function Reel({ initial, photos, fallback }: { initial: MixItem[]; photos: string[]; fallback: Material }) {
  const [items, setItems] = useState<MixItem[]>(initial);
  const [active, setActive] = useState(-1); // -1 = introkortet
  const [seen, setSeen] = useState(0);
  const [likes, setLikes] = useState<Set<string>>(new Set());
  const [burst, setBurst] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const loading = useRef(false);
  const lastTap = useRef(0);

  const flash = (text: string) => { setToast(text); window.setTimeout(() => setToast(null), 2200); };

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

  const keyOf = (item: MixItem, index: number) => `${index}-${item.id}`;
  const like = (key: string, force = false) => {
    setLikes(set => {
      const next = new Set(set);
      if (next.has(key) && !force) next.delete(key); else next.add(key);
      return next;
    });
    setBurst(key);
    window.setTimeout(() => setBurst(current => (current === key ? null : current)), 700);
  };
  const tap = (key: string) => {
    const now = Date.now();
    if (now - lastTap.current < 320) like(key, true);
    lastTap.current = now;
  };
  const share = async (item: MixItem) => {
    const text = item.kind === "karneval" ? `Aalborg Karneval er… ${item.text}` : `“${item.text}”`;
    const payload = { title: "Sjælen af Aalborg Karneval", text: `${text} – ${item.name}`, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(payload);
      else { await navigator.clipboard.writeText(`${payload.text}\n${payload.url}`); flash("Kopieret"); }
    } catch { /* deling afbrudt */ }
  };
  const look = (item: MixItem, index: number): Look => (item.kind === "karneval" ? "roed" : VOICE_LOOKS[index % VOICE_LOOKS.length]);
  const activeLook = active < 0 ? "roed" : look(items[active] ?? items[0], active);

  return (
    <div className={styles.app}>
      <header className={styles.top} data-light={activeLook === "creme" || undefined}>
        <img src={activeLook === "creme" ? "/ak/logo-primaer-bordeaux.svg" : "/ak/logo-primaer-creme.svg"} alt="Aalborg Karneval" className={styles.topLogo} />
        <span className={styles.seen} aria-live="polite">{seen} {seen === 1 ? "stemme" : "stemmer"}</span>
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
          const key = keyOf(item, index);
          const kind = look(item, index);
          const liked = likes.has(key);
          return (
            <section key={key} data-index={index} className={`${styles.slide} ${styles[kind]}`} onClick={() => tap(key)} aria-roledescription="kort" aria-label={`${index + 1}: ${topicLabel(item)}`}>
              {kind === "photo" && photos.length > 0 && (
                <Image src={photos[index % photos.length]} alt="" fill sizes="(max-width: 480px) 100vw, 480px" className={styles.photoImg} priority={index < 2} />
              )}
              <div className={item.kind === "karneval" ? styles.karneval : styles.body}>
                {item.kind === "karneval" ? (
                  <>
                    <p className={styles.karnevalLead}>Aalborg Karneval er…</p>
                    <p className={item.text.length <= 26 ? styles.karnevalShout : styles.karnevalSentence}>{item.text}</p>
                  </>
                ) : (
                  <>
                    <span className={styles.topic}>{topicLabel(item)}</span>
                    <blockquote className={`${styles.quote} ${sizeClass(item.text)}`}>{item.text}</blockquote>
                  </>
                )}
                <p className={styles.name}>{item.name}</p>
              </div>
              <div className={styles.rail} onClick={event => event.stopPropagation()}>
                <button type="button" className={styles.railButton} aria-pressed={liked} aria-label={liked ? "Fjern hjerte" : "Giv et hjerte"} onClick={() => like(key)}>
                  <span className={liked ? styles.liked : undefined}><Icon name="heart" /></span>
                </button>
                <button type="button" className={styles.railButton} aria-label="Del" onClick={() => void share(item)}><Icon name="share" /></button>
              </div>
              {burst === key && <img src="/ak/bomaerke-creme.svg" alt="" className={styles.burst} />}
            </section>
          );
        })}
      </div>
    </div>
  );
}
