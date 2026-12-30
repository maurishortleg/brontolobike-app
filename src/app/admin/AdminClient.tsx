'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import PageShell from '@/components/PageShell'
import AdminEventiPanel from './AdminEventiPanel'
import AdminWhatsAppPanel from './AdminWhatsAppPanel'
import AdminGoogleAccountsPanel from './AdminGoogleAccountsPanel'

type Atleta = {
  id: string
  nome_cognome: string
  categoria_corrente: string
  categoria_prossima: string
  numero_tessera: string | null
  attivo: boolean
}

type FonteEventi = {
  id: number
  nome: string
  dominio: string
  url: string
  queries: string[]
  attiva: boolean
}

type Registrazione = {
  id: string
  atleta?: string
  evento: string
  data: string
  percorso: string
  tipologia?: string
  km: number
  dislivello_m: number
  completato: boolean
  km_effettivi: number
  punti: number
  created_at?: string
}

export default function AdminClient() {
  const [atleti, setAtleti] = useState<Atleta[]>([])
  const [loading, setLoading] = useState(true)
  const [cerca, setCerca] = useState('')
  const [mostraInattivi, setMostraInattivi] = useState(false)
  const [atletaSelezionato, setAtletaSelezionato] = useState<Atleta | null>(null)
  const [regs, setRegs] = useState<Registrazione[]>([])
  const [loadingRegs, setLoadingRegs] = useState(false)
  const [editAtleta, setEditAtleta] = useState<Partial<Atleta>>({})
  const [editRegId, setEditRegId] = useState<string | null>(null)
  const [editPunti, setEditPunti] = useState('')
  const [msg, setMsg] = useState('')
  const [fonti, setFonti] = useState<FonteEventi[]>([])
  const [nuovaFonte, setNuovaFonte] = useState({ nome: '', dominio: '', url: '' })
  const [msgFonti, setMsgFonti] = useState('')
  const [lanciando, setLanciando] = useState(false)
  const [logRicerca, setLogRicerca] = useState<string[]>([])
  const [backfilling, setBackfilling] = useState(false)
  const [logBackfill, setLogBackfill] = useState<string[]>([])
  // Ricerca globale per evento
  const [cercaEvento, setCercaEvento] = useState('')
  const [risultatiEvento, setRisultatiEvento] = useState<Registrazione[]>([])
  const [loadingEvento, setLoadingEvento] = useState(false)
  // Lista globale registrazioni (sempre aggiornata)
  const [tutteRegs, setTutteRegs] = useState<Registrazione[]>([])
  const [loadingTutte, setLoadingTutte] = useState(true)
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null)
  // Tab attiva
  const [tabAttiva, setTabAttiva] = useState<'registrazioni' | 'atleti' | 'fonti' | 'eventi' | 'whatsapp' | 'account-google'>('registrazioni')

  async function caricaTutteRegs() {
    setLoadingTutte(true)
    try {
      const r = await fetch('/api/admin/registrazioni?all=1')
      const d = await r.json()
      setTutteRegs(d.registrazioni ?? [])
      setLastRefresh(new Date())
    } finally {
      setLoadingTutte(false)
    }
  }

  useEffect(() => {
    caricaTutteRegs()
    const interval = setInterval(caricaTutteRegs, 30_000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    fetch('/api/admin/fonti').then((r) => r.json()).then((d) => setFonti(d.fonti ?? []))
  }, [])

  useEffect(() => {
    fetch('/api/admin/atleti')
      .then((r) => r.json())
      .then((d) => setAtleti(d.atleti ?? []))
      .finally(() => setLoading(false))
  }, [])

  function selezionaAtleta(a: Atleta) {
    setAtletaSelezionato(a)
    setEditAtleta({ ...a })
    setRegs([])
    setEditRegId(null)
    setMsg('')
    setLoadingRegs(true)
    fetch(`/api/admin/registrazioni?atleta_id=${a.id}`)
      .then((r) => r.json())
      .then((d) => setRegs(d.registrazioni ?? []))
      .finally(() => setLoadingRegs(false))
  }

  async function salvaAtleta() {
    if (!atletaSelezionato) return
    const r = await fetch('/api/admin/atleti', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: atletaSelezionato.id, ...editAtleta }),
    })
    if (r.ok) {
      setAtleti((prev) => prev.map((a) => a.id === atletaSelezionato.id ? { ...a, ...editAtleta } as Atleta : a))
      setAtletaSelezionato({ ...atletaSelezionato, ...editAtleta } as Atleta)
      setMsg('Salvato.')
    } else {
      setMsg('Errore nel salvataggio.')
    }
  }

  async function toggleAttivo(a: Atleta) {
    const nuovoStato = !a.attivo
    await fetch('/api/admin/atleti', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: a.id, attivo: nuovoStato }),
    })
    setAtleti((prev) => prev.map((x) => x.id === a.id ? { ...x, attivo: nuovoStato } : x))
    if (atletaSelezionato?.id === a.id) {
      setAtletaSelezionato({ ...atletaSelezionato, attivo: nuovoStato })
      setEditAtleta((prev) => ({ ...prev, attivo: nuovoStato }))
    }
  }

  async function eliminaRegistrazione(id: string) {
    if (!confirm('Eliminare questa registrazione?')) return
    const r = await fetch('/api/admin/registrazioni', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    if (r.ok) {
      setRegs((prev) => prev.filter((x) => x.id !== id))
    } else {
      const d = await r.json().catch(() => ({}))
      alert('Errore cancellazione: ' + (d.error ?? r.status))
    }
  }

  async function salvaPunti(id: string) {
    const r = await fetch('/api/admin/registrazioni', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, punti: editPunti }),
    })
    if (r.ok) {
      setRegs((prev) => prev.map((x) => x.id === id ? { ...x, punti: Number(editPunti) } : x))
      setEditRegId(null)
    }
  }

  async function aggiungiFonte() {
    if (!nuovaFonte.nome.trim() || !nuovaFonte.url.trim()) return
    const dominioCalcolato = nuovaFonte.dominio.trim() ||
      (() => { try { return new URL(nuovaFonte.url).hostname.replace('www.', '') } catch { return '' } })()
    const r = await fetch('/api/admin/fonti', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...nuovaFonte, dominio: dominioCalcolato }),
    })
    if (r.ok) {
      const d = await r.json()
      setFonti((prev) => [...prev, d.fonte])
      setNuovaFonte({ nome: '', dominio: '', url: '' })
      setMsgFonti('Fonte aggiunta.')
    } else {
      setMsgFonti('Errore nel salvataggio.')
    }
  }

  async function toggleFonte(f: FonteEventi) {
    await fetch('/api/admin/fonti', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: f.id, attiva: !f.attiva }),
    })
    setFonti((prev) => prev.map((x) => x.id === f.id ? { ...x, attiva: !f.attiva } : x))
  }

  async function lanciaRicerca() {
    const fontiAttive = fonti.filter((f) => f.attiva)
    if (fontiAttive.length === 0) { setMsgFonti('Nessuna fonte attiva.'); return }
    setLanciando(true)
    setLogRicerca([`Avvio ricerca su ${fontiAttive.length} fonti...`])
    for (let i = 0; i < fontiAttive.length; i++) {
      const f = fontiAttive[i]
      setLogRicerca((prev) => [...prev, `⏳ ${f.nome}...`])
      try {
        // Trova l'indice globale nella lista completa (il backend usa l'indice della lista attiva ordinata)
        const idxGlobale = fonti.filter((x) => x.attiva).indexOf(f)
        const res = await fetch(`/api/cron/scopri-eventi?fonte=${idxGlobale}`)
        const data = await res.json()
        const riga = data.log?.[0] ?? `${f.nome}: completato`
        setLogRicerca((prev) => [...prev.slice(0, -1), riga])
      } catch {
        setLogRicerca((prev) => [...prev.slice(0, -1), `❌ ${f.nome}: errore di rete`])
      }
    }
    setLogRicerca((prev) => [...prev, '✅ Ricerca completata.'])
    setLanciando(false)
  }

  async function backfillPercorsi() {
    setBackfilling(true)
    setLogBackfill(['⏳ Analisi percorsi in corso (max 20 eventi per volta)...'])
    try {
      const res = await fetch('/api/admin/backfill-percorsi')
      const data = await res.json()
      if (data.error) setLogBackfill([`❌ ${data.error}`])
      else setLogBackfill(data.log ?? [data.messaggio ?? 'Completato'])
    } catch (e) {
      setLogBackfill([`❌ Errore di rete: ${e}`])
    }
    setBackfilling(false)
  }

  async function eliminaFonte(id: number) {
    if (!confirm('Eliminare questa fonte?')) return
    const r = await fetch('/api/admin/fonti', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    if (r.ok) setFonti((prev) => prev.filter((x) => x.id !== id))
  }

  const atletiFiltrati = atleti.filter((a) => {
    const matchCerca = a.nome_cognome.toLowerCase().includes(cerca.toLowerCase())
    const matchAttivo = mostraInattivi ? true : a.attivo
    return matchCerca && matchAttivo
  })

  async function cercaPerEvento(e: React.FormEvent) {
    e.preventDefault()
    if (!cercaEvento.trim()) return
    setLoadingEvento(true)
    setRisultatiEvento([])
    const r = await fetch(`/api/admin/registrazioni?cerca_evento=${encodeURIComponent(cercaEvento.trim())}`)
    const d = await r.json()
    setRisultatiEvento(d.registrazioni ?? [])
    setLoadingEvento(false)
  }

  return (
    <PageShell title="Pannello Admin" eyebrow="Amministrazione · Gestione campionato" wide>
      <div className="space-y-6">

        {/* ── Tab Navigation ─────────────────────────────────────────────── */}
        <div role="tablist" aria-label="Sezioni amministrazione" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1 bg-surface-2 rounded-event lg:rounded-pill p-1">
          {([
            { id: 'registrazioni',  label: 'Registrazioni' },
            { id: 'atleti',         label: 'Atleti' },
            { id: 'eventi',         label: 'Eventi' },
            { id: 'fonti',          label: 'Fonti AI' },
            { id: 'whatsapp',       label: 'WhatsApp' },
            { id: 'account-google', label: 'Account Google' },
          ] as const).map((tab) => {
            const active = tabAttiva === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTabAttiva(tab.id)}
                className={`min-h-[44px] px-3 rounded-date sm:rounded-pill text-[13px] tg-transition cursor-pointer ${
                  active
                    ? 'bg-primary text-on-primary font-semibold'
                    : 'text-primary font-medium hover:bg-surface/60'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* ── Pannello Account Google ────────────────────────────────────── */}
        {tabAttiva === 'account-google' && (
          <div className="bg-bg rounded-event border border-border p-4 sm:p-5">
            <AdminGoogleAccountsPanel />
          </div>
        )}

        {/* ── Pannello WhatsApp ───────────────────────────────────────────── */}
        {tabAttiva === 'whatsapp' && (
          <div className="bg-bg rounded-event border border-border p-4 sm:p-5">
            <AdminWhatsAppPanel />
          </div>
        )}

        {/* ── Pannello Eventi ──────────────────────────────────────────────── */}
        {tabAttiva === 'eventi' && (
          <div className="bg-bg rounded-event border border-border p-4 sm:p-5">
            <AdminEventiPanel />
          </div>
        )}

        {/* ── Ultime Registrazioni ─────────────────────────────────────── */}
        {tabAttiva === 'registrazioni' && (
        <div className="bg-bg rounded-event border border-border p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-surface-2">
            <h2 className="font-display text-[22px] font-semibold text-primary">Ultime Registrazioni</h2>
            <div className="flex items-center gap-2 flex-wrap justify-end">
              {lastRefresh && (
                <span className="text-[12px] text-text-muted">
                  Aggiornato {lastRefresh.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  {' '}· 30s
                </span>
              )}
              <button
                type="button"
                onClick={async () => {
                  if (!confirm('Ricalcola i punti di TUTTE le registrazioni in base alle tipologie attuali? L\'operazione può richiedere qualche secondo.')) return
                  const r = await fetch('/api/admin/ricalcola-punti', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) })
                  const d = await r.json()
                  if (r.ok) alert(`Ricalcolo completato: ${d.aggiornate} registrazioni aggiornate${d.errori > 0 ? ` (${d.errori} errori)` : ''}.`)
                  else alert('Errore: ' + d.error)
                  caricaTutteRegs()
                }}
                className="tg-btn-secondary"
              >
                Ricalcola punti
              </button>
              <button
                type="button"
                onClick={caricaTutteRegs}
                disabled={loadingTutte}
                className="tg-btn-primary"
              >
                {loadingTutte ? '...' : 'Aggiorna'}
              </button>
            </div>
          </div>

          {loadingTutte && tutteRegs.length === 0 ? (
            <div className="space-y-2" aria-label="Caricamento registrazioni">
              {[0, 1, 2].map((i) => <div key={i} className="tg-skeleton h-12 w-full" />)}
            </div>
          ) : tutteRegs.length === 0 ? (
            <div className="text-[14px] text-text-muted text-center py-8">Nessuna registrazione trovata.</div>
          ) : (
            <div className="overflow-x-auto bg-surface border border-border rounded-event">
              <table className="w-full text-[14px] text-left">
                <thead>
                  <tr className="border-b border-border bg-surface-2 text-[12px] text-text-muted">
                    <th className="py-3 px-3 font-semibold">Atleta</th>
                    <th className="py-3 px-3 font-semibold">Evento</th>
                    <th className="py-3 px-3 font-semibold">Tipologia</th>
                    <th className="py-3 px-3 font-semibold">Percorso</th>
                    <th className="py-3 px-3 font-semibold text-right">Data</th>
                    <th className="py-3 px-3 font-semibold text-right">Punti</th>
                    <th className="py-3 px-3 font-semibold text-right">Registrato</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-2">
                  {tutteRegs.map((r) => (
                    <tr key={r.id} className="hover:bg-bg tg-transition">
                      <td className="py-2.5 px-3 font-medium text-text whitespace-nowrap">{r.atleta}</td>
                      <td className="py-2.5 px-3 text-text-muted max-w-[200px] truncate" title={r.evento}>{r.evento}</td>
                      <td className="py-2.5 px-3">
                        <span className="tg-pill text-[11px] bg-bg whitespace-nowrap">
                          {r.tipologia ?? '—'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-text-muted whitespace-nowrap">{r.percorso}</td>
                      <td className="py-2.5 px-3 text-[12px] tg-tabular text-text-muted text-right whitespace-nowrap">
                        {r.data ? new Date(r.data).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-display font-semibold tg-tabular text-accent">{r.punti}</td>
                      <td className="py-2.5 px-3 text-right text-[12px] tg-tabular text-text-muted whitespace-nowrap">
                        {r.created_at ? new Date(r.created_at).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-[12px] text-text-muted p-3 text-right border-t border-surface-2">
                Ultime {tutteRegs.length} registrazioni
              </p>
            </div>
          )}
        </div>
        )}

        {/* ── Atleti + Dettaglio ──────────────────────────────────────── */}
        {tabAttiva === 'atleti' && (<>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Lista atleti */}
          <div className="bg-bg rounded-event border border-border p-4 space-y-3">
            <h2 className="font-display text-[22px] font-semibold text-primary">Atleti</h2>
            <div>
              <label htmlFor="admin-cerca-atleta" className="tg-label">Cerca atleta</label>
              <input
                id="admin-cerca-atleta"
                type="text"
                placeholder="Cerca atleta..."
                value={cerca}
                onChange={(e) => setCerca(e.target.value)}
                className="tg-input"
              />
            </div>
            <label className="flex items-center gap-2 min-h-[44px] text-[13px] text-text-muted cursor-pointer">
              <input
                type="checkbox"
                checked={mostraInattivi}
                onChange={(e) => setMostraInattivi(e.target.checked)}
                className="accent-primary w-4 h-4"
              />
              Mostra anche inattivi
            </label>
            {loading ? (
              <div className="space-y-2" aria-label="Caricamento atleti">
                {[0, 1, 2].map((i) => <div key={i} className="tg-skeleton h-12 w-full" />)}
              </div>
            ) : (
              <div className="divide-y divide-surface-2 max-h-96 overflow-y-auto bg-surface border border-border rounded-event">
                {atletiFiltrati.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => selezionaAtleta(a)}
                    className={`w-full min-h-[48px] text-left px-3.5 py-2.5 text-[14px] tg-transition flex items-center justify-between gap-2 cursor-pointer ${
                      atletaSelezionato?.id === a.id
                        ? 'bg-primary text-on-primary font-semibold'
                        : 'hover:bg-surface-2/60 text-text'
                    }`}
                  >
                    <span className={a.attivo ? '' : 'line-through opacity-60'}>{a.nome_cognome}</span>
                    <span className={`text-[12px] shrink-0 ${atletaSelezionato?.id === a.id ? 'text-on-primary-muted' : 'text-text-muted'}`}>
                      {a.categoria_corrente === 'AMATORI' ? 'AM' : 'CT'}
                    </span>
                  </button>
                ))}
                {atletiFiltrati.length === 0 && (
                  <div className="text-[14px] text-text-muted text-center py-6">Nessun atleta trovato</div>
                )}
              </div>
            )}
          </div>

          {/* Dettaglio atleta */}
          <div className="bg-bg rounded-event border border-border p-4">
            {!atletaSelezionato ? (
              <div className="text-[14px] text-text-muted text-center py-12">
                Seleziona un atleta
              </div>
            ) : (
              <div className="space-y-3.5">
                <h2 className="font-display text-[22px] font-semibold text-primary truncate">{atletaSelezionato.nome_cognome}</h2>

                <div className="flex items-center justify-between p-3.5 bg-surface border border-border rounded-date">
                  <span className="text-[14px] text-text font-medium">
                    {atletaSelezionato.attivo ? 'Atleta attivo' : 'Atleta inattivo'}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleAttivo(atletaSelezionato)}
                    className={atletaSelezionato.attivo ? 'tg-btn-accent-outline' : 'tg-btn-secondary'}
                  >
                    {atletaSelezionato.attivo ? 'Disattiva' : 'Riattiva'}
                  </button>
                </div>

                <div>
                  <label htmlFor="admin-cat-corrente" className="tg-label">Categoria corrente</label>
                  <select
                    id="admin-cat-corrente"
                    value={editAtleta.categoria_corrente ?? ''}
                    onChange={(e) => setEditAtleta((p) => ({ ...p, categoria_corrente: e.target.value }))}
                    className="tg-input"
                  >
                    <option value="AMATORI">Amatori</option>
                    <option value="CICLOTURISTI">Cicloturisti</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="admin-cat-prossima" className="tg-label">Categoria prossima stagione</label>
                  <select
                    id="admin-cat-prossima"
                    value={editAtleta.categoria_prossima ?? ''}
                    onChange={(e) => setEditAtleta((p) => ({ ...p, categoria_prossima: e.target.value }))}
                    className="tg-input"
                  >
                    <option value="AMATORI">Amatori</option>
                    <option value="CICLOTURISTI">Cicloturisti</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="admin-tessera" className="tg-label">Numero tessera</label>
                  <input
                    id="admin-tessera"
                    type="text"
                    value={editAtleta.numero_tessera ?? ''}
                    onChange={(e) => setEditAtleta((p) => ({ ...p, numero_tessera: e.target.value }))}
                    placeholder="es. 12345"
                    className="tg-input tg-tabular"
                  />
                </div>

                <button
                  type="button"
                  onClick={salvaAtleta}
                  className="tg-btn-primary w-full"
                >
                  Salva modifiche
                </button>
                {msg && <div className="text-[13px] text-center text-primary font-medium">{msg}</div>}
              </div>
            )}
          </div>
        </div>

        {/* ── Ricerca globale per evento ─────────────────────── */}
        <div className="bg-bg rounded-event border border-border p-4 space-y-3">
          <h2 className="font-display text-[22px] font-semibold text-primary">Cerca registrazioni per evento</h2>
          <form onSubmit={cercaPerEvento} className="flex gap-[10px]">
            <input
              type="text"
              aria-label="Cerca registrazioni per evento"
              placeholder="Es. Brontolo Bike Day, Greenlands..."
              value={cercaEvento}
              onChange={(e) => setCercaEvento(e.target.value)}
              className="tg-input flex-1"
            />
            <button
              type="submit"
              disabled={loadingEvento}
              className="tg-btn-primary px-5"
            >
              {loadingEvento ? '...' : 'Cerca'}
            </button>
          </form>
          {risultatiEvento.length > 0 && (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              <div className="text-[12px] text-text-muted">
                {risultatiEvento.length} registrazioni trovate
              </div>
              {risultatiEvento.map((r) => (
                <div key={r.id} className="bg-surface border border-border rounded-date px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-text text-[14px] truncate">{r.atleta}</div>
                    <div className="text-[12px] text-text-muted tg-tabular">{r.evento} · {r.km} km · +{r.dislivello_m} m</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {editRegId === r.id ? (
                      <>
                        <input
                          type="number"
                          aria-label="Modifica punti"
                          value={editPunti}
                          onChange={(e) => setEditPunti(e.target.value)}
                          className="tg-input w-20 text-center tg-tabular"
                        />
                        <button type="button" onClick={() => salvaPunti(r.id)} className="min-h-[44px] px-2 text-[13px] font-semibold text-primary cursor-pointer">OK</button>
                        <button type="button" onClick={() => setEditRegId(null)} className="min-h-[44px] px-2 text-[13px] text-text-muted cursor-pointer" aria-label="Annulla">Annulla</button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => { setEditRegId(r.id); setEditPunti(String(r.punti)) }}
                          className="min-h-[44px] px-2 font-display font-semibold text-primary text-[15px] hover:text-accent cursor-pointer tg-tabular"
                        >
                          {r.punti} pt
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm(`Eliminare registrazione di ${r.atleta}?`)) return
                            const res = await fetch('/api/admin/registrazioni', { method: 'DELETE', headers: {'Content-Type':'application/json'}, body: JSON.stringify({id: r.id}) })
                            if (res.ok) setRisultatiEvento(prev => prev.filter(x => x.id !== r.id))
                          }}
                          className="min-h-[44px] px-2 text-[13px] font-medium text-accent hover:underline cursor-pointer"
                        >
                          Elimina
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {risultatiEvento.length === 0 && !loadingEvento && cercaEvento && (
            <div className="text-[14px] text-text-muted text-center py-3">Nessuna registrazione trovata</div>
          )}
        </div>
        </>)}

        {/* Fonti eventi */}
        {tabAttiva === 'fonti' && (
        <div className="bg-bg rounded-event border border-border p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-surface-2">
            <h2 className="font-display text-[22px] font-semibold text-primary">Siti fonte eventi</h2>
            <div className="flex gap-2 flex-wrap">
              <button
                type="button"
                onClick={backfillPercorsi}
                disabled={backfilling || lanciando}
                className="tg-btn-secondary"
              >
                {backfilling ? 'Analisi...' : 'Completa percorsi'}
              </button>
              <button
                type="button"
                onClick={lanciaRicerca}
                disabled={lanciando || backfilling}
                className="tg-btn-primary"
              >
                {lanciando ? 'In corso...' : 'Lancia ricerca'}
              </button>
            </div>
          </div>

          {logBackfill.length > 0 && (
            <div className="bg-surface-2 rounded-date p-3 space-y-1">
              {logBackfill.map((riga, i) => (
                <div key={i} className="text-[12px] text-text">{riga}</div>
              ))}
            </div>
          )}

          {logRicerca.length > 0 && (
            <div className="bg-surface border border-border rounded-date p-3 space-y-1">
              {logRicerca.map((riga, i) => (
                <div key={i} className="text-[12px] text-text">{riga}</div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            {fonti.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-2 bg-surface border border-border rounded-date px-3.5 py-2.5">
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-[14px] text-text">{f.nome}</div>
                  <a href={f.url} target="_blank" rel="noopener noreferrer"
                    className="text-[12px] text-accent hover:underline truncate block">{f.url}</a>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleFonte(f)}
                    className={`min-h-[44px] px-3 rounded-pill text-[12px] font-medium border cursor-pointer tg-transition ${
                      f.attiva
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-bg text-text-muted border-border-strong'
                    }`}
                  >
                    {f.attiva ? 'Attiva' : 'Disattiva'}
                  </button>
                  <button type="button" onClick={() => eliminaFonte(f.id)} className="min-h-[44px] px-2 text-[13px] font-medium text-accent hover:underline cursor-pointer">
                    Elimina
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-surface-2 pt-4 space-y-3">
            <h3 className="font-display text-[18px] font-semibold text-primary">Aggiungi sito</h3>
            <div className="space-y-2.5">
              <div>
                <label htmlFor="fonte-nome" className="tg-label">Nome</label>
                <input
                  id="fonte-nome"
                  type="text"
                  placeholder="Nome (es. Fiab)"
                  value={nuovaFonte.nome}
                  onChange={(e) => setNuovaFonte((p) => ({ ...p, nome: e.target.value }))}
                  className="tg-input"
                />
              </div>
              <div>
                <label htmlFor="fonte-url" className="tg-label">URL</label>
                <input
                  id="fonte-url"
                  type="url"
                  placeholder="URL (es. https://www.fiab.it/calendario)"
                  value={nuovaFonte.url}
                  onChange={(e) => setNuovaFonte((p) => ({ ...p, url: e.target.value }))}
                  className="tg-input"
                />
              </div>
              <button
                type="button"
                onClick={aggiungiFonte}
                disabled={!nuovaFonte.nome.trim() || !nuovaFonte.url.trim()}
                className="tg-btn-primary w-full"
              >
                Aggiungi fonte
              </button>
              {msgFonti && <div className="text-[13px] text-center text-text-muted">{msgFonti}</div>}
            </div>
          </div>
        </div>
        )}

        {/* Registrazioni atleta selezionato */}
        {tabAttiva === 'atleti' && atletaSelezionato && (
          <div className="bg-bg rounded-event border border-border p-4 space-y-3">
            <h2 className="font-display text-[22px] font-semibold text-primary">
              Registrazioni di {atletaSelezionato.nome_cognome}
            </h2>
            {loadingRegs ? (
              <div className="space-y-2"><div className="tg-skeleton h-14 w-full" /></div>
            ) : regs.length === 0 ? (
              <div className="text-[14px] text-text-muted text-center py-4">Nessuna registrazione</div>
            ) : (
              <div className="space-y-2">
                {regs.map((r) => (
                  <div key={r.id} className="bg-surface border border-border rounded-date px-3.5 py-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="text-[12px] font-medium text-accent">
                          {r.data ? new Date(r.data + 'T12:00:00').toLocaleDateString('it-IT') : '—'}
                        </div>
                        <div className="font-semibold text-text text-[14px] truncate">{r.evento}</div>
                        <div className="text-[12px] text-text-muted tg-tabular">{r.percorso} · {r.km} km</div>
                        {!r.completato && (
                          <div className="text-[12px] text-accent mt-0.5">Parziale · {r.km_effettivi} km</div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {editRegId === r.id ? (
                          <>
                            <input
                              type="number"
                              aria-label="Modifica punti"
                              value={editPunti}
                              onChange={(e) => setEditPunti(e.target.value)}
                              className="tg-input w-20 text-center tg-tabular"
                            />
                            <button
                              type="button"
                              onClick={() => salvaPunti(r.id)}
                              className="min-h-[44px] px-2 text-[13px] font-semibold text-primary cursor-pointer"
                            >
                              OK
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditRegId(null)}
                              className="min-h-[44px] px-2 text-[13px] text-text-muted cursor-pointer"
                            >
                              Annulla
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => { setEditRegId(r.id); setEditPunti(String(r.punti)) }}
                              className="min-h-[44px] px-2 font-display font-semibold text-primary text-[15px] hover:text-accent cursor-pointer tg-tabular"
                            >
                              {r.punti} pt
                            </button>
                            <button
                              type="button"
                              onClick={() => eliminaRegistrazione(r.id)}
                              className="min-h-[44px] px-2 text-[13px] font-medium text-accent hover:underline cursor-pointer"
                            >
                              Elimina
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </PageShell>
  )
}
