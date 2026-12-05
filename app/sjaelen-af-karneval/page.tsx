import styles from "./site.module.css";
import Voices from "./voices";
import { carnivalIs, chapters, fallbackThemes, fallbackVoices, heroPhoto, photoRow } from "@/lib/sjaelen-site/content";
import { readPublicVoices } from "@/lib/sjaelen-site/voices-server";

export const dynamic = "force-dynamic";

const title = "Sjælen af Aalborg Karneval";
const description = "Karnevalister, frivillige, børn og veteraner fortæller, hvad Aalborg Karneval betyder for dem.";

export const metadata = {
  metadataBase: new URL("https://karneval.karmanaut.dk"),
  title,
  description,
  alternates: { canonical: "/sjaelen-af-karneval" },
  robots: { index: false, follow: false },
};

export default async function SjaelenSite() {
  const live = await readPublicVoices();
  const voiceData = live && live.voices.length > 0 ? live : { voices: fallbackVoices, themes: fallbackThemes };
  return (
    <div className={styles.site}>
      <header className={styles.header}>
        <a href="/sjaelen-af-karneval" aria-label="Sjælen af Aalborg Karneval, forside">
          <img src="/ak/logo-primaer-creme.svg" alt="Aalborg Karneval" className={styles.logo} />
        </a>
        <nav className={styles.nav} aria-label="Hovedmenu">
          <a href="#stemmer">Stemmerne</a>
          <a href="#kernefortaellingen">Kernefortællingen</a>
          <a href="#historien">Historien om Aalborg Karneval</a>
          <a href="/sjaelen" className={styles.navCta}>Del din historie</a>
        </nav>
      </header>

      <section className={styles.hero}>
        <img src={heroPhoto.src} alt={heroPhoto.alt} className={styles.heroPhoto} />
        <span className={styles.tag + " " + styles.heroTag}>{heroPhoto.label}</span>
        <h1 className={styles.heroTitle}>Sjælen af karneval</h1>
      </section>

      <section className={styles.intro}>
        <p>Karnevalister, frivillige, børn og veteraner har fortalt, hvad Aalborg Karneval betyder for dem. Det er deres ord, samlet ét sted.</p>
        <div className={styles.actions}>
          <a href="#stemmer" className={styles.button}>Læs stemmerne</a>
          <a href="/sjaelen" className={styles.buttonGhost}>Del din historie</a>
        </div>
      </section>

      <Voices voices={voiceData.voices} themes={voiceData.themes} />

      <section className={styles.photos} aria-label="Billeder fra karnevallet">
        {photoRow.map((photo) => (
          <figure key={photo.src}>
            <img src={photo.src} alt={photo.alt} loading="lazy" />
            <figcaption className={styles.tag}>{photo.label}</figcaption>
          </figure>
        ))}
      </section>

      <section className={styles.chapters}>
        {chapters.map((chapter) => (
          <article key={chapter.id} id={chapter.id} className={styles.chapter}>
            <h2 className={styles.display}>{chapter.title}</h2>
            <p>{chapter.lead}</p>
            <span className={styles.soon}>Kommer snart</span>
          </article>
        ))}
      </section>

      <section className={styles.carnivalIs}>
        <h2 className={styles.display}>Aalborg Karneval er…</h2>
        <ul>
          {carnivalIs.map((phrase, index) => (
            <li key={phrase} className={index % 2 === 0 ? styles.pillFilled : styles.pillOutline}>{phrase}</li>
          ))}
        </ul>
      </section>

      <footer className={styles.footer}>
        <span>Sjælen af Aalborg Karneval</span>
        <img src="/ak/bomaerke-creme.svg" alt="" />
        <a href="https://aalborgkarneval.dk">AALBORGKARNEVAL.DK</a>
      </footer>
    </div>
  );
}
