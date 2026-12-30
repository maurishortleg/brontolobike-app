'use client'

import type { ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import EventoMappaButton from '@/components/EventoMappaButton'
import CiSaroButton, { type PartecipanteEvento } from '@/components/CiSaroButton'
import { scaricaIcsEvento } from '@/lib/ics'
import { usePresenze } from '@/lib/use-presenze'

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
  eventoDelMese?: boolean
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

// ── PercorsiToggleIcon ───────────────────────────────────────────────────────

function PercorsiToggleIcon({ aperto }: { aperto: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`min-h-[44px] min-w-[56px] px-2 py-1.5 rounded-date border flex flex-col items-center justify-center gap-0.5 shrink-0 tg-transition ${
        aperto
          ? 'border-primary bg-primary text-on-primary'
          : 'border-border bg-bg text-primary'
      }`}
    >
      <span className="text-[10px] font-semibold leading-none tracking-[0.01em]">
        Percorsi
      </span>
      <svg
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="none"
        className={aperto ? 'rotate-180' : ''}
      >
        <path
          d="M4 6L8 10L12 6"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

// ── EventoCard (con data) ─────────────────────────────────────────────────────

function EventoCard({
  evento,
  onRegistra,
  partecipanti,
  currentAtletaId,
  onPresenzeUpdated,
}: {
  evento: EventoUnificato
  onRegistra: (ev: EventoUnificato, p?: PercorsoEvento) => void
  partecipanti: PartecipanteEvento[]
  currentAtletaId: string | null
  onPresenzeUpdated: (eventoId: string, lista: PartecipanteEvento[]) => void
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
      <div className="flex items-center pr-[10px] sm:pr-3 hover:bg-surface-2/40 tg-transition">
        <button
          type="button"
          onClick={() => setAperto(!aperto)}
          aria-expanded={aperto}
          className="flex-1 min-w-0 min-h-[68px] pl-[12px] sm:pl-[14px] pr-1.5 py-[12px] flex items-center gap-[10px] sm:gap-[14px] text-left cursor-pointer"
        >
          {/* Riquadro data largo 50px */}
          <div
            aria-hidden="true"
            className="w-[48px] sm:w-[50px] shrink-0 border border-border rounded-date py-1.5 px-1 flex flex-col items-center justify-center bg-surface"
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
            <div className="text-[14px] sm:text-[15px] font-semibold text-text leading-[1.3] line-clamp-2">
              {evento.nome}
            </div>
            {metaParts.length > 0 && (
              <div className="text-[12px] text-text-muted mt-1 truncate">
                {metaParts.join(' · ')}
              </div>
            )}
            {(evento.eventoDelMese || partecipanti.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                {evento.eventoDelMese && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-pill border border-accent text-accent text-[10px] font-semibold uppercase tracking-[0.06em]">
                    Evento del mese
                  </span>
                )}
                {partecipanti.length > 0 && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-pill bg-surface-2 text-primary text-[10px] font-semibold tg-tabular">
                    {partecipanti.length} al via
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Icona Percorsi con freccia verso il basso */}
          <PercorsiToggleIcon aperto={aperto} />
        </button>

        <EventoMappaButton eventoNome={evento.nome} luogo={evento.luogo} />
      </div>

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

          {/* Presenza squadra "Ci sarò" */}
          <CiSaroButton
            eventoId={evento.id}
            eventoNome={evento.nome}
            partecipanti={partecipanti}
            currentAtletaId={currentAtletaId}
            onUpdated={onPresenzeUpdated}
          />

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

          <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-surface-2/80">
            {evento.data && (
              <button
                type="button"
                onClick={() => scaricaIcsEvento(evento)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-2.5 rounded-input text-[13px] font-medium text-primary hover:bg-surface-2 tg-transition cursor-pointer"
              >
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="text-accent shrink-0">
                  <rect x="2" y="3" width="12" height="11" rx="2" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M5 1.8V4.2M11 1.8V4.2M2 6.5H14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <span>Aggiungi al calendario</span>
              </button>
            )}

            {evento.url && (
              <a
                href={evento.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 min-h-[44px] px-2.5 text-[13px] font-medium text-accent hover:text-primary tg-transition ml-auto"
              >
                <span>Sito ufficiale</span>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M5 11L11 5M6 5H11V10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </a>
            )}
          </div>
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
      <div className="flex items-center pr-[10px] sm:pr-3 hover:bg-surface-2/40 tg-transition">
        <button
          type="button"
          onClick={() => setAperto(!aperto)}
          aria-expanded={aperto}
          className="flex-1 min-w-0 min-h-[64px] pl-[12px] sm:pl-[14px] pr-1.5 py-[12px] flex items-center gap-[10px] sm:gap-[14px] text-left cursor-pointer"
        >
          <div
            aria-hidden="true"
            className="w-[48px] sm:w-[50px] shrink-0 border border-border rounded-date py-2 px-1 flex flex-col items-center justify-center bg-bg"
          >
            <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-accent leading-none">
              PERM
            </span>
          </div>

          <div className="flex-1 min-w-0">
            <div className="text-[14px] sm:text-[15px] font-semibold text-text leading-[1.3] line-clamp-2">
              {evento.nome}
            </div>
            {metaParts.length > 0 && (
              <div className="text-[12px] text-text-muted mt-1 truncate">
                {metaParts.join(' · ')}
              </div>
            )}
          </div>

          <PercorsiToggleIcon aperto={aperto} />
        </button>

        <EventoMappaButton eventoNome={evento.nome} luogo={evento.luogo} />
      </div>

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

export default function HomeEventiList({
  eventi,
  ctaNode,
  menuNode,
}: {
  eventi: EventoUnificato[]
  ctaNode: ReactNode
  menuNode: ReactNode
}) {
  const router = useRouter()
  const [sezioneAperta, setSezioneAperta] = useState<'eventi' | 'permanenti' | null>(null)
  const [filtro, setFiltro] = useState<'tutti' | 'prossimi'>('tutti')
  const [ricerca, setRicerca] = useState('')
  const [soloEventoMese, setSoloEventoMese] = useState(false)

  const { currentAtletaId, getPartecipanti, aggiornaEvento } = usePresenze(sezioneAperta === 'eventi')

  const eventiDatati = eventi.filter(e => !e.isLibero)
  const eventiLiberi = eventi.filter(e => e.isLibero)
  const eventiMeseCount = eventiDatati.filter(e => e.eventoDelMese).length

  const qNorm = ricerca.trim().toLowerCase()
  const eventiFiltrati = eventiDatati.filter(e => {
    if (filtro === 'prossimi' && !isProssimo(e.data)) return false
    if (soloEventoMese && !e.eventoDelMese) return false
    if (qNorm) {
      const matchNome = e.nome.toLowerCase().includes(qNorm)
      const matchLuogo = (e.luogo ?? '').toLowerCase().includes(qNorm)
      if (!matchNome && !matchLuogo) return false
    }
    return true
  })

  function toggleSezione(target: 'eventi' | 'permanenti') {
    setSezioneAperta(prev => (prev === target ? null : target))
  }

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

  const eventiAttivi = sezioneAperta === 'eventi'
  const permanentiAttivi = sezioneAperta === 'permanenti'

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-[18px] lg:gap-8 items-start">

      {/* Blocco 1 (mobile: top, desktop: sinistra) — CTA + Statistiche interattive */}
      <div className="lg:col-span-6 lg:order-1 space-y-[18px]">
        {ctaNode}

        <section aria-label="Riepilogo stagione" className="grid grid-cols-2 gap-[10px]">
          {/* Pulsante espansione Eventi in stagione */}
          <button
            type="button"
            onClick={() => toggleSezione('eventi')}
            aria-expanded={eventiAttivi}
            aria-controls="panel-eventi-stagione"
            className={`min-h-[88px] rounded-event px-4 py-[14px] text-left flex flex-col justify-between tg-transition cursor-pointer ${
              eventiAttivi
                ? 'bg-primary text-on-primary shadow-subtle'
                : 'bg-surface-2 hover:bg-border/60 text-text'
            }`}
          >
            <div className="w-full flex items-start justify-between gap-2">
              <span
                className={`font-display text-[30px] font-extrabold leading-none tg-tabular ${
                  eventiAttivi ? 'text-on-primary' : 'text-primary'
                }`}
              >
                {eventiDatati.length}
              </span>
              <span
                aria-hidden="true"
                className={`w-6 h-6 flex items-center justify-center shrink-0 ${
                  eventiAttivi ? 'text-on-primary-muted rotate-180' : 'text-accent'
                }`}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </div>
            <span
              className={`text-[12px] mt-1.5 ${
                eventiAttivi ? 'text-on-primary-muted font-medium' : 'text-text-muted'
              }`}
            >
              eventi in stagione
            </span>
          </button>

          {/* Pulsante espansione Permanenti */}
          <button
            type="button"
            onClick={() => toggleSezione('permanenti')}
            aria-expanded={permanentiAttivi}
            aria-controls="panel-permanenti"
            className={`min-h-[88px] rounded-event px-4 py-[14px] text-left flex flex-col justify-between tg-transition cursor-pointer ${
              permanentiAttivi
                ? 'bg-primary text-on-primary shadow-subtle'
                : 'bg-surface-2 hover:bg-border/60 text-text'
            }`}
          >
            <div className="w-full flex items-start justify-between gap-2">
              <span
                className={`font-display text-[30px] font-extrabold leading-none tg-tabular ${
                  permanentiAttivi ? 'text-on-primary' : 'text-primary'
                }`}
              >
                {eventiLiberi.length}
              </span>
              <span
                aria-hidden="true"
                className={`w-6 h-6 flex items-center justify-center shrink-0 ${
                  permanentiAttivi ? 'text-on-primary-muted rotate-180' : 'text-accent'
                }`}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </div>
            <span
              className={`text-[12px] mt-1.5 ${
                permanentiAttivi ? 'text-on-primary-muted font-medium' : 'text-text-muted'
              }`}
            >
              permanenti
            </span>
          </button>
        </section>
      </div>

      {/* Blocco 2 (mobile: subito sotto ai riquadri, desktop: sotto a tutta larghezza) — Lista espansa solo on-demand */}
      {eventiAttivi && (
        <section
          id="panel-eventi-stagione"
          aria-labelledby="eventi-heading"
          className="lg:col-span-12 lg:order-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-[14px]">
            <h2
              id="eventi-heading"
              className="font-display text-[20px] sm:text-[22px] font-semibold tracking-[-0.02em] text-primary leading-tight"
            >
              Eventi in programma
            </h2>

            <div className="flex items-center gap-2 shrink-0">
              {/* Controllo segmentato Prossimi / Tutti */}
              <div
                role="group"
                aria-label="Filtra eventi"
                className="inline-flex items-center bg-surface-2 rounded-pill p-[3px]"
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

              <button
                type="button"
                onClick={() => setSezioneAperta(null)}
                aria-label="Chiudi elenco eventi in programma"
                className="min-h-[44px] min-w-[44px] px-3 rounded-pill border border-border-strong bg-surface text-primary hover:bg-surface-2 text-[13px] font-medium tg-transition cursor-pointer"
              >
                Chiudi
              </button>
            </div>
          </div>

          {/* Ricerca rapida + filtro "Eventi del mese" */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mb-[14px]">
            <div className="relative flex-1">
              <label htmlFor="home-cerca-eventi" className="sr-only">
                Cerca evento per nome o località
              </label>
              <input
                id="home-cerca-eventi"
                type="search"
                placeholder="Cerca per nome o località..."
                value={ricerca}
                onChange={(e) => setRicerca(e.target.value)}
                className="tg-input pr-10"
              />
              {ricerca && (
                <button
                  type="button"
                  onClick={() => setRicerca('')}
                  aria-label="Cancella ricerca"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-text-muted hover:text-primary cursor-pointer"
                >
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </div>

            {eventiMeseCount > 0 && (
              <button
                type="button"
                aria-pressed={soloEventoMese}
                onClick={() => setSoloEventoMese((v) => !v)}
                className={`min-h-[48px] px-4 rounded-pill text-[13px] font-semibold border tg-transition cursor-pointer shrink-0 whitespace-nowrap ${
                  soloEventoMese
                    ? 'bg-accent text-on-accent border-accent'
                    : 'bg-surface text-primary border-border-strong hover:bg-surface-2'
                }`}
              >
                Eventi del mese ({eventiMeseCount})
              </button>
            )}
          </div>

          {eventiFiltrati.length === 0 ? (
            <div className="text-center py-10 px-5 bg-surface rounded-event shadow-subtle text-[14px] text-text-muted space-y-2">
              <p>
                {eventiDatati.length === 0
                  ? 'Nessun evento in programma al momento'
                  : qNorm || soloEventoMese
                    ? 'Nessun evento corrisponde ai filtri selezionati'
                    : 'Nessun evento prossimo — passa a "Tutti" per la lista completa'}
              </p>
              {(qNorm || soloEventoMese) && (
                <button
                  type="button"
                  onClick={() => { setRicerca(''); setSoloEventoMese(false); setFiltro('tutti') }}
                  className="tg-btn-secondary"
                >
                  Reimposta filtri
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-[10px] items-start">
              {eventiFiltrati.map(ev => (
                <EventoCard
                  key={ev.id}
                  evento={ev}
                  onRegistra={handleRegistra}
                  partecipanti={getPartecipanti(ev.id)}
                  currentAtletaId={currentAtletaId}
                  onPresenzeUpdated={aggiornaEvento}
                />
              ))}
            </div>
          )}

          <p className="text-right text-[12px] text-text-muted mt-3 tg-tabular">
            {eventiFiltrati.length} {eventiFiltrati.length === 1 ? 'evento' : 'eventi'}
            {soloEventoMese ? ' del mese' : filtro === 'prossimi' ? ' prossimi' : ' in totale'}
          </p>
        </section>
      )}

      {permanentiAttivi && (
        <section
          id="panel-permanenti"
          aria-labelledby="permanenti-heading"
          className="lg:col-span-12 lg:order-3"
        >
          <div className="flex items-center justify-between gap-2 mb-[14px]">
            <div>
              <h2
                id="permanenti-heading"
                className="font-display text-[20px] sm:text-[22px] font-semibold tracking-[-0.02em] text-primary leading-tight"
              >
                Brevetti permanenti
              </h2>
              <p className="text-[12px] text-text-muted mt-0.5">
                Disponibili tutto l&apos;anno, senza data fissa
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSezioneAperta(null)}
              aria-label="Chiudi elenco brevetti permanenti"
              className="min-h-[44px] min-w-[44px] px-3 rounded-pill border border-border-strong bg-surface text-primary hover:bg-surface-2 text-[13px] font-medium tg-transition cursor-pointer shrink-0"
            >
              Chiudi
            </button>
          </div>

          {eventiLiberi.length === 0 ? (
            <div className="text-center py-10 px-5 bg-surface rounded-event shadow-subtle text-[14px] text-text-muted">
              Nessun brevetto permanente disponibile al momento
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-[10px] items-start">
              {eventiLiberi.map(ev => (
                <EventoLiberoCard key={ev.id} evento={ev} onRegistra={handleRegistra} />
              ))}
            </div>
          )}

          <p className="text-right text-[12px] text-text-muted mt-3 tg-tabular">
            {eventiLiberi.length} {eventiLiberi.length === 1 ? 'permanente' : 'permanenti'}
          </p>
        </section>
      )}

      {/* Blocco 3 (mobile: bottom, desktop: destra) — Menu principale + Session bar */}
      <div className="lg:col-span-6 lg:order-2 space-y-[18px]">
        {menuNode}
      </div>

    </div>
  )
}
