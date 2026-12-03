'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

// ── Tipi ─────────────────────────────────────────────────────────────────────

export type PercorsoEvento = {
  nome: string
  km: number | null
  dislivello: number | null
  tipologia: string | null
}

export type EventoUnificato = {
  id: string
  sorgente: 'ricercato' | 'db'
  nome: string
  data: string | null
  data_fine: string | null
  luogo: string | null
  tipologia: string | null
  url: string | null
  percorsi: PercorsoEvento[]
  immagine_url?: string | null
  isLibero?: boolean
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const MESI_BREVE = ['GEN', 'FEB', 'MAR', 'APR', 'MAG', 'GIU', 'LUG', 'AGO', 'SET', 'OTT', 'NOV', 'DIC']

function estraiDataBox(data: string | null): { giorno: string; mese: string } {
  if (!data) return { giorno: '—', mese: 'TBD' }
  const d = new Date(data + 'T12:00:00')
  return {
    giorno: String(d.getDate()).padStart(2, '0'),
    mese: MESI_BREVE[d.getMonth()] ?? '',
  }
}

function formatDataFine(data: string | null, dataFine: string | null): string | null {
  if (!data || !dataFine || dataFine === data) return null
  const d = new Date(dataFine + 'T12:00:00')
  return `fino al ${d.getDate()} ${MESI_BREVE[d.getMonth()]?.toLowerCase() ?? ''}`
}

function isProssimo(data: string | null): boolean {
  if (!data) return true
  const oggi = new Date()
  oggi.setHours(0, 0, 0, 0)
  return new Date(data + 'T00:00:00') >= oggi
}

// ── PercorsoRow ──────────────────────────────────────────────────────────────

function PercorsoRow({
  percorso,
  evento,
  onRegistra,
}: {
  percorso: PercorsoEvento
  evento: EventoUnificato
  onRegistra: (ev: EventoUnificato, p: PercorsoEvento) => void
}) {
  const dettagli = [
    percorso.km != null && Number(percorso.km) > 0 ? `${percorso.km} km` : null,
    percorso.dislivello != null && Number(percorso.dislivello) > 0 ? `+${percorso.dislivello} m` : null,
  ].filter(Boolean).join(' · ') || 'Dati non disponibili'

  return (
    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-bg border border-border rounded-date">
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-semibold text-text leading-snug truncate">
          {percorso.nome || 'Percorso unico'}
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-1">
          <span className="text-[12px] text-text-muted tg-tabular">
            {dettagli}
          </span>
          {percorso.tipologia && (
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-pill border border-border-strong text-text bg-surface">
              {percorso.tipologia}
            </span>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onRegistra(evento, percorso)}
        className="shrink-0 min-h-[44px] px-3.5 rounded-input bg-primary hover:bg-primary-hover text-on-primary text-[13px] font-semibold tg-transition cursor-pointer whitespace-nowrap"
      >
        + Registra
      </button>
    </div>
  )
}

// ── EventoCard (con data) ─────────────────────────────────────────────────────

function EventoCard({
  evento,
  onRegistra,
}: {
  evento: EventoUnificato
  onRegistra: (ev: EventoUnificato, p?: PercorsoEvento) => void
}) {
  const [aperto, setAperto] = useState(false)
  const haPercorsi = evento.percorsi.length > 0
  const { giorno, mese } = estraiDataBox(evento.data)
  const fineLabel = formatDataFine(evento.data, evento.data_fine)

  const metaParts: string[] = []
  if (evento.luogo) metaParts.push(evento.luogo)
  if (haPercorsi) {
    metaParts.push(`${evento.percorsi.length} percors${evento.percorsi.length > 1 ? 'i' : 'o'}`)
  }
  if (fineLabel) metaParts.push(fineLabel)

  return (
    <article className="shrink-0 bg-surface rounded-event shadow-subtle overflow-hidden">
      <button
        type="button"
        onClick={() => setAperto(!aperto)}
        aria-expanded={aperto}
        className="w-full min-h-[68px] px-[14px] py-[12px] flex items-center gap-[14px] text-left hover:bg-surface-2/40 tg-transition cursor-pointer"
      >
        {/* Riquadro data largo 50px */}
        <div
          aria-hidden="true"
          className="w-[50px] shrink-0 border border-border rounded-date py-1.5 px-1 flex flex-col items-center justify-center bg-surface"
        >
          <span className="font-display text-[22px] font-extrabold leading-none text-primary tg-tabular">
            {giorno}
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-accent mt-1 leading-none">
            {mese}
          </span>
        </div>

        {/* Nome evento + meta */}
        <div className="flex-1 min-w-0">
          <div className="text-[15px] font-semibold text-text leading-[1.3] truncate">
            {evento.nome}
          </div>
          {metaParts.length > 0 && (
            <div className="text-[12px] text-text-muted mt-1 truncate">
              {metaParts.join(' · ')}
            </div>
          )}
        </div>

        {/* Freccia ruotabile in --text-muted */}
        <span
          aria-hidden="true"
          className={`w-6 h-6 flex items-center justify-center text-text-muted shrink-0 ${
            aperto ? 'rotate-180' : ''
          }`}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>

      {/* Dettagli espansi */}
      {aperto && (
        <div className="px-[14px] pb-[14px] pt-3 border-t border-surface-2 space-y-[10px]">
          {evento.immagine_url && (
            <img
              src={evento.immagine_url}
              alt={evento.nome}
              className="w-full rounded-date max-h-40 object-cover border border-border bg-surface-2"
            />
          )}

          {haPercorsi ? (
            <div className="space-y-2">
              {evento.percorsi.map((p, i) => (
                <PercorsoRow key={i} percorso={p} evento={evento} onRegistra={onRegistra} />
              ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onRegistra(evento)}
              className="tg-btn-primary w-full"
            >
              Registra questo evento
            </button>
          )}

          {evento.url && (
            <div className="pt-1 text-center">
              <a
                href={evento.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 min-h-[44px] px-3 text-[13px] font-medium text-accent hover:text-primary tg-transition"
              >
                <span>Sito ufficiale</span>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M5 11L11 5M6 5H11V10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </a>
            </div>
          )}
        </div>
      )}
    </article>
  )
}

// ── EventoLiberoCard (senza data fissa) ──────────────────────────────────────

function EventoLiberoCard({
  evento,
  onRegistra,
}: {
  evento: EventoUnificato
  onRegistra: (ev: EventoUnificato, p?: PercorsoEvento) => void
}) {
  const [aperto, setAperto] = useState(false)
  const haPercorsi = evento.percorsi.length > 0

  const metaParts: string[] = []
  if (evento.tipologia) metaParts.push(evento.tipologia)
  if (evento.luogo) metaParts.push(evento.luogo)
  if (haPercorsi) {
    metaParts.push(`${evento.percorsi.length} percors${evento.percorsi.length > 1 ? 'i' : 'o'}`)
  }

  return (
    <article className="shrink-0 bg-surface rounded-event shadow-subtle overflow-hidden">
      <button
        type="button"
        onClick={() => setAperto(!aperto)}
        aria-expanded={aperto}
        className="w-full min-h-[64px] px-[14px] py-[12px] flex items-center gap-[14px] text-left hover:bg-surface-2/40 tg-transition cursor-pointer"
      >
        <div
          aria-hidden="true"
          className="w-[50px] shrink-0 border border-border rounded-date py-2 px-1 flex flex-col items-center justify-center bg-bg"
        >
          <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-accent leading-none">
            PERM
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="text-[15px] font-semibold text-text leading-[1.3] truncate">
            {evento.nome}
          </div>
          {metaParts.length > 0 && (
            <div className="text-[12px] text-text-muted mt-1 truncate">
              {metaParts.join(' · ')}
            </div>
          )}
        </div>

        <span
          aria-hidden="true"
          className={`w-6 h-6 flex items-center justify-center text-text-muted shrink-0 ${
            aperto ? 'rotate-180' : ''
          }`}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>

      {aperto && (
        <div className="px-[14px] pb-[14px] pt-3 border-t border-surface-2 space-y-[10px]">
          <p className="px-3.5 py-2.5 rounded-date bg-surface-2 text-[12px] text-text leading-relaxed">
            Nessuna data fissa — percorribile in qualsiasi momento della stagione.
            Al momento della registrazione inserisci la data di completamento.
          </p>

          {evento.immagine_url && (
            <img
              src={evento.immagine_url}
              alt={evento.nome}
              className="w-full rounded-date max-h-40 object-cover border border-border bg-surface-2"
            />
          )}

          {haPercorsi ? (
            <div className="space-y-2">
              {evento.percorsi.map((p, i) => (
                <PercorsoRow key={i} percorso={p} evento={evento} onRegistra={onRegistra} />
              ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onRegistra(evento)}
              className="tg-btn-primary w-full"
            >
              Registra questo percorso
            </button>
          )}

          {evento.url && (
            <div className="pt-1 text-center">
              <a
                href={evento.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 min-h-[44px] px-3 text-[13px] font-medium text-accent hover:text-primary tg-transition"
              >
                <span>Sito ufficiale</span>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M5 11L11 5M6 5H11V10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </a>
            </div>
          )}
        </div>
      )}
    </article>
  )
}

// ── Componente principale ─────────────────────────────────────────────────────

export default function HomeEventiList({ eventi }: { eventi: EventoUnificato[] }) {
  const router = useRouter()
  const [filtro, setFiltro] = useState<'tutti' | 'prossimi'>('prossimi')
  const [liberiAperti, setLiberiAperti] = useState(false)

  const eventiDatati = eventi.filter(e => !e.isLibero)
  const eventiLiberi = eventi.filter(e => e.isLibero)

  const eventiFiltrati = filtro === 'prossimi'
    ? eventiDatati.filter(e => isProssimo(e.data))
    : eventiDatati

  function handleRegistra(ev: EventoUnificato, percorso?: PercorsoEvento) {
    const params = new URLSearchParams()
    params.set('nome', ev.nome)
    if (!ev.isLibero && ev.data) params.set('data', ev.data)
    if (ev.luogo) params.set('luogo', ev.luogo)
    if (ev.url) params.set('url', ev.url)
    if (ev.tipologia) params.set('tipologia', ev.tipologia)
    if (percorso) {
      params.set('percorso_nome', percorso.nome || '')
      if (percorso.km != null) params.set('percorso_km', String(percorso.km))
      if (percorso.dislivello != null) params.set('percorso_dislivello', String(percorso.dislivello))
      if (percorso.tipologia) params.set('percorso_tipologia', percorso.tipologia)
    }
    router.push(`/registra?${params.toString()}`)
  }

  if (eventiDatati.length === 0 && eventiLiberi.length === 0) {
    return (
      <div className="text-center py-10 px-5 bg-surface rounded-card shadow-subtle">
        <p className="text-[14px] text-text-muted">
          Nessun evento disponibile al momento
        </p>
      </div>
    )
  }

  return (
    <div className="w-full space-y-[18px]">

      {/* Brevetti Permanenti e Cicloitinerari (se presenti) */}
      {eventiLiberi.length > 0 && (
        <section aria-label="Brevetti permanenti" className="bg-surface rounded-card p-4 shadow-subtle">
          <button
            type="button"
            onClick={() => setLiberiAperti(!liberiAperti)}
            aria-expanded={liberiAperti}
            className="w-full min-h-[44px] flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-semibold text-primary">
                  Brevetti Permanenti e Credenziale
                </span>
                <span className="tg-pill tg-tabular">{eventiLiberi.length}</span>
              </div>
              {!liberiAperti && (
                <p className="text-[12px] text-text-muted mt-0.5">
                  Disponibili tutto l&apos;anno, senza data fissa
                </p>
              )}
            </div>
            <span
              aria-hidden="true"
              className={`w-6 h-6 flex items-center justify-center text-text-muted shrink-0 ${
                liberiAperti ? 'rotate-180' : ''
              }`}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </button>

          {liberiAperti && (
            <div className="mt-3 pt-3 border-t border-surface-2 space-y-[10px]">
              {eventiLiberi.map(ev => (
                <EventoLiberoCard key={ev.id} evento={ev} onRegistra={handleRegistra} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* 5. Sezione Eventi in programma */}
      <section aria-labelledby="eventi-heading">
        <div className="flex items-center justify-between gap-2 mb-[14px]">
          <h2 id="eventi-heading" className="font-display text-[20px] sm:text-[22px] font-semibold tracking-[-0.02em] text-primary leading-tight">
            Eventi in programma
          </h2>

          {/* Controllo segmentato Prossimi / Tutti */}
          <div
            role="group"
            aria-label="Filtra eventi"
            className="inline-flex items-center bg-surface-2 rounded-pill p-[3px] shrink-0"
          >
            {(['prossimi', 'tutti'] as const).map(v => {
              const active = filtro === v
              return (
                <button
                  key={v}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFiltro(v)}
                  className={`min-h-[44px] min-w-[44px] px-3 sm:px-4 rounded-pill text-[13px] tg-transition cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary font-semibold'
                      : 'bg-transparent text-primary font-medium hover:bg-surface/60'
                  }`}
                >
                  {v === 'prossimi' ? 'Prossimi' : 'Tutti'}
                </button>
              )
            })}
          </div>
        </div>

        {/* 6. Lista card evento */}
        {eventiFiltrati.length === 0 ? (
          <div className="text-center py-10 px-5 bg-surface rounded-event shadow-subtle text-[14px] text-text-muted">
            Nessun evento prossimo — passa a &quot;Tutti&quot; per la lista completa
          </div>
        ) : (
          <div className="space-y-[10px]">
            {eventiFiltrati.map(ev => (
              <EventoCard key={ev.id} evento={ev} onRegistra={handleRegistra} />
            ))}
          </div>
        )}

        <p className="text-right text-[12px] text-text-muted mt-3 tg-tabular">
          {eventiFiltrati.length} {eventiFiltrati.length === 1 ? 'evento' : 'eventi'}{filtro === 'prossimi' ? ' prossimi' : ' in totale'}
        </p>
      </section>
    </div>
  )
}
