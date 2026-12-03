"use client"

import { useState, useEffect, useCallback } from "react"

type Tipologia = { id: number; nome: string }

type Percorso = {
  id: number
  nome_percorso: string
  km: number | null
  dislivello_m: number | null
  tipologia_id: number | null
  tipologie_evento?: { nome: string } | null
}

type Evento = {
  id: number
  nome: string
  data_evento: string | null
  data_fine: string | null
  tipologia: string | null
  luogo: string | null
  url: string | null
  stato: string
  attivo: boolean
}

const STATI = ["ricercato", "confermato"]

export default function AdminEventiPanel() {
  const [query, setQuery] = useState("")
  const [eventi, setEventi] = useState<Evento[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(false)
  const [eventoAperto, setEventoAperto] = useState<number | null>(null)
  const [percorsiMap, setPercorsiMap] = useState<Record<number, Percorso[]>>({})
  const [editEvento, setEditEvento] = useState<Partial<Evento>>({})
  const [editPercorso, setEditPercorso] = useState<Record<number, Partial<Percorso>>>({})
  const [nuovoPercorso, setNuovoPercorso] = useState<Partial<Percorso> & { evento_id?: number }>({})
  const [aggiungiPercorsoId, setAggiungiPercorsoId] = useState<number | null>(null)
  const [tipologie, setTipologie] = useState<Tipologia[]>([])
  const [msg, setMsg] = useState("")
  const LIMIT = 20

  useEffect(() => {
    fetch("/api/classifica")
      .then((r) => r.json())
      .then(() => {})
    fetch("/api/admin/atleti").then(() => {})
    // Carica tipologie
    fetch("/api/cerca-evento")
      .then(() => {})
    // Fetch tipologie direttamente
    loadTipologie()
  }, [])

  async function loadTipologie() {
    try {
      const r = await fetch("/api/admin/eventi?id=1")
      // tipologie non in questa API - uso hardcoded da classifica-tipologia
    } catch {}
    // Fetch tipologie via supabase pubblico - endpoint non esiste ancora, uso lista hardcoded
    setTipologie([
      { id: 1, nome: "Gran/Medio Fondo" }, { id: 2, nome: "Randonnée fino a 120Km" },
      { id: 3, nome: "Randonnée oltre i 120Km" }, { id: 4, nome: "Pedalata Cicloturistica" },
      { id: 5, nome: "Brevetto Permanente Strada" }, { id: 6, nome: "Brevetto Permanente Gravel" },
      { id: 7, nome: "Percorso con Credenziale" }, { id: 8, nome: "Ciclocross" },
      { id: 9, nome: "MTB" }, { id: 10, nome: "Gravel (non di GRAvellAND)" }, { id: 11, nome: "Gara in Circuito (CRIT)" },
      { id: 12, nome: "Gravel di GRAvellAND" }, { id: 13, nome: "Trail" },
      { id: 14, nome: "Brontolo Bike Day" }, { id: 15, nome: "Uva Fragola" },
      { id: 16, nome: "Bike Camp Livigno" },
    ])
  }

  const cerca = useCallback(async (q: string, pg: number) => {
    setLoading(true)
    try {
      const r = await fetch(`/api/admin/eventi?q=${encodeURIComponent(q)}&page=${pg}&limit=${LIMIT}`)
      const d = await r.json()
      setEventi(d.eventi ?? [])
      setTotal(d.total ?? 0)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const t = setTimeout(() => { cerca(query, page) }, 350)
    return () => clearTimeout(t)
  }, [query, page, cerca])

  async function apriEvento(ev: Evento) {
    if (eventoAperto === ev.id) { setEventoAperto(null); return }
    setEventoAperto(ev.id)
    setEditEvento({ ...ev })
    if (!percorsiMap[ev.id]) {
      const r = await fetch(`/api/admin/eventi?id=${ev.id}`)
      const d = await r.json()
      setPercorsiMap((prev) => ({ ...prev, [ev.id]: d.percorsi ?? [] }))
    }
  }

  async function salvaEvento(id: number) {
    const r = await fetch("/api/admin/eventi", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...editEvento }),
    })
    if (r.ok) {
      setEventi((prev) => prev.map((e) => e.id === id ? { ...e, ...editEvento } as Evento : e))
      flash("Evento salvato ✓")
    } else {
      const d = await r.json()
      flash("Errore: " + d.error)
    }
  }

  async function eliminaEvento(id: number) {
    if (!confirm("Eliminare questo evento e tutti i suoi percorsi?")) return
    const r = await fetch("/api/admin/eventi", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    })
    if (r.ok) {
      setEventi((prev) => prev.filter((e) => e.id !== id))
      if (eventoAperto === id) setEventoAperto(null)
      flash("Evento eliminato")
    }
  }

  async function salvaPercorso(pid: number) {
    const dati = editPercorso[pid] ?? {}
    const r = await fetch("/api/admin/percorsi", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: pid, ...dati }),
    })
    if (r.ok) {
      const d = await r.json()
      setPercorsiMap((prev) => ({
        ...prev,
        [eventoAperto!]: prev[eventoAperto!].map((p) => p.id === pid ? { ...p, ...dati } : p),
      }))
      const msg = d.registrazioni_aggiornate > 0
        ? `Percorso salvato ✓ — ${d.registrazioni_aggiornate} registrazione${d.registrazioni_aggiornate > 1 ? 'i' : ''} ricalcolata${d.registrazioni_aggiornate > 1 ? '' : ''}`
        : "Percorso salvato ✓"
      flash(msg)
    } else flash("Errore salvataggio percorso")
  }

  async function eliminaPercorso(pid: number, eid: number) {
    if (!confirm("Eliminare questo percorso?")) return
    const r = await fetch("/api/admin/percorsi", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: pid }),
    })
    if (r.ok) {
      setPercorsiMap((prev) => ({ ...prev, [eid]: prev[eid].filter((p) => p.id !== pid) }))
      flash("Percorso eliminato")
    }
  }

  async function aggiungiPercorso(eid: number) {
    const np = { ...nuovoPercorso, evento_id: eid }
    const r = await fetch("/api/admin/percorsi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(np),
    })
    if (r.ok) {
      const d = await r.json()
      setPercorsiMap((prev) => ({ ...prev, [eid]: [...(prev[eid] ?? []), d.percorso] }))
      setNuovoPercorso({})
      setAggiungiPercorsoId(null)
      flash("Percorso aggiunto ✓")
    } else flash("Errore aggiunta percorso")
  }

  function flash(testo: string) {
    setMsg(testo)
    setTimeout(() => setMsg(""), 3000)
  }

  const inputClass = "tg-input"
  const labelClass = "tg-label"

  return (
    <div className="space-y-4">
      <h2 className="font-display text-[22px] font-semibold text-primary pb-3 border-b border-surface-2">
        Gestione Eventi &amp; Percorsi
      </h2>

      {msg && (
        <div role="status" className="px-4 py-3 rounded-input text-[14px] font-medium bg-primary text-on-primary">
          {msg}
        </div>
      )}

      {/* Ricerca */}
      <div>
        <label htmlFor="admin-cerca-evento" className="tg-label">Cerca evento</label>
        <input
          id="admin-cerca-evento"
          type="search"
          placeholder="Cerca evento per nome..."
          value={query}
          onChange={(e) => { setQuery(e.target.value); setPage(0) }}
          className={inputClass}
        />
      </div>

      <div className="text-[12px] text-text-muted">
        {loading ? "Caricamento..." : `${total} eventi trovati`}
      </div>

      {/* Lista eventi */}
      <div className="space-y-[10px]">
        {eventi.map((ev) => (
          <div key={ev.id} className="bg-surface border border-border rounded-event overflow-hidden">
            {/* Header evento */}
            <button
              type="button"
              className="w-full min-h-[56px] flex items-center justify-between px-4 py-3 text-left cursor-pointer hover:bg-surface-2/40 tg-transition"
              onClick={() => apriEvento(ev)}
              aria-expanded={eventoAperto === ev.id}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-text text-[15px] truncate">{ev.nome}</span>
                  {ev.data_evento && (
                    <span className="text-[12px] text-accent font-medium tg-tabular shrink-0">
                      {new Date(ev.data_evento).toLocaleDateString("it-IT")}
                    </span>
                  )}
                  <span className={`tg-pill text-[11px] ${
                    ev.attivo ? "bg-bg text-primary" : "bg-surface-2 text-accent"
                  }`}>
                    {ev.attivo ? "Attivo" : "Inattivo"}
                  </span>
                  {ev.stato === "confermato" && (
                    <span className="tg-pill text-[11px] bg-surface-2 text-primary">
                      Confermato
                    </span>
                  )}
                </div>
                {ev.tipologia && <div className="text-[12px] text-text-muted mt-0.5">{ev.tipologia}</div>}
              </div>
              <span
                aria-hidden="true"
                className={`text-text-muted ml-2 shrink-0 ${eventoAperto === ev.id ? "rotate-180" : ""}`}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </button>

            {/* Pannello editing evento */}
            {eventoAperto === ev.id && (
              <div className="border-t border-surface-2 px-4 py-4 bg-bg space-y-5">

                {/* Form evento */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Nome evento</label>
                    <input className={inputClass} value={editEvento.nome ?? ""} onChange={(e) => setEditEvento((p) => ({ ...p, nome: e.target.value }))} />
                  </div>
                  <div>
                    <label className={labelClass}>Data inizio</label>
                    <input type="date" className={inputClass + " tg-tabular"} value={editEvento.data_evento ?? ""} onChange={(e) => setEditEvento((p) => ({ ...p, data_evento: e.target.value || null }))} />
                  </div>
                  <div>
                    <label className={labelClass}>Data fine</label>
                    <input type="date" className={inputClass + " tg-tabular"} value={editEvento.data_fine ?? ""} onChange={(e) => setEditEvento((p) => ({ ...p, data_fine: e.target.value || null }))} />
                  </div>
                  <div>
                    <label className={labelClass}>Tipologia</label>
                    <select className={inputClass} value={editEvento.tipologia ?? ""} onChange={(e) => setEditEvento((p) => ({ ...p, tipologia: e.target.value || null }))}>
                      <option value="">— nessuna —</option>
                      {tipologie.map((t) => <option key={t.id} value={t.nome}>{t.nome}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Stato</label>
                    <select className={inputClass} value={editEvento.stato ?? "ricercato"} onChange={(e) => setEditEvento((p) => ({ ...p, stato: e.target.value }))}>
                      {STATI.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Luogo</label>
                    <input className={inputClass} value={editEvento.luogo ?? ""} onChange={(e) => setEditEvento((p) => ({ ...p, luogo: e.target.value || null }))} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelClass}>URL</label>
                    <input className={inputClass} value={editEvento.url ?? ""} onChange={(e) => setEditEvento((p) => ({ ...p, url: e.target.value || null }))} />
                  </div>
                  <div className="flex items-center gap-2 sm:col-span-2 min-h-[44px]">
                    <input type="checkbox" id={"attivo-" + ev.id} checked={editEvento.attivo ?? true}
                      className="accent-primary w-4 h-4"
                      onChange={(e) => setEditEvento((p) => ({ ...p, attivo: e.target.checked }))} />
                    <label htmlFor={"attivo-" + ev.id} className="text-[14px] text-text">Evento attivo</label>
                  </div>
                </div>

                {/* Bottoni evento */}
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => salvaEvento(ev.id)} className="tg-btn-primary">
                    Salva evento
                  </button>
                  <button type="button" onClick={() => eliminaEvento(ev.id)} className="tg-btn-accent-outline">
                    Elimina evento
                  </button>
                </div>

                {/* Percorsi */}
                <div className="pt-4 border-t border-surface-2 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-[18px] font-semibold text-primary">
                      Percorsi ({(percorsiMap[ev.id] ?? []).length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setAggiungiPercorsoId(ev.id === aggiungiPercorsoId ? null : ev.id)}
                      className="tg-btn-secondary"
                    >
                      {aggiungiPercorsoId === ev.id ? "Annulla" : "+ Aggiungi"}
                    </button>
                  </div>

                  {/* Form nuovo percorso */}
                  {aggiungiPercorsoId === ev.id && (
                    <div className="border border-border rounded-date p-4 bg-surface-2 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="sm:col-span-2">
                          <label className={labelClass}>Nome percorso</label>
                          <input className={inputClass} placeholder="Es. Percorso Lungo"
                            value={nuovoPercorso.nome_percorso ?? ""}
                            onChange={(e) => setNuovoPercorso((p) => ({ ...p, nome_percorso: e.target.value }))} />
                        </div>
                        <div>
                          <label className={labelClass}>Km</label>
                          <input type="number" className={inputClass + " tg-tabular"}
                            value={nuovoPercorso.km ?? ""}
                            onChange={(e) => setNuovoPercorso((p) => ({ ...p, km: Number(e.target.value) || null }))} />
                        </div>
                        <div>
                          <label className={labelClass}>Dislivello (m)</label>
                          <input type="number" className={inputClass + " tg-tabular"}
                            value={nuovoPercorso.dislivello_m ?? ""}
                            onChange={(e) => setNuovoPercorso((p) => ({ ...p, dislivello_m: Number(e.target.value) || null }))} />
                        </div>
                        <div className="sm:col-span-2">
                          <label className={labelClass}>Tipologia</label>
                          <select className={inputClass}
                            value={nuovoPercorso.tipologia_id ?? ""}
                            onChange={(e) => setNuovoPercorso((p) => ({ ...p, tipologia_id: Number(e.target.value) || null }))}>
                            <option value="">— nessuna —</option>
                            {tipologie.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
                          </select>
                        </div>
                      </div>
                      <button type="button" onClick={() => aggiungiPercorso(ev.id)} className="tg-btn-primary w-full">
                        Aggiungi percorso
                      </button>
                    </div>
                  )}

                  {/* Lista percorsi esistenti */}
                  {(percorsiMap[ev.id] ?? []).length === 0 && (
                    <p className="text-[13px] text-text-muted">Nessun percorso associato</p>
                  )}
                  {(percorsiMap[ev.id] ?? []).map((p) => {
                    const ep = editPercorso[p.id] ?? {}
                    return (
                      <div key={p.id} className="border border-border rounded-date p-4 bg-surface space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="sm:col-span-2">
                            <label className={labelClass}>Nome percorso</label>
                            <input className={inputClass}
                              value={ep.nome_percorso ?? p.nome_percorso ?? ""}
                              onChange={(e) => setEditPercorso((prev) => ({ ...prev, [p.id]: { ...prev[p.id], nome_percorso: e.target.value } }))} />
                          </div>
                          <div>
                            <label className={labelClass}>Km</label>
                            <input type="number" className={inputClass + " tg-tabular"}
                              value={ep.km !== undefined ? (ep.km ?? "") : (p.km ?? "")}
                              onChange={(e) => setEditPercorso((prev) => ({ ...prev, [p.id]: { ...prev[p.id], km: Number(e.target.value) || null } }))} />
                          </div>
                          <div>
                            <label className={labelClass}>Dislivello (m)</label>
                            <input type="number" className={inputClass + " tg-tabular"}
                              value={ep.dislivello_m !== undefined ? (ep.dislivello_m ?? "") : (p.dislivello_m ?? "")}
                              onChange={(e) => setEditPercorso((prev) => ({ ...prev, [p.id]: { ...prev[p.id], dislivello_m: Number(e.target.value) || null } }))} />
                          </div>
                          <div className="sm:col-span-2">
                            <label className={labelClass}>Tipologia</label>
                            <select className={inputClass}
                              value={ep.tipologia_id !== undefined ? (ep.tipologia_id ?? "") : (p.tipologia_id ?? "")}
                              onChange={(e) => setEditPercorso((prev) => ({ ...prev, [p.id]: { ...prev[p.id], tipologia_id: Number(e.target.value) || null } }))}>
                              <option value="">— nessuna —</option>
                              {tipologie.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
                            </select>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => salvaPercorso(p.id)} className="tg-btn-primary">
                            Salva
                          </button>
                          <button type="button" onClick={() => eliminaPercorso(p.id, ev.id)} className="tg-btn-accent-outline">
                            Elimina
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Paginazione */}
      {total > LIMIT && (
        <div className="flex items-center justify-between pt-3 border-t border-surface-2">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="tg-btn-secondary">
            ← Precedente
          </button>
          <span className="text-[12px] tg-tabular text-text-muted">
            {page * LIMIT + 1}–{Math.min((page + 1) * LIMIT, total)} di {total}
          </span>
          <button type="button" disabled={(page + 1) * LIMIT >= total} onClick={() => setPage((p) => p + 1)} className="tg-btn-secondary">
            Successivo →
          </button>
        </div>
      )}
    </div>
  )
}
