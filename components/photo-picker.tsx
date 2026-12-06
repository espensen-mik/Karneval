"use client";
import { useEffect, useState } from "react";
import type { MediaRow } from "@/lib/media";

// Vælg et foto fra Billeder & video til et citat. Feltet sendes kun med, når valget er ændret.
export default function PhotoPicker({ initial, photos, loadError }: { initial: string | null; photos: MediaRow[] | null; loadError: string }) {
  const [value, setValue] = useState<string | null>(initial);
  const [open, setOpen] = useState(false);
  useEffect(() => setValue(initial), [initial]);
  const chosen = photos?.find(photo => photo.id === value);
  return (
    <div className="form-field form-wide photo-picker">
      <span className="photo-picker-label">Foto <span>(valgfrit, vises bag citatet i appen)</span></span>
      <input type="hidden" name="photo_id" value={value ?? ""} disabled={value === initial} />
      <div className="photo-picker-row">
        {chosen?.blob_url ? <img src={chosen.blob_url} alt="" className="photo-picker-thumb" /> : value ? <span className="photo-picker-thumb is-empty">Foto</span> : null}
        <button type="button" className="quote-action-cancel" onClick={() => setOpen(current => !current)} aria-expanded={open}>{value ? "Skift foto" : "Vælg foto"}</button>
        {value && <button type="button" className="quote-action-cancel" onClick={() => setValue(null)}>Fjern foto</button>}
        <a className="photo-picker-link" href="/medier" target="_blank" rel="noopener">Upload nye fotos</a>
      </div>
      {open && (
        <div className="photo-picker-grid" role="listbox" aria-label="Vælg foto">
          {loadError && <p className="form-message error">{loadError}</p>}
          {!loadError && photos === null && <p>Henter fotos…</p>}
          {photos?.length === 0 && <p>Der er ingen fotos endnu. Upload dem under Billeder & video.</p>}
          {photos?.map(photo => (
            <button key={photo.id} type="button" role="option" aria-selected={photo.id === value} className={photo.id === value ? "is-selected" : undefined} onClick={() => { setValue(photo.id); setOpen(false); }} title={photo.caption ?? ""}>
              {photo.blob_url && <img src={photo.blob_url} alt={photo.alt_text || photo.caption || "Foto"} loading="lazy" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
