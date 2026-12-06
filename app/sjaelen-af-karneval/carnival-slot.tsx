"use client";
import { useRef, useState } from "react";
import styles from "./site.module.css";
import type { MaterialItem } from "@/lib/sjaelen-site/material";

const ROW = 104; // px pr. linje i hjulet, skal matche .reelRow i CSS
const SPIN_MS = 1900;

export default function CarnivalSlot({ initial, total, fallback }: { initial: MaterialItem[]; total: number; fallback: MaterialItem[] }) {
  const start = initial[0] ?? fallback[0];
  const [reel, setReel] = useState<MaterialItem[]>(start ? [start] : []);
  const [offset, setOffset] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [result, setResult] = useState<MaterialItem | null>(start ?? null);
  const [drawn, setDrawn] = useState<MaterialItem[]>([]);
  const stock = useRef<MaterialItem[]>(initial.slice(1));

  const take = async (n: number) => {
    if (stock.current.length < n) {
      try {
        const response = await fetch(`/api/sjaelen-af-karneval?kind=karneval&n=30`, { cache: "no-store" });
        if (!response.ok) throw new Error();
        stock.current.push(...((await response.json()).items as MaterialItem[]));
      } catch {
        stock.current.push(...fallback);
      }
    }
    return stock.current.splice(0, n);
  };

  const spin = async () => {
    if (animating || !result) return;
    const items = await take(14);
    if (!items.length) return;
    const target = items[items.length - 1];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setDrawn(list => [result, ...list.filter(item => item.id !== result.id)].slice(0, 8));
    if (reduce) { setReel([target]); setResult(target); return; }
    setAnimating(true);
    setResult(null);
    setReel([result, ...items]);
    setOffset(0);
    requestAnimationFrame(() => requestAnimationFrame(() => setOffset(-items.length * ROW)));
    window.setTimeout(() => {
      setAnimating(false);
      setReel([target]);
      setOffset(0);
      setResult(target);
    }, SPIN_MS + 60);
  };

  return (
    <section className={styles.carnivalIs} aria-labelledby="karneval-er-titel">
      <div className={styles.slotIntro}>
        <h2 id="karneval-er-titel" className={styles.display}>Aalborg Karneval er…</h2>
        <p>{total > 50 ? `${total.toLocaleString("da-DK")} forskellige svar.` : "Byens egne svar."} Træk i håndtaget og se, hvad du får.</p>
      </div>
      <div className={styles.slot}>
        <div className={styles.reelWindow} aria-hidden={animating}>
          <ol className={styles.reel} style={{ transform: `translateY(${offset}px)`, transition: animating && offset !== 0 ? `transform ${SPIN_MS}ms cubic-bezier(.12,.7,.18,1)` : "none" }}>
            {reel.map((item, index) => <li key={`${item.id}-${index}`} className={styles.reelRow}>{item.text}</li>)}
          </ol>
        </div>
        <p className={styles.slotBy} aria-live="polite">{result ? (result.name ? `– ${result.name}` : "") : "…"}</p>
        <button type="button" className={styles.bigButton} onClick={() => void spin()} disabled={animating}>{animating ? "Snurrer…" : "Træk i håndtaget"}</button>
        {drawn.length > 0 && (
          <ul className={styles.drawn} aria-label="Dine tidligere træk">
            {drawn.map(item => <li key={item.id}>{item.text}</li>)}
          </ul>
        )}
      </div>
    </section>
  );
}
