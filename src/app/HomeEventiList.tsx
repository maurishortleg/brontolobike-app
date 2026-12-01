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
  isLibero?: boolean // true per Brevetti Permanenti e Percorsi con Credenziale
}

// ── Helpers — Palette minerale / outdoor per discipline ──────────────────────

function colorePerTipologia(tipologia: string | null): string {
  if (!tipologia) return '#5C5E56'
  const t = tipologia.toLowerCase()
  if (t.includes('gran') || t.includes('medio fondo')) return '#1F3A2E' // Alpine Pine
  if (t.includes('gravelland') && !t.includes('non di')) return '#3A5A40' // Moss
  if (t.includes('gravel')) return '#4B5842' // Lichen
  if (t.includes('mtb')) return '#2F4F3E' // Forest
  if (t.includes('randonn')) return '#2E4A62' // Alpine Slate
  if (t.includes('ciclocross')) return '#6B4E3D' // Earth
  if (t.includes('pedalata')) return '#7A683B' // Ochre
  if (t.includes('brevetto') || t.includes('credenziale')) return '#2E4A62' // Slate
  if (t.includes('trail')) return '#9A4326' // Burnt Terracotta
  if (t.includes('brontolo')) return '#C24626' // Signal Rust
  if (t.includes('uva') || t.includes('fragola')) return '#6E3B4B' // Wineberry
  if (t.includes('circuito') || t.includes('crit')) return '#A33A2B' // Clay Red
  return '#5C5E56'
}

function formatData(data: string | null, dataFine: string | null): string {
  if (!data) return 'Data da definire'
  const fmt = (d: string) =>
    new Date(d + 'T12:00:00').toLocaleDateString('it-IT', {
      day: '2-digit', month: 'short',
    })
  if (dataFine && dataFine !== data) return `${fmt(data)} – ${fmt(dataFine)}`
  return fmt(data)
}

function isProssimo(data: string | null): boolean {
  if (!data) return true
  const oggi = new Date()
  oggi.setHours(0, 0, 0, 0)
  return new Date(data + 'T00:00:00') >= oggi
}

// ── PercorsoCard ─────────────────────────────────────────────────────────────

function PercorsoCard({
  percorso,
  evento,
  onRegistra,
}: {
  percorso: PercorsoEvento
  evento: EventoUnificato
  onRegistra: (ev: EventoUnificato, p: PercorsoEvento) => void
}) {
  const colore = colorePerTipologia(percorso.tipologia)
  const dettagli = [
    percorso.km != null && Number(percorso.km) > 0 ? `${percorso.km} KM` : null,
    percorso.dislivello != null && Number(percorso.dislivello) > 0 ? `+${percorso.dislivello} M` : null,
  ].filter(Boolean).join(' · ') || 'Dati non disponibili'

  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2.5 bg-[#FAF9F6] border border-[#E2DED4] rounded-[2px]">
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <span
          className="w-2 h-2 rounded-full mt-1.5 shrink-0"
          style={{ backgroundColor: colore }}
        />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-medium text-[#141512] truncate">
            {percorso.nome || 'Percorso unico'}
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <span className="font-mono text-[11px] tabular-nums text-[#5C5E56]">
              {dettagli}
            </span>
            {percorso.tipologia && (
              <span
                className="font-mono text-[9.5px] uppercase tracking-[0.06em] px-1.5 py-0.5 rounded-[2px] border"
                style={{
                  color: colore,
                  borderColor: `${colore}45`,
                  backgroundColor: `${colore}0D`,
                }}
              >
                {percorso.tipologia}
              </span>
            )}
          </div>
        </div>
      </div>

      <button
        onClick={() => onRegistra(evento, percorso)}
        className="shrink-0 px-2.5 py-1.5 rounded-[2px] border border-[#141512] bg-[#141512] text-[#FAF9F6] hover:bg-[#1F3A2E] hover:border-[#1F3A2E] font-mono text-[10px] uppercase tracking-[0.1em] transition-colors cursor-pointer whitespace-nowrap"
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

  return (
    <div className="shrink-0 bg-white border border-[#D8D4C9] rounded-[2px] overflow-hidden transition-colors hover:border-[#ABA79B]">
      {/* Header card */}
      <button
        onClick={() => setAperto(!aperto)}
        className="w-full px-3.5 py-3 bg-transparent text-left flex items-start gap-3 cursor-pointer"
      >
        {/* Subtle vertical architectural bar */}
        <div
          className={`w-[2px] self-stretch shrink-0 transition-colors ${
            aperto ? 'bg-[#C24626]' : 'bg-[#1F3A2E]'
          }`}
        />

        <div className="flex-1 min-w-0">
          {/* Date + Location */}
          <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#5C5E56] mb-1 flex flex-wrap items-center gap-x-1.5">
            <span className="font-semibold text-[#1F3A2E]">
              {formatData(evento.data, evento.data_fine)}
            </span>
            {evento.luogo && (
              <span className="text-[#8C8E85] truncate">· {evento.luogo}</span>
            )}
          </div>

          {/* Event Title */}
          <div className="text-[14px] font-semibold tracking-[-0.015em] text-[#141512] leading-snug truncate">
            {evento.nome}
          </div>

          {/* Route Count (no event-level tipologia) */}
          {haPercorsi && (
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#8C8E85] mt-1">
              {evento.percorsi.length} percors{evento.percorsi.length > 1 ? 'i disponibili' : 'o disponibile'}
            </div>
          )}
        </div>

        {/* Chevron */}
        <span
          className={`font-mono text-xs text-[#8C8E85] pt-0.5 shrink-0 transition-transform duration-150 ${
            aperto ? 'rotate-180 text-[#141512]' : ''
          }`}
        >
          ▾
        </span>
      </button>

      {/* Dettagli espansi */}
      {aperto && (
        <div className="px-3.5 pb-3.5 pt-2 border-t border-[#EAE6DD] bg-white flex flex-col gap-2">
          {evento.immagine_url && (
            <img
              src={evento.immagine_url}
              alt={evento.nome}
              className="w-full rounded-[2px] max-h-36 object-cover mb-1 border border-[#E2DED4]"
            />
          )}

          {haPercorsi ? (
            evento.percorsi.map((p, i) => (
              <PercorsoCard key={i} percorso={p} evento={evento} onRegistra={onRegistra} />
            ))
          ) : (
            <button
              onClick={() => onRegistra(evento)}
              className="w-full py-2.5 px-3 rounded-[2px] bg-[#141512] text-[#FAF9F6] hover:bg-[#1F3A2E] font-mono text-[11px] uppercase tracking-[0.12em] transition-colors cursor-pointer"
            >
              Registra questo evento →
            </button>
          )}

          {evento.url && (
            <a
              href={evento.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#5C5E56] hover:text-[#141512] text-center pt-1.5 block transition-colors"
            >
              Sito ufficiale ↗
            </a>
          )}
        </div>
      )}
    </div>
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

  return (
    <div className="shrink-0 bg-[#FAF9F6] border border-[#CFD6DC] rounded-[2px] overflow-hidden">
      <button
        onClick={() => setAperto(!aperto)}
        className="w-full px-3.5 py-3 bg-transparent text-left flex items-start gap-3 cursor-pointer"
      >
        <div className="w-[2px] self-stretch shrink-0 bg-[#2E4A62]" />

        <div className="flex-1 min-w-0">
          <div className="font-mono text-[10px] uppercase tracking-[0.1em] font-semibold text-[#2E4A62] mb-1">
            {evento.tipologia ?? 'Percorso libero'}
          </div>
          <div className="text-[14px] font-semibold tracking-[-0.015em] text-[#141512] leading-snug truncate">
            {evento.nome}
          </div>
          {evento.luogo && (
            <div className="font-mono text-[10px] text-[#5C5E56] mt-1 truncate">
              {evento.luogo}
            </div>
          )}
          {haPercorsi && (
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#8C8E85] mt-0.5">
              {evento.percorsi.length} percors{evento.percorsi.length > 1 ? 'i disponibili' : 'o disponibile'}
            </div>
          )}
        </div>

        <span
          className={`font-mono text-xs text-[#5C5E56] pt-0.5 shrink-0 transition-transform duration-150 ${
            aperto ? 'rotate-180 text-[#141512]' : ''
          }`}
        >
          ▾
        </span>
      </button>

      {aperto && (
        <div className="px-3.5 pb-3.5 pt-2 border-t border-[#E2E7EB] bg-white flex flex-col gap-2">
          <div className="px-3 py-2 rounded-[2px] bg-[#F2F5F7] border border-[#D4DEE6] text-[11px] text-[#2E4A62] leading-relaxed">
            Nessuna data fissa — percorribile in qualsiasi momento della stagione.
            Al momento della registrazione inserisci la data di completamento.
          </div>

          {evento.immagine_url && (
            <img
              src={evento.immagine_url}
              alt={evento.nome}
              className="w-full rounded-[2px] max-h-36 object-cover mb-1 border border-[#E2DED4]"
            />
          )}

          {haPercorsi ? (
            evento.percorsi.map((p, i) => (
              <PercorsoCard key={i} percorso={p} evento={evento} onRegistra={onRegistra} />
            ))
          ) : (
            <button
              onClick={() => onRegistra(evento)}
              className="w-full py-2.5 px-3 rounded-[2px] bg-[#2E4A62] text-[#FAF9F6] hover:bg-[#1F3A2E] font-mono text-[11px] uppercase tracking-[0.12em] transition-colors cursor-pointer"
            >
              Registra questo percorso →
            </button>
          )}

          {evento.url && (
            <a
              href={evento.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#5C5E56] hover:text-[#141512] text-center pt-1.5 block transition-colors"
            >
              Sito ufficiale ↗
            </a>
          )}
        </div>
      )}
    </div>
  )
}

// ── Componente principale ─────────────────────────────────────────────────────

export default function HomeEventiList({ eventi }: { eventi: EventoUnificato[] }) {
  const router = useRouter()
  const [filtro, setFiltro] = useState<'tutti' | 'prossimi'>('prossimi')
  const [liberiAperti, setLiberiAperti] = useState(false)

  // Separa eventi con data fissa da quelli liberi
  const eventiDatati = eventi.filter(e => !e.isLibero)
  const eventiLiberi = eventi.filter(e => e.isLibero)

  const eventiFiltrati = filtro === 'prossimi'
    ? eventiDatati.filter(e => isProssimo(e.data))
    : eventiDatati

  function handleRegistra(ev: EventoUnificato, percorso?: PercorsoEvento) {
    const params = new URLSearchParams()
    params.set('nome', ev.nome)
    // Per eventi liberi, non passiamo la data: il form userà "oggi" come default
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
      <div className="text-center py-8 border border-[#D8D4C9] bg-white rounded-[2px]">
        <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#8C8E85]">
          Nessun evento disponibile al momento
        </p>
      </div>
    )
  }

  return (
    <div className="w-full">
      {/* ── Brevetti Permanenti e Cicloitinerari (SOPRA gli eventi) ─────────── */}
      {eventiLiberi.length > 0 && (
        <div className="mb-6 bg-[#FAF9F6] border border-[#D8D4C9] rounded-[2px] p-3.5">
          <button
            onClick={() => setLiberiAperti(!liberiAperti)}
            className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#2E4A62]">
                  Brevetti Permanenti &amp; Credenziale
                </span>
                <span className="font-mono text-[10px] tabular-nums px-1.5 py-0.5 rounded-[2px] bg-[#E8EEF2] text-[#2E4A62] border border-[#CFDCE5]">
                  {eventiLiberi.length}
                </span>
              </div>
              {!liberiAperti && (
                <p className="text-[11px] text-[#5C5E56] mt-1">
                  Disponibili tutto l&apos;anno, senza data fissa
                </p>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0 font-mono text-[10px] uppercase tracking-[0.1em] text-[#5C5E56]">
              <span>{liberiAperti ? 'Chiudi' : 'Mostra'}</span>
              <span className={`inline-block transition-transform ${liberiAperti ? 'rotate-180' : ''}`}>
                ▾
              </span>
            </div>
          </button>

          {liberiAperti && (
            <div className="mt-3 pt-3 border-t border-[#E4E0D6] flex flex-col gap-2">
              {eventiLiberi.map(ev => (
                <EventoLiberoCard key={ev.id} evento={ev} onRegistra={handleRegistra} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Sezione eventi con data fissa ─────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3 mb-3.5">
        <div>
          <span className="bb-eyebrow block">Calendario Stagione</span>
          <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[#141512]">
            Eventi in programma
          </h2>
        </div>

        {/* Toggle Prossimi / Tutti */}
        <div className="inline-flex border border-[#141512] rounded-[2px] overflow-hidden bg-white">
          {(['prossimi', 'tutti'] as const).map(v => (
            <button
              key={v}
              onClick={() => setFiltro(v)}
              className={`px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                filtro === v
                  ? 'bg-[#141512] text-[#FAF9F6]'
                  : 'bg-transparent text-[#5C5E56] hover:text-[#141512]'
              }`}
            >
              {v === 'prossimi' ? 'Prossimi' : 'Tutti'}
            </button>
          ))}
        </div>
      </div>

      {/* Lista eventi datati */}
      <div className="overflow-y-auto max-h-[60vh] pr-0.5 space-y-2">
        {eventiFiltrati.length === 0 ? (
          <div className="text-center py-8 px-4 bg-white border border-[#D8D4C9] rounded-[2px] text-xs text-[#5C5E56]">
            Nessun evento prossimo — passa a &quot;Tutti&quot; per la lista completa
          </div>
        ) : (
          eventiFiltrati.map(ev => (
            <EventoCard key={ev.id} evento={ev} onRegistra={handleRegistra} />
          ))
        )}
      </div>

      <p className="text-right font-mono text-[10px] uppercase tracking-[0.12em] text-[#8C8E85] mt-2.5">
        {eventiFiltrati.length} {eventiFiltrati.length === 1 ? 'evento' : 'eventi'}{filtro === 'prossimi' ? ' prossimi' : ' in totale'}
      </p>
    </div>
  )
}
