'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import PageShell from '@/components/PageShell'
import AdminEventiPanel from './AdminEventiPanel'
import AdminWhatsAppPanel from './AdminWhatsAppPanel'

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
  const [tabAttiva, setTabAttiva] = useState<'registrazioni' | 'atleti' | 'fonti' | 'eventi' | 'whatsapp'>('registrazioni')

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
    <PageShell title="Pannello Admin" eyebrow="AMMINISTRAZIONE · BACKOFFICE" wide>
      <div className="space-y-6">

        {/* ── Tab Navigation ─────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1 border border-[#DDD9CE] rounded-xl p-1 bg-[#FAF9F6]">
          {([
            { id: 'registrazioni', label: '01 · Registrazioni' },
            { id: 'atleti',        label: '02 · Atleti' },
            { id: 'eventi',        label: '03 · Eventi' },
            { id: 'fonti',         label: '04 · Fonti AI' },
            { id: 'whatsapp',      label: '05 · WhatsApp' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setTabAttiva(tab.id)}
              className={`py-2 px-2 rounded-lg font-mono text-[10.5px] uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                tabAttiva === tab.id
                  ? 'bg-[#141512] text-[#FAF9F6]'
                  : 'text-[#5C5E56] hover:text-[#141512] hover:bg-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── Pannello WhatsApp ───────────────────────────────────────────── */}
        {tabAttiva === 'whatsapp' && (
          <div className="bg-[#FAF9F6] rounded-xl border border-[#DDD9CE] p-4 sm:p-5">
            <AdminWhatsAppPanel />
          </div>
        )}

        {/* ── Pannello Eventi ──────────────────────────────────────────────── */}
        {tabAttiva === 'eventi' && (
          <div className="bg-[#FAF9F6] rounded-xl border border-[#DDD9CE] p-4 sm:p-5">
            <AdminEventiPanel />
          </div>
        )}

        {/* ── Ultime Registrazioni ─────────────────────────────────────── */}
        {tabAttiva === 'registrazioni' && (
        <div className="bg-[#FAF9F6] rounded-xl border border-[#DDD9CE] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b-2 border-[#4E5D3E]">
            <h2 className="bb-eyebrow text-[#4E5D3E]">Ultime Registrazioni</h2>
            <div className="flex items-center gap-2 flex-wrap justify-end">
              {lastRefresh && (
                <span className="font-mono text-[10px] text-[#8C8E85]">
                  Aggiornato {lastRefresh.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  {' '}· 30s
                </span>
              )}
              <button
                onClick={async () => {
                  if (!confirm('Ricalcola i punti di TUTTE le registrazioni in base alle tipologie attuali? L\'operazione può richiedere qualche secondo.')) return
                  const r = await fetch('/api/admin/ricalcola-punti', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) })
                  const d = await r.json()
                  if (r.ok) alert(`Ricalcolo completato: ${d.aggiornate} registrazioni aggiornate${d.errori > 0 ? ` (${d.errori} errori)` : ''}.`)
                  else alert('Errore: ' + d.error)
                  caricaTutteRegs()
                }}
                className="font-mono text-[10px] uppercase tracking-[0.1em] bg-white text-[#6D3B8E] border border-[#6D3B8E]/40 rounded-lg px-3 py-1.5 hover:bg-[#6D3B8E] hover:text-white transition-colors cursor-pointer"
              >
                Ricalcola punti
              </button>
              <button
                onClick={caricaTutteRegs}
                disabled={loadingTutte}
                className="font-mono text-[10px] uppercase tracking-[0.1em] bg-[#141512] text-[#FAF9F6] rounded-lg px-3 py-1.5 hover:bg-[#4E5D3E] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loadingTutte ? '...' : 'Aggiorna'}
              </button>
            </div>
          </div>

          {loadingTutte && tutteRegs.length === 0 ? (
            <div className="font-mono text-xs uppercase tracking-[0.1em] text-[#8C8E85] text-center py-8">Caricamento...</div>
          ) : tutteRegs.length === 0 ? (
            <div className="font-mono text-xs uppercase tracking-[0.1em] text-[#8C8E85] text-center py-8">Nessuna registrazione trovata.</div>
          ) : (
            <div className="overflow-x-auto bg-white border border-[#E4E0D6] rounded-xl">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[#DDD9CE] bg-[#FAF9F6] font-mono text-[10px] text-[#5C5E56] uppercase tracking-[0.1em]">
                    <th className="py-2.5 px-3 font-medium">Atleta</th>
                    <th className="py-2.5 px-3 font-medium">Evento</th>
                    <th className="py-2.5 px-3 font-medium">Tipologia</th>
                    <th className="py-2.5 px-3 font-medium">Percorso</th>
                    <th className="py-2.5 px-3 font-medium text-right">Data</th>
                    <th className="py-2.5 px-3 font-medium text-right">Punti</th>
                    <th className="py-2.5 px-3 font-medium text-right">Registrato</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE6DD]">
                  {tutteRegs.map((r) => (
                    <tr key={r.id} className="hover:bg-[#FAF9F6] transition-colors">
                      <td className="py-2.5 px-3 font-medium text-[#141512] whitespace-nowrap">{r.atleta}</td>
                      <td className="py-2.5 px-3 text-[#5C5E56] max-w-[200px] truncate" title={r.evento}>{r.evento}</td>
                      <td className="py-2.5 px-3">
                        <span className="font-mono text-[10px] uppercase tracking-[0.06em] bg-[#EEF1EA] text-[#4E5D3E] rounded-full px-2 py-0.5 whitespace-nowrap">
                          {r.tipologia ?? '—'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[#5C5E56] whitespace-nowrap">{r.percorso}</td>
                      <td className="py-2.5 px-3 font-mono text-xs tabular-nums text-[#5C5E56] text-right whitespace-nowrap">
                        {r.data ? new Date(r.data).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-[#6D3B8E]">{r.punti}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-[11px] tabular-nums text-[#8C8E85] whitespace-nowrap">
                        {r.created_at ? new Date(r.created_at).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#8C8E85] p-2.5 text-right border-t border-[#EAE6DD]">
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
          <div className="bg-[#FAF9F6] rounded-xl border border-[#DDD9CE] p-4">
            <h2 className="bb-eyebrow text-[#4E5D3E] mb-3">Atleti</h2>
            <input
              type="text"
              placeholder="Cerca atleta..."
              value={cerca}
              onChange={(e) => setCerca(e.target.value)}
              className="bb-input w-full px-3 py-2 text-sm mb-2.5"
            />
            <label className="flex items-center gap-2 font-mono text-[11px] text-[#5C5E56] mb-3 cursor-pointer">
              <input
                type="checkbox"
                checked={mostraInattivi}
                onChange={(e) => setMostraInattivi(e.target.checked)}
                className="accent-[#6D3B8E]"
              />
              Mostra anche inattivi
            </label>
            {loading ? (
              <div className="font-mono text-xs uppercase text-[#8C8E85] text-center py-4">Caricamento...</div>
            ) : (
              <div className="divide-y divide-[#EAE6DD] max-h-96 overflow-y-auto bg-white border border-[#E4E0D6] rounded-xl">
                {atletiFiltrati.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => selezionaAtleta(a)}
                    className={`w-full text-left px-3.5 py-2.5 text-sm transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      atletaSelezionato?.id === a.id
                        ? 'bg-[#141512] text-[#FAF9F6]'
                        : 'hover:bg-[#EEF1EA]/60 text-[#141512]'
                    }`}
                  >
                    <span className={a.attivo ? '' : 'line-through opacity-50'}>{a.nome_cognome}</span>
                    <span className={`font-mono text-[10px] shrink-0 ${atletaSelezionato?.id === a.id ? 'text-[#D4FF00]' : 'text-[#6D3B8E]'}`}>
                      {a.categoria_corrente === 'AMATORI' ? 'AM' : 'CT'}
                    </span>
                  </button>
                ))}
                {atletiFiltrati.length === 0 && (
                  <div className="font-mono text-xs text-[#8C8E85] text-center py-4">Nessun atleta trovato</div>
                )}
              </div>
            )}
          </div>

          {/* Dettaglio atleta */}
          <div className="bg-[#FAF9F6] rounded-xl border border-[#DDD9CE] p-4">
            {!atletaSelezionato ? (
              <div className="font-mono text-xs uppercase tracking-[0.1em] text-[#8C8E85] text-center py-12">
                Seleziona un atleta
              </div>
            ) : (
              <div>
                <h2 className="font-semibold text-[#141512] text-base mb-3 truncate">{atletaSelezionato.nome_cognome}</h2>

                {/* Stato attivo */}
                <div className="flex items-center justify-between mb-4 p-3 bg-white border border-[#E4E0D6] rounded-lg">
                  <span className="font-mono text-xs uppercase tracking-[0.08em] text-[#5C5E56]">
                    {atletaSelezionato.attivo ? 'Atleta attivo' : 'Atleta inattivo'}
                  </span>
                  <button
                    onClick={() => toggleAttivo(atletaSelezionato)}
                    className={`font-mono text-[10px] uppercase tracking-[0.1em] px-3 py-1 rounded-full border transition-colors cursor-pointer ${
                      atletaSelezionato.attivo
                        ? 'bg-[#F3EDF7] text-[#6D3B8E] border-[#6D3B8E]/35 hover:bg-[#6D3B8E] hover:text-white'
                        : 'bg-[#EEF1EA] text-[#4E5D3E] border-[#4E5D3E]/35 hover:bg-[#4E5D3E] hover:text-white'
                    }`}
                  >
                    {atletaSelezionato.attivo ? 'Disattiva' : 'Riattiva'}
                  </button>
                </div>

                {/* Categoria */}
                <div className="mb-3">
                  <label className="bb-eyebrow block mb-1">Categoria corrente</label>
                  <select
                    value={editAtleta.categoria_corrente ?? ''}
                    onChange={(e) => setEditAtleta((p) => ({ ...p, categoria_corrente: e.target.value }))}
                    className="bb-input w-full px-3 py-2 text-sm"
                  >
                    <option value="AMATORI">Amatori</option>
                    <option value="CICLOTURISTI">Cicloturisti</option>
                  </select>
                </div>

                <div className="mb-3">
                  <label className="bb-eyebrow block mb-1">Categoria prossima stagione</label>
                  <select
                    value={editAtleta.categoria_prossima ?? ''}
                    onChange={(e) => setEditAtleta((p) => ({ ...p, categoria_prossima: e.target.value }))}
                    className="bb-input w-full px-3 py-2 text-sm"
                  >
                    <option value="AMATORI">Amatori</option>
                    <option value="CICLOTURISTI">Cicloturisti</option>
                  </select>
                </div>

                {/* Numero tessera */}
                <div className="mb-4">
                  <label className="bb-eyebrow block mb-1">Numero tessera</label>
                  <input
                    type="text"
                    value={editAtleta.numero_tessera ?? ''}
                    onChange={(e) => setEditAtleta((p) => ({ ...p, numero_tessera: e.target.value }))}
                    placeholder="es. 12345"
                    className="bb-input w-full px-3 py-2 text-sm font-mono"
                  />
                </div>

                <button
                  onClick={salvaAtleta}
                  className="bb-btn-primary w-full text-xs py-2.5 mb-2 cursor-pointer"
                >
                  Salva modifiche
                </button>
                {msg && <div className="font-mono text-[11px] text-center text-[#4E5D3E]">{msg}</div>}
              </div>
            )}
          </div>
        </div>

        {/* ── Ricerca globale per evento ─────────────────────── */}
        <div className="bg-[#FAF9F6] rounded-xl border border-[#DDD9CE] p-4 mt-5">
          <h2 className="bb-eyebrow text-[#4E5D3E] mb-3">Cerca registrazioni per evento</h2>
          <form onSubmit={cercaPerEvento} className="flex gap-2 mb-3">
            <input
              type="text"
              placeholder="Es. Brontolo Bike Day, Greenlands..."
              value={cercaEvento}
              onChange={(e) => setCercaEvento(e.target.value)}
              className="bb-input flex-1 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={loadingEvento}
              className="bb-btn-primary text-xs px-4 py-2 disabled:opacity-50 cursor-pointer"
            >
              {loadingEvento ? '...' : 'Cerca'}
            </button>
          </form>
          {risultatiEvento.length > 0 && (
            <div className="space-y-1.5 max-h-80 overflow-y-auto">
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#8C8E85] mb-1">
                {risultatiEvento.length} registrazioni trovate
              </div>
              {risultatiEvento.map((r) => (
                <div key={r.id} className="bg-white border border-[#E4E0D6] rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-[#141512] text-sm truncate">{r.atleta}</div>
                    <div className="font-mono text-[11px] text-[#5C5E56]">{r.evento} · {r.km} KM · +{r.dislivello_m} M</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {editRegId === r.id ? (
                      <>
                        <input
                          type="number"
                          value={editPunti}
                          onChange={(e) => setEditPunti(e.target.value)}
                          className="bb-input w-16 px-2 py-1 text-xs font-mono text-center"
                        />
                        <button onClick={() => salvaPunti(r.id)} className="font-mono text-xs text-[#4E5D3E] font-semibold hover:underline cursor-pointer">OK</button>
                        <button onClick={() => setEditRegId(null)} className="font-mono text-xs text-[#8C8E85] hover:underline cursor-pointer">×</button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => { setEditRegId(r.id); setEditPunti(String(r.punti)) }}
                          className="font-mono font-semibold text-[#6D3B8E] text-xs hover:underline cursor-pointer"
                        >
                          {r.punti} PT
                        </button>
                        <button
                          onClick={async () => {
                            if (!confirm(`Eliminare registrazione di ${r.atleta}?`)) return
                            const res = await fetch('/api/admin/registrazioni', { method: 'DELETE', headers: {'Content-Type':'application/json'}, body: JSON.stringify({id: r.id}) })
                            if (res.ok) setRisultatiEvento(prev => prev.filter(x => x.id !== r.id))
                          }}
                          className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#6D3B8E] hover:underline cursor-pointer ml-1"
                          title="Elimina"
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
            <div className="font-mono text-xs text-[#8C8E85] text-center py-3">Nessuna registrazione trovata</div>
          )}
        </div>
        </>)}

        {/* Fonti eventi */}
        {tabAttiva === 'fonti' && (
        <div className="bg-[#FAF9F6] rounded-xl border border-[#DDD9CE] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b-2 border-[#4E5D3E]">
            <h2 className="bb-eyebrow text-[#4E5D3E]">Siti fonte eventi</h2>
            <div className="flex gap-2">
              <button
                onClick={backfillPercorsi}
                disabled={backfilling || lanciando}
                className="font-mono text-[10px] uppercase tracking-[0.1em] px-3 py-1.5 rounded-lg bg-[#6D3B8E] text-white disabled:opacity-50 hover:bg-[#542B70] transition-colors cursor-pointer"
              >
                {backfilling ? 'Analisi...' : 'Completa percorsi'}
              </button>
              <button
                onClick={lanciaRicerca}
                disabled={lanciando || backfilling}
                className="bb-btn-primary text-[10px] px-3 py-1.5 disabled:opacity-50 cursor-pointer"
              >
                {lanciando ? 'In corso...' : 'Lancia ricerca'}
              </button>
            </div>
          </div>

          {logBackfill.length > 0 && (
            <div className="mb-4 bg-[#F3EDF7] border border-[#DFD2EA] rounded-xl p-3 flex flex-col gap-1">
              {logBackfill.map((riga, i) => (
                <div key={i} className="text-xs text-[#141512] font-mono">{riga}</div>
              ))}
            </div>
          )}

          {logRicerca.length > 0 && (
            <div className="mb-4 bg-white border border-[#DDD9CE] rounded-xl p-3 flex flex-col gap-1">
              {logRicerca.map((riga, i) => (
                <div key={i} className="text-xs text-[#141512] font-mono">{riga}</div>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-2 mb-5">
            {fonti.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-2 bg-white border border-[#E4E0D6] rounded-lg px-3.5 py-2.5">
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm text-[#141512]">{f.nome}</div>
                  <a href={f.url} target="_blank" rel="noopener noreferrer"
                    className="font-mono text-[11px] text-[#6D3B8E] hover:underline truncate block">{f.url}</a>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => toggleFonte(f)}
                    className={`font-mono text-[10px] uppercase tracking-[0.08em] px-2.5 py-0.5 rounded-full border cursor-pointer ${
                      f.attiva
                        ? 'text-[#4E5D3E] border-[#4E5D3E]/35 bg-[#EEF1EA]'
                        : 'text-[#8C8E85] border-[#DDD9CE] bg-[#FAF9F6]'
                    }`}
                  >
                    {f.attiva ? 'attiva' : 'disattiva'}
                  </button>
                  <button onClick={() => eliminaFonte(f.id)} className="font-mono text-[10px] uppercase text-[#6D3B8E] hover:underline cursor-pointer">
                    Elimina
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-[#DDD9CE] pt-4">
            <div className="bb-eyebrow mb-2.5">Aggiungi sito</div>
            <div className="flex flex-col gap-2">
              <input
                type="text"
                placeholder="Nome (es. Fiab)"
                value={nuovaFonte.nome}
                onChange={(e) => setNuovaFonte((p) => ({ ...p, nome: e.target.value }))}
                className="bb-input px-3 py-2 text-sm"
              />
              <input
                type="url"
                placeholder="URL (es. https://www.fiab.it/calendario)"
                value={nuovaFonte.url}
                onChange={(e) => setNuovaFonte((p) => ({ ...p, url: e.target.value }))}
                className="bb-input px-3 py-2 text-sm font-mono"
              />
              <button
                onClick={aggiungiFonte}
                disabled={!nuovaFonte.nome.trim() || !nuovaFonte.url.trim()}
                className="bb-btn-primary text-xs py-2.5 disabled:opacity-40 cursor-pointer"
              >
                Aggiungi fonte
              </button>
              {msgFonti && <div className="font-mono text-[11px] text-center text-[#5C5E56]">{msgFonti}</div>}
            </div>
          </div>
        </div>
        )}

        {/* Registrazioni atleta selezionato */}
        {tabAttiva === 'atleti' && atletaSelezionato && (
          <div className="bg-[#FAF9F6] rounded-xl border border-[#DDD9CE] p-4 mt-5">
            <h2 className="bb-eyebrow text-[#4E5D3E] mb-3">
              Registrazioni di {atletaSelezionato.nome_cognome}
            </h2>
            {loadingRegs ? (
              <div className="font-mono text-xs text-[#8C8E85] text-center py-4">Caricamento...</div>
            ) : regs.length === 0 ? (
              <div className="font-mono text-xs text-[#8C8E85] text-center py-4">Nessuna registrazione</div>
            ) : (
              <div className="flex flex-col gap-2">
                {regs.map((r) => (
                  <div key={r.id} className="bg-white border border-[#E4E0D6] rounded-lg px-3.5 py-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="font-mono text-[10px] text-[#4E5D3E]">
                          {r.data ? new Date(r.data + 'T12:00:00').toLocaleDateString('it-IT') : '—'}
                        </div>
                        <div className="font-medium text-[#141512] text-sm truncate">{r.evento}</div>
                        <div className="font-mono text-[11px] text-[#5C5E56]">{r.percorso} · {r.km} KM</div>
                        {!r.completato && (
                          <div className="font-mono text-[10px] uppercase text-[#8C6239] mt-0.5">parziale · {r.km_effettivi} KM</div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {editRegId === r.id ? (
                          <>
                            <input
                              type="number"
                              value={editPunti}
                              onChange={(e) => setEditPunti(e.target.value)}
                              className="bb-input w-16 px-2 py-1 text-xs font-mono text-center"
                            />
                            <button
                              onClick={() => salvaPunti(r.id)}
                              className="font-mono text-xs text-[#4E5D3E] font-semibold hover:underline cursor-pointer"
                            >
                              OK
                            </button>
                            <button
                              onClick={() => setEditRegId(null)}
                              className="font-mono text-xs text-[#8C8E85] hover:underline cursor-pointer"
                            >
                              ×
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => { setEditRegId(r.id); setEditPunti(String(r.punti)) }}
                              className="font-mono font-semibold text-[#6D3B8E] text-xs hover:underline cursor-pointer"
                            >
                              {r.punti} PT
                            </button>
                            <button
                              onClick={() => eliminaRegistrazione(r.id)}
                              className="font-mono text-[10px] uppercase text-[#6D3B8E] hover:underline cursor-pointer ml-1"
                              title="Elimina"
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
