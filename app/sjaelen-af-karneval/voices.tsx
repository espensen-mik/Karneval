"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./site.module.css";
import { TOPICS, type MaterialItem, type Topic } from "@/lib/sjaelen-site/material";

const MILESTONES: Record<number, string> = {
  5: "Du er i gang",
  10: "Ti stemmer! Klæd dig ud",
  25: "Nu er du karnevalist",
  50: "Halvtreds! Dans videre",
  100: "Hundrede! Du er karnevalskonge",
  250: "Du kan ikke stoppe, vel?",
};
const topicLabel = (topic: Topic) => TOPICS.find(item => item.id === topic)?.label ?? "";
const fmt = (value: number) => value.toLocaleString("da-DK");

export default function Voices({ initial, total, fallback }: { initial: MaterialItem[]; total: number; fallback: MaterialItem[] }) {
  const [topic, setTopic] = useState<Topic | "alle">("alle");
  const [current, setCurrent] = useState<MaterialItem | null>(initial[0] ?? fallback[0] ?? null);
  const [count, setCount] = useState(1);
  const [poolSize, setPoolSize] = useState(total);
  const [banner, setBanner] = useState<string | null>(null);
  const [history, setHistory] = useState<MaterialItem[]>([]);
  const queue = useRef<MaterialItem[]>(initial.slice(1));
  const seen = useRef(new Set<string>(initial[0] ? [initial[0].id] : []));
  const loading = useRef<Promise<void> | null>(null);
  const topicRef = useRef(topic);

  const refill = useCallback(() => {
    loading.current ??= (async () => {
      try {
        const wanted = topicRef.current;
        const query = new URLSearchParams({ n: "16", ...(wanted === "alle" ? {} : { topic: wanted }) });
        const response = await fetch(`/api/sjaelen-af-karneval?${query}`, { cache: "no-store" });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (wanted !== topicRef.current) return;
        if (typeof data.total === "number") setPoolSize(data.total);
        const fresh = (data.items as MaterialItem[]).filter(item => !seen.current.has(item.id) && !queue.current.some(q => q.id === item.id));
        if (!fresh.length && seen.current.size >= data.total) seen.current.clear();
        queue.current.push(...fresh);
      } catch {
        if (!queue.current.length) queue.current.push(...fallback.filter(item => item.id !== current?.id));
      } finally {
        loading.current = null;
      }
    })();
    return loading.current;
  }, [fallback, current]);

  useEffect(() => { if (queue.current.length < 4) void refill(); }, [refill]);

  const next = async () => {
    if (!queue.current.length) await refill();
    const item = queue.current.shift();
    if (!item) return;
    if (current) setHistory(list => [current, ...list].slice(0, 20));
    seen.current.add(item.id);
    setCurrent(item);
    const reached = count + 1;
    setCount(reached);
    if (MILESTONES[reached]) { setBanner(MILESTONES[reached]); window.setTimeout(() => setBanner(null), 2600); }
    if (queue.current.length < 4) void refill();
  };

  const back = () => {
    const [previous, ...rest] = history;
    if (!previous) return;
    if (current) queue.current.unshift(current);
    setHistory(rest);
    setCurrent(previous);
  };

  const pick = async (value: Topic | "alle") => {
    if (value === topicRef.current) return;
    topicRef.current = value;
    setTopic(value);
    queue.current = [];
    await refill();
    void next();
  };

  return (
    <section id="stemmer" className={styles.voices} aria-labelledby="stemmer-titel">
      <div className={styles.voicesIntro}>
        <h2 id="stemmer-titel" className={styles.display}>Stemmerne</h2>
        <p>{poolSize > 50 ? `${fmt(poolSize)} udtalelser fra karnevallets egne folk.` : "Udtalelser fra karnevallets egne folk."} Træk en ny. Og en ny. Og en ny.</p>
        <div className={styles.chips} role="group" aria-label="Vælg emne">
          {[{ id: "alle" as const, label: "Alle" }, ...TOPICS].map(item => (
            <button key={item.id} type="button" className={styles.chip} aria-pressed={topic === item.id} onClick={() => void pick(item.id)}>{item.label}</button>
          ))}
        </div>
        <div className={styles.counter} aria-live="polite">
          <span className={styles.counterNumber}>{fmt(count)}</span>
          <span>{count === 1 ? "stemme mødt" : "stemmer mødt"}</span>
        </div>
      </div>

      <div className={styles.deckArea}>
        {banner && <p className={styles.milestone} role="status">{banner}</p>}
        <div className={styles.deck}>
          <span className={styles.deckBack} aria-hidden="true" />
          <span className={styles.deckBack2} aria-hidden="true" />
          {current && (
            <figure key={current.id} className={styles.card} aria-live="polite">
              <span className={styles.cardTopic}>{topicLabel(current.topic)}</span>
              <blockquote>“{current.text}”</blockquote>
              <figcaption>{current.name}</figcaption>
            </figure>
          )}
        </div>
        <div className={styles.deckActions}>
          <button type="button" className={styles.bigButton} onClick={() => void next()}>Ny stemme</button>
          <button type="button" className={styles.textButton} onClick={back} disabled={!history.length}>Forrige</button>
        </div>
      </div>
    </section>
  );
}
