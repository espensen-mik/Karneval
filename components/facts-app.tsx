"use client";
import { useEffect, useState } from "react";
import { useCanEdit } from "./research-access";
import UiIcon from "./ui-icon";
import type { FactRow } from "@/lib/media";

async function json<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Noget gik galt. Prøv igen.");
  return data as T;
}

export default function FactsApp() {
  const canEdit = useCanEdit();
  const [facts, setFacts] = useState<FactRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [modal, setModal] = useState(false);

  useEffect(() => {
    void (async () => {
      try { setFacts(await json<FactRow[]>(await fetch("/api/fakta", { cache: "no-store" }))); }
      catch (problem) { setError(problem instanceof Error ? problem.message : "Fakta kunne ikke hentes."); }
      finally { setLoading(false); }
    })();
  }, []);

  async function send(method: "POST" | "PATCH", body: Record<string, unknown>) {
    setSaving(true);
    setError("");
    try {
      const row = await json<FactRow>(await fetch("/api/fakta", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
      setFacts(current => (method === "POST" ? [row, ...current] : current.map(fact => (fact.id === row.id ? row : fact))));
      return true;
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Faktaet kunne ikke gemmes.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function remove(fact: FactRow) {
    if (!window.confirm("Slet faktaet permanent?")) return;
    try {
      await json(await fetch(`/api/fakta?id=${fact.id}`, { method: "DELETE" }));
      setFacts(current => current.filter(row => row.id !== fact.id));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Sletningen fejlede.");
    }
  }

  const fields = (fact?: FactRow) => (
    <>
      <label className="form-field form-wide">Fakta<textarea name="fact_text" rows={3} maxLength={600} required defaultValue={fact?.fact_text} placeholder="Fx Det første Karneval i Aalborg fandt sted i 1983. Her deltog ca. 5.000." /></label>
      <label className="form-field form-wide">Kilde <span>(valgfri)</span><input name="source" maxLength={300} defaultValue={fact?.source ?? ""} placeholder="Fx Aalborg Stadsarkiv eller Nordjyske, 1983" /></label>
    </>
  );
  const values = (form: HTMLFormElement) => { const data = new FormData(form); return { fact_text: data.get("fact_text"), source: data.get("source") }; };

  return (
    <div className="page-wrap quotes-page">
      <header className="quotes-page-header">
        <div>
          <div className="eyebrow">TIL APPEN</div>
          <h1>Fakta<span className="title-period">.</span></h1>
          <p>Korte fakta om Aalborg Karneval. Kilden er valgfri og vises under faktaet i appen.</p>
        </div>
        {canEdit && <button className="add-quote-button" type="button" onClick={() => { setError(""); setModal(true); }}><span aria-hidden="true">＋</span> Tilføj fakta</button>}
      </header>

      {error && !modal && <p className="form-message error" role="alert">{error}</p>}

      <section className="quotes-collection quotes-collection-wide" aria-label="Fakta">
        <div className="quotes-collection-top">
          <h2>Fakta om karnevallet</h2>
          <span className="result-count">{facts.length} fakta</span>
        </div>
        {loading && <div className="quotes-empty">Henter fakta…</div>}
        {!loading && !error && facts.length === 0 && <div className="quotes-empty">Her er plads til de første fakta.</div>}
        <div className="quote-list">
          {facts.map(fact => (
            <article key={fact.id} className={`quote-card quote-row${fact.published ? "" : " is-hidden"}`}>
              {canEdit && editing === fact.id ? (
                <form className="quote-edit-form" onSubmit={async event => { event.preventDefault(); if (await send("PATCH", { id: fact.id, ...values(event.currentTarget) })) setEditing(null); }}>
                  {fields(fact)}
                  <div className="quote-actions form-wide">
                    <button className="quote-action-save" type="submit" disabled={saving}>{saving ? "Gemmer…" : "Gem ændringer"}</button>
                    <button className="quote-action-cancel" type="button" onClick={() => setEditing(null)}>Annuller</button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="quote-row-main">
                    <span className="quote-category">Fakta</span>
                    <blockquote>{fact.fact_text}</blockquote>
                    {fact.source && <div className="quote-source">Kilde · {fact.source}</div>}
                  </div>
                  {canEdit && (
                    <div className="quote-row-side">
                      <label className="media-toggle"><input type="checkbox" checked={fact.published} onChange={event => void send("PATCH", { id: fact.id, published: event.target.checked })} /> Vises i appen</label>
                      <div className="quote-actions">
                        <button className="quote-action-cancel" type="button" onClick={() => setEditing(fact.id)}>Redigér</button>
                        <button className="quote-action-delete" type="button" onClick={() => void remove(fact)}>Slet</button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </article>
          ))}
        </div>
      </section>

      {canEdit && modal && (
        <div className="quote-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setModal(false); }}>
          <section className="quote-modal" role="dialog" aria-modal="true" aria-labelledby="add-fact-title">
            <header className="quote-modal-header">
              <div><div className="eyebrow muted">NYT FAKTUM</div><h2 id="add-fact-title">Tilføj fakta</h2><p>Kort og præcist. Tilføj en kilde, hvis du har den.</p></div>
              <button className="quote-modal-close" type="button" aria-label="Luk" onClick={() => setModal(false)}><UiIcon name="close" /></button>
            </header>
            <form className="quotes-form" onSubmit={async event => { event.preventDefault(); if (await send("POST", values(event.currentTarget))) setModal(false); }}>
              {fields()}
              {error && <p className="form-message error form-wide" role="alert">{error}</p>}
              <div className="quote-modal-actions form-wide">
                <button className="quote-action-cancel" type="button" onClick={() => setModal(false)}>Annuller</button>
                <button className="submit-quote" type="submit" disabled={saving}>{saving ? "Gemmer…" : "Gem fakta"} <span aria-hidden="true"><UiIcon name="arrow" /></span></button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
