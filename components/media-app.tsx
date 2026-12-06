"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCanEdit } from "./research-access";
import UiIcon from "./ui-icon";
import { MAX_PHOTO_BYTES, muxThumbnail, PHOTO_MAX_EDGE, type MediaRow } from "@/lib/media";

type Filter = "alle" | "photo" | "video";

// Skalerer fotoet ned i browseren (længste side højst 2000 px) og gemmer det som JPEG.
async function shrinkPhoto(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, PHOTO_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  for (const quality of [0.86, 0.78, 0.68]) {
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= MAX_PHOTO_BYTES) return { blob, width, height };
  }
  throw new Error("Fotoet er for stort, selv efter nedskalering.");
}

// Sender videoen direkte til Mux med fremdrift.
function putVideo(url: string, file: File, onProgress: (share: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.upload.onprogress = event => { if (event.lengthComputable) onProgress(event.loaded / event.total); };
    request.onload = () => (request.status < 300 ? resolve() : reject(new Error(`Mux svarede ${request.status}.`)));
    request.onerror = () => reject(new Error("Forbindelsen til Mux fejlede."));
    request.send(file);
  });
}

async function json<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Noget gik galt. Prøv igen.");
  return data as T;
}

export default function MediaApp() {
  const canEdit = useCanEdit();
  const [items, setItems] = useState<MediaRow[]>([]);
  const [setup, setSetup] = useState({ blob: true, mux: true });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [filter, setFilter] = useState<Filter>("alle");
  const [photoModal, setPhotoModal] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const videoInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const data = await json<{ items: MediaRow[]; blob: boolean; mux: boolean }>(await fetch("/api/medier", { cache: "no-store" }));
      setItems(data.items);
      setSetup({ blob: data.blob, mux: data.mux });
      setError("");
    } catch (problem) {
      if (!quiet) setError(problem instanceof Error ? problem.message : "Kunne ikke hente.");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  // Videoer, der behandles hos Mux, tjekkes igen hvert 6. sekund.
  const processing = items.some(item => item.status === "processing");
  useEffect(() => {
    if (!processing) return;
    const timer = window.setInterval(() => void load(true), 6000);
    return () => window.clearInterval(timer);
  }, [processing, load]);

  async function uploadPhotos(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const files = form.getAll("files").filter((value): value is File => value instanceof File && value.size > 0);
    if (!files.length) { setError("Vælg mindst ét foto."); return; }
    setError("");
    const added: MediaRow[] = [];
    try {
      for (const [index, file] of files.entries()) {
        setBusy(`Uploader foto ${index + 1} af ${files.length}…`);
        const photo = await shrinkPhoto(file);
        const body = new FormData();
        body.set("file", new File([photo.blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }));
        body.set("width", String(photo.width));
        body.set("height", String(photo.height));
        body.set("credit", String(form.get("credit") || ""));
        if (files.length === 1) { body.set("caption", String(form.get("caption") || "")); body.set("alt_text", String(form.get("alt_text") || "")); }
        added.push(await json<MediaRow>(await fetch("/api/medier", { method: "POST", body })));
      }
      setPhotoModal(false);
      setNotice(files.length === 1 ? "Fotoet er tilføjet." : `${files.length} fotos er tilføjet. Giv dem gerne en billedtekst.`);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Upload fejlede.");
    } finally {
      if (added.length) setItems(current => [...added.reverse(), ...current]);
      setBusy("");
    }
  }

  async function uploadVideo(file: File) {
    setError("");
    setNotice("");
    try {
      setBusy("Gør klar til upload…");
      const start = await json<{ item: MediaRow; upload_url: string }>(await fetch("/api/medier/video", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }));
      setItems(current => [start.item, ...current]);
      await putVideo(start.upload_url, file, share => setBusy(`Uploader video… ${Math.round(share * 100)} %`));
      setNotice("Videoen er sendt til Mux og bliver klar om et øjeblik.");
      void load(true);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Upload fejlede.");
    } finally {
      setBusy("");
      if (videoInput.current) videoInput.current.value = "";
    }
  }

  async function patch(id: string, changes: Record<string, unknown>) {
    setError("");
    try {
      const row = await json<MediaRow>(await fetch("/api/medier", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...changes }) }));
      setItems(current => current.map(item => (item.id === id ? row : item)));
      return true;
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Ændringen kunne ikke gemmes.");
      return false;
    }
  }

  async function remove(item: MediaRow) {
    if (!window.confirm(`Slet ${item.kind === "photo" ? "fotoet" : "videoen"} permanent? Citater med fotoet beholdes, men uden foto.`)) return;
    try {
      await json(await fetch(`/api/medier?id=${item.id}`, { method: "DELETE" }));
      setItems(current => current.filter(row => row.id !== item.id));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Sletningen fejlede.");
    }
  }

  const shown = items.filter(item => filter === "alle" || item.kind === filter);
  const photos = items.filter(item => item.kind === "photo").length;

  return (
    <div className="page-wrap quotes-page media-page">
      <header className="quotes-page-header">
        <div>
          <div className="eyebrow">TIL APPEN</div>
          <h1>Billeder & video<span className="title-period">.</span></h1>
          <p>Fotos og videoer med en kort tekst, som vises nederst i appen. Det, der er markeret &quot;Vises i appen&quot;, kommer med i /app.</p>
        </div>
        {canEdit && (
          <div className="media-actions">
            <button className="add-quote-button" type="button" disabled={!!busy} onClick={() => { setError(""); setPhotoModal(true); }}><UiIcon name="image" /> Tilføj fotos</button>
            <button className="add-quote-button media-secondary" type="button" disabled={!!busy || !setup.mux} title={setup.mux ? undefined : "Mux er ikke sat op endnu"} onClick={() => videoInput.current?.click()}><UiIcon name="expand" /> Tilføj video</button>
            <input ref={videoInput} type="file" accept="video/*" hidden onChange={event => { const file = event.target.files?.[0]; if (file) void uploadVideo(file); }} />
          </div>
        )}
      </header>

      {canEdit && (!setup.blob || !setup.mux) && (
        <p className="media-setup" role="note">
          {!setup.blob && "Fotolageret (Vercel Blob) er ikke sat op endnu. "}
          {!setup.mux && "Video kræver, at MUX_TOKEN_ID og MUX_TOKEN_SECRET er lagt ind i Vercel."}
        </p>
      )}
      {busy && <p className="quote-success" role="status">{busy}</p>}
      {notice && !busy && <p className="quote-success" role="status">{notice}</p>}
      {error && <p className="form-message error" role="alert">{error}</p>}

      <section className="quotes-collection quotes-collection-wide" aria-label="Billeder og video">
        <div className="quotes-collection-top">
          <h2>Materiale til appen</h2>
          <span className="result-count">{photos} {photos === 1 ? "foto" : "fotos"} · {items.length - photos} {items.length - photos === 1 ? "video" : "videoer"}</span>
        </div>
        <div className="media-tabs" role="tablist" aria-label="Vis">
          {([["alle", "Alle"], ["photo", "Fotos"], ["video", "Videoer"]] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={filter === id} onClick={() => setFilter(id)}>{label}</button>
          ))}
        </div>

        {loading && <div className="quotes-empty">Henter billeder og video…</div>}
        {!loading && !error && shown.length === 0 && <div className="quotes-empty">Her er ingen {filter === "video" ? "videoer" : filter === "photo" ? "fotos" : "billeder eller videoer"} endnu.</div>}

        <div className="media-grid">
          {shown.map(item => (
            <article key={item.id} className={`media-card${item.published ? "" : " is-hidden"}`}>
              <div className="media-thumb">
                {item.kind === "photo" && item.blob_url && <img src={item.blob_url} alt={item.alt_text || item.caption || ""} loading="lazy" />}
                {item.kind === "video" && item.mux_playback_id && <img src={muxThumbnail(item.mux_playback_id)} alt="" loading="lazy" />}
                {item.kind === "video" && item.status !== "ready" && <span className="media-status">{item.status === "error" ? "Videoen kunne ikke behandles" : "Behandles hos Mux…"}</span>}
                <span className="media-kind">{item.kind === "photo" ? "Foto" : "Video"}</span>
              </div>
              {canEdit && editing === item.id ? (
                <form className="media-edit" onSubmit={async event => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  if (await patch(item.id, { caption: data.get("caption"), alt_text: data.get("alt_text"), credit: data.get("credit") })) setEditing(null);
                }}>
                  <label className="form-field">{item.kind === "video" ? "Videotekst" : "Billedtekst"} <span>(vises i appen)</span><textarea name="caption" rows={2} maxLength={300} defaultValue={item.caption ?? ""} /></label>
                  {item.kind === "photo" && <label className="form-field">Beskrivelse <span>(til skærmlæsere)</span><input name="alt_text" maxLength={300} defaultValue={item.alt_text ?? ""} /></label>}
                  <label className="form-field">{item.kind === "video" ? "Filmet af" : "Fotograf"} <span>(valgfrit)</span><input name="credit" maxLength={200} defaultValue={item.credit ?? ""} /></label>
                  <div className="quote-actions"><button className="quote-action-save" type="submit">Gem</button><button className="quote-action-cancel" type="button" onClick={() => setEditing(null)}>Annuller</button></div>
                </form>
              ) : (
                <div className="media-body">
                  <p className={item.caption ? "media-caption" : "media-caption is-empty"}>{item.caption || (item.kind === "video" ? "Ingen videotekst" : "Ingen billedtekst")}</p>
                  {item.credit && <p className="media-credit">{item.kind === "video" ? "Video" : "Foto"}: {item.credit}</p>}
                  {canEdit && (
                    <div className="media-row">
                      <label className="media-toggle"><input type="checkbox" checked={item.published} onChange={event => void patch(item.id, { published: event.target.checked })} /> Vises i appen</label>
                      <span className="quote-actions">
                        <button className="quote-action-cancel" type="button" onClick={() => setEditing(item.id)}>Redigér</button>
                        <button className="quote-action-delete" type="button" onClick={() => void remove(item)}>Slet</button>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      {canEdit && photoModal && (
        <div className="quote-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setPhotoModal(false); }}>
          <section className="quote-modal" role="dialog" aria-modal="true" aria-labelledby="add-photo-title">
            <header className="quote-modal-header">
              <div><div className="eyebrow muted">NYE FOTOS</div><h2 id="add-photo-title">Tilføj fotos</h2><p>Fotos skaleres ned, før de sendes. Vælger du flere, kan du give dem billedtekst bagefter.</p></div>
              <button className="quote-modal-close" type="button" aria-label="Luk" disabled={!!busy} onClick={() => setPhotoModal(false)}><UiIcon name="close" /></button>
            </header>
            <form className="quotes-form" onSubmit={event => void uploadPhotos(event)}>
              <label className="form-field form-wide">Fotos<input name="files" type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple required /></label>
              <label className="form-field form-wide">Billedtekst <span>(valgfri, vises i appen ved ét foto)</span><textarea name="caption" rows={2} maxLength={300} placeholder="Fx Karnevalskongen 1998 på vognen i paraden" /></label>
              <label className="form-field">Beskrivelse <span>(valgfri, til skærmlæsere)</span><input name="alt_text" maxLength={300} /></label>
              <label className="form-field">Fotograf <span>(valgfri)</span><input name="credit" maxLength={200} /></label>
              {error && <p className="form-message error form-wide" role="alert">{error}</p>}
              <div className="quote-modal-actions form-wide">
                <button className="quote-action-cancel" type="button" disabled={!!busy} onClick={() => setPhotoModal(false)}>Annuller</button>
                <button className="submit-quote" type="submit" disabled={!!busy || !setup.blob}>{busy || "Upload"} <span aria-hidden="true"><UiIcon name="arrow" /></span></button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
