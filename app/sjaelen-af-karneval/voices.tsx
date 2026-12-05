"use client";
import { useState } from "react";
import styles from "./site.module.css";
import { voices, voiceThemes, type VoiceTheme } from "@/lib/sjaelen-site/content";

export default function Voices() {
  const [theme, setTheme] = useState<VoiceTheme | "Alle">("Alle");
  const shown = theme === "Alle" ? voices : voices.filter((voice) => voice.themes.includes(theme));
  return (
    <section id="stemmer" className={styles.voices} aria-labelledby="stemmer-titel">
      <div className={styles.voicesIntro}>
        <h2 id="stemmer-titel" className={styles.display}>Stemmerne</h2>
        <p>Udvalgt fra spørgeskemaet, sjælemødet og byens egne opslag.</p>
        <div className={styles.chips} role="group" aria-label="Vælg tema">
          {(["Alle", ...voiceThemes] as const).map((item) => (
            <button key={item} type="button" className={styles.chip} aria-pressed={theme === item} onClick={() => setTheme(item)}>
              {item}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.voiceList} aria-live="polite">
        {shown.map((voice) => (
          <figure key={voice.id} className={styles.voice}>
            <img src="/ak/bomaerke-creme.svg" alt="" className={styles.voiceMark} />
            <div>
              <blockquote>“{voice.text}”</blockquote>
              <figcaption>{voice.name}{voice.context ? ` · ${voice.context}` : ""}</figcaption>
            </div>
          </figure>
        ))}
      </div>
    </section>
  );
}
