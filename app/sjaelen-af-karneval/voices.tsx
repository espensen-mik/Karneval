"use client";
import { useState } from "react";
import styles from "./site.module.css";
import type { PublicVoice } from "@/lib/sjaelen-site/public-voices";

export default function Voices({ voices, themes }: { voices: PublicVoice[]; themes: string[] }) {
  const [theme, setTheme] = useState("Alle");
  const shown = theme === "Alle" ? voices : voices.filter((voice) => voice.themes.includes(theme));
  return (
    <section id="stemmer" className={styles.voices} aria-labelledby="stemmer-titel">
      <div className={styles.voicesIntro}>
        <h2 id="stemmer-titel" className={styles.display}>Stemmerne</h2>
        <p>Udvalgt fra Sjælen af Karneval: byens egne svar på, hvad karneval betyder.</p>
        {themes.length > 0 && (
          <div className={styles.chips} role="group" aria-label="Vælg tema">
            {["Alle", ...themes].map((item) => (
              <button key={item} type="button" className={styles.chip} aria-pressed={theme === item} onClick={() => setTheme(item)}>
                {item}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className={styles.voiceList} aria-live="polite">
        {shown.map((voice) => (
          <figure key={voice.id} className={styles.voice}>
            <img src="/ak/bomaerke-creme.svg" alt="" className={styles.voiceMark} />
            <div>
              <blockquote>“{voice.text}”</blockquote>
              <figcaption>{voice.name}</figcaption>
            </div>
          </figure>
        ))}
      </div>
    </section>
  );
}
