'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import PageShell from '@/components/PageShell'

// ── Tipi confronto ─────────────────────────────────────────────
type AtletaConfronto = { id: string; nome: string; mensile: Record<string, number>; trimestrale: Record<string, number> }
type AtletaMinimo = { id: string; nome: string }

const COLORI_CONFRONTO = ['#1F3A2E', '#C24626', '#2E4A62']

function GraficoConfronto({ atleti, periodo }: { atleti: AtletaConfronto[]; periodo: 'mensile' | 'trimestrale' }) {
  const MESI_IT = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic']
  const anno = new Date().getFullYear()

  let labels: string[]
  let getData: (a: AtletaConfronto, label: string) => number

  if (periodo === 'mensile') {
    labels = Array.from({ length: 12 }, (_, i) => `${anno}-${String(i + 1).padStart(2, '0')}`)
    getData = (a, l) => a.mensile[l] ?? 0
  } else {
    labels = ['Q1', 'Q2', 'Q3', 'Q4']
    getData = (a, l) => a.trimestrale[l] ?? 0
  }

  const maxVal = Math.max(...atleti.flatMap((a) => labels.map((l) => getData(a, l))), 1)
  const W = 320; const H = 160; const PAD_B = 24; const PAD_T = 8; const PAD_L = 8; const PAD_R = 8
  const barAreaW = W - PAD_L - PAD_R
  const gruppoW = barAreaW / labels.length
  const barW = Math.min(14, (gruppoW / atleti.length) - 2)
  const chartH = H - PAD_T - PAD_B

  const labelDisplay = periodo === 'mensile'
    ? (l: string) => MESI_IT[parseInt(l.slice(5, 7)) - 1]
    : (l: string) => l

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: 160 }}>
      {/* Griglia hairline */}
      {[0.25, 0.5, 0.75, 1].map((f) => {
        const y = PAD_T + chartH * (1 - f)
        return <line key={f} x1={PAD_L} y1={y} x2={W - PAD_R} y2={y} stroke="#EAE6DD" strokeWidth="1" />
      })}

      {labels.map((label, gi) => {
        const cx = PAD_L + gruppoW * gi + gruppoW / 2
        const totalBarW = barW * atleti.length + (atleti.length - 1) * 2
        return (
          <g key={label}>
            {atleti.map((a, ai) => {
              const val = getData(a, label)
              const barH = (val / maxVal) * chartH
              const x = cx - totalBarW / 2 + ai * (barW + 2)
              const y = PAD_T + chartH - barH
              return (
                <g key={a.id}>
                  <rect x={x} y={y} width={barW} height={Math.max(barH, 1)} fill={COLORI_CONFRONTO[ai]} rx="1" opacity={val === 0 ? 0.15 : 1} />
                  {val > 0 && barH > 14 && (
                    <text x={x + barW / 2} y={y + 10} textAnchor="middle" fontSize="7" fill="#FAF9F6" fontWeight="600">
                      {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                    </text>
                  )}
                </g>
              )
            })}
            <text x={cx} y={H - 6} textAnchor="middle" fontSize="8" fill="#8C8E85" fontFamily="monospace">
              {labelDisplay(label)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function SezioneConfronto({ atletaId, atletaNome, categoria }: { atletaId: string; atletaNome: string; categoria: string }) {
  const [periodo, setPeriodo] = useState<'mensile' | 'trimestrale'>('trimestrale')
  const [tuttiAtleti, setTuttiAtleti] = useState<AtletaMinimo[]>([])
  const [selezionati, setSelezionati] = useState<[string, string]>(['', ''])
  const [dati, setDati] = useState<AtletaConfronto[] | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetch(`/api/classifica?categoria=${categoria}`)
      .then((r) => r.json())
      .then((d) => {
        const lista: AtletaMinimo[] = (d.classifica ?? [])
          .filter((a: any) => a.id !== atletaId)
          .map((a: any) => ({ id: a.id, nome: a.nome }))
        setTuttiAtleti(lista)
      })
      .catch(() => {})
  }, [atletaId, categoria])

  const caricaConfronto = useCallback(async () => {
    const ids = [atletaId, ...selezionati.filter(Boolean)]
    if (ids.length < 2) return
    setLoading(true)
    try {
      const res = await fetch(`/api/atleta/confronto?ids=${ids.join(',')}`)
      const data = await res.json()
      setDati(data.atleti ?? null)
    } finally {
      setLoading(false)
    }
  }, [atletaId, selezionati])

  const atletiDaVisualizzare = dati ?? [{ id: atletaId, nome: atletaNome, mensile: {}, trimestrale: {} }]

  return (
    <div>
      <div className="bb-eyebrow mb-3">Confronto atleti</div>

      {/* Legenda colori */}
      <div className="flex flex-wrap gap-3 mb-3">
        {[atletaNome, selezionati[0], selezionati[1]].map((nome, i) => {
          if (!nome && i > 0) return null
          const label = nome ? tuttiAtleti.find((a) => a.id === nome)?.nome ?? (i === 0 ? nome : '') : ''
          const display = i === 0 ? atletaNome : label
          if (!display) return null
          return (
            <div key={i} className="flex items-center gap-1.5 text-xs text-[#5C5E56]">
              <span className="w-2.5 h-2.5 rounded-[1px] inline-block" style={{ background: COLORI_CONFRONTO[i] }} />
              <span>{display}</span>
            </div>
          )
        })}
      </div>

      {/* Selettori atleti */}
      <div className="flex flex-col gap-2 mb-3">
        {[0, 1].map((i) => (
          <select
            key={i}
            value={selezionati[i]}
            onChange={(e) => {
              const nuovo = [...selezionati] as [string, string]
              nuovo[i] = e.target.value
              setSelezionati(nuovo)
            }}
            className="bb-input text-sm px-3 py-2"
          >
            <option value="">— Seleziona atleta {i + 1} —</option>
            {tuttiAtleti
              .filter((a) => a.id !== selezionati[i === 0 ? 1 : 0])
              .map((a) => (
                <option key={a.id} value={a.id}>{a.nome}</option>
              ))}
          </select>
        ))}
      </div>

      {/* Toggle periodo */}
      <div className="grid grid-cols-2 border border-[#141512] rounded-[2px] overflow-hidden mb-3 bg-[#FAF9F6]">
        {(['trimestrale', 'mensile'] as const).map((p) => (
          <button
            key={p}
            onClick={() => setPeriodo(p)}
            className={`font-mono text-[10px] uppercase tracking-[0.12em] py-2 transition-colors cursor-pointer ${
              periodo === p ? 'bg-[#141512] text-[#FAF9F6]' : 'text-[#5C5E56] hover:text-[#141512]'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {/* Bottone confronta */}
      <button
        onClick={caricaConfronto}
        disabled={!selezionati[0] && !selezionati[1]}
        className="bb-btn-primary w-full text-xs py-2.5 mb-4 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
      >
        {loading ? 'Caricamento...' : 'Confronta'}
      </button>

      {/* Grafico */}
      {dati && (
        <GraficoConfronto atleti={atletiDaVisualizzare} periodo={periodo} />
      )}
    </div>
  )
}

type Evento = {
  data: string
  nome: string
  luogo: string
  url: string | null
  percorso: string
  tipologia: string
  km: number
  dislivello_m: number
  completato: boolean
  km_effettivi: number
  punti: number
}

type Scheda = {
  atleta: { id: string; nome: string; categoria: string; numero_tessera: string | null; data_nascita: string | null }
  puntiTotali: number
  posizione: number
  finisher: boolean
  progressione: number
  sogliaFinisher: number
  isMe: boolean
  canSeeEvents: boolean
  eventi: Evento[] | null
  scadenza: string
}

export default function SchedaAtletaClient({ atletaId }: { atletaId: string }) {
  const [scheda, setScheda] = useState<Scheda | null>(null)
  const [loading, setLoading] = useState(true)
  const [errore, setErrore] = useState(false)

  useEffect(() => {
    fetch(`/api/atleta/${atletaId}`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json() })
      .then(setScheda)
      .catch(() => setErrore(true))
      .finally(() => setLoading(false))
  }, [atletaId])

  if (loading) return (
    <PageShell title="Scheda atleta" eyebrow="PROFILO" backHref="/classifica">
      <div className="py-12 text-center font-mono text-xs uppercase tracking-[0.12em] text-[#8C8E85]">
        Caricamento...
      </div>
    </PageShell>
  )

  if (errore || !scheda) return (
    <PageShell title="Atleta non trovato" eyebrow="PROFILO" backHref="/classifica">
      <div className="py-10 text-center text-sm text-[#5C5E56]">
        Atleta non trovato.{' '}
        <Link href="/" className="font-mono text-xs uppercase tracking-[0.1em] text-[#1F3A2E] underline ml-1">
          ← Home
        </Link>
      </div>
    </PageShell>
  )

  const { atleta, puntiTotali, posizione, finisher, progressione, sogliaFinisher, isMe, canSeeEvents, eventi, scadenza } = scheda
  const anno = new Date().getFullYear()
  const categoriaLabel = atleta.categoria === 'AMATORI' ? 'Amatori' : 'Cicloturisti'

  // Statistiche aggregate
  const eventiOrdinati = [...(eventi ?? [])].sort((a, b) => a.data.localeCompare(b.data))
  const kmTotali = Math.round(eventiOrdinati.reduce((s, e) => s + (e.completato ? e.km : e.km_effettivi ?? 0), 0))
  const dislivelloTotale = eventiOrdinati.reduce((s, e) => s + (e.dislivello_m ?? 0), 0)
  const eventiCompletati = eventiOrdinati.filter((e) => e.completato).length

  // Dati grafico punti cumulativi
  const puntiCumulativi: { data: string; punti: number }[] = []
  let acc = 0
  for (const e of eventiOrdinati) {
    acc += e.punti
    puntiCumulativi.push({ data: e.data, punti: acc })
  }

  const scadenzaDate = new Date(scadenza + 'T12:00:00')
  const oggi = new Date()
  oggi.setHours(0, 0, 0, 0)
  const giorniRimasti = Math.max(0, Math.ceil((scadenzaDate.getTime() - oggi.getTime()) / 86400000))
  const settimaneRimaste = giorniRimasti / 7
  const puntiMancanti = Math.max(0, sogliaFinisher - puntiTotali)
  const puntiSettimanaNecessari = settimaneRimaste > 0 ? Math.ceil(puntiMancanti / settimaneRimaste) : puntiMancanti

  function GraficoPunti() {
    if (puntiCumulativi.length < 1) return null
    const W = 320; const H = 100; const PAD = 10; const PAD_R = 48
    const maxP = Math.max(...puntiCumulativi.map((p) => p.punti), sogliaFinisher)
    const toX = (i: number) => PAD + (i / Math.max(puntiCumulativi.length - 1, 1)) * (W - PAD - PAD_R)
    const toY = (p: number) => H - PAD - (p / maxP) * (H - PAD * 2)

    const pts = puntiCumulativi.map((p, i) => `${toX(i)},${toY(p.punti)}`)
    const lastPt = pts[pts.length - 1].split(',')
    const sogliaNormY = toY(sogliaFinisher)
    const giaFinisher = puntiTotali >= sogliaFinisher

    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: 100 }}>
        {/* Linea soglia finisher */}
        <line x1={PAD} y1={sogliaNormY} x2={W - PAD_R + 4} y2={sogliaNormY}
          stroke={giaFinisher ? '#1F3A2E' : '#C8C4B8'} strokeWidth="1.2" strokeDasharray="3 3" />
        <text x={W - PAD_R + 7} y={sogliaNormY + 3} fontSize="8.5" fill={giaFinisher ? '#1F3A2E' : '#8C8E85'} fontFamily="monospace" fontWeight="600">
          {(sogliaFinisher / 1000).toFixed(0)}K
        </text>

        {/* Area sotto la curva */}
        {puntiCumulativi.length > 1 && (
          <polygon
            points={`${toX(0)},${H - PAD} ${pts.join(' ')} ${toX(puntiCumulativi.length - 1)},${H - PAD}`}
            fill="rgba(31,58,46,0.08)"
          />
        )}

        {/* Linea punti */}
        <polyline points={pts.join(' ')} fill="none" stroke="#1F3A2E"
          strokeWidth="2" strokeLinecap="square" strokeLinejoin="miter" />

        {/* Punto finale */}
        <circle cx={lastPt[0]} cy={lastPt[1]} r="3.5" fill="#C24626" />
      </svg>
    )
  }

  return (
    <PageShell
      title={atleta.nome}
      eyebrow={`SCHEDA ATLETA · ${categoriaLabel.toUpperCase()}`}
      backHref="/classifica"
      actions={
        finisher ? (
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] bg-[#1F3A2E] text-[#FAF9F6] px-2.5 py-1 rounded-[2px]">
            Finisher
          </span>
        ) : undefined
      }
    >
      <div className="space-y-6">
        {/* Meta info tessera / nascita */}
        {(atleta.numero_tessera || (isMe && atleta.data_nascita)) && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#5C5E56] pb-3 border-b border-[#EAE6DD]">
            {atleta.numero_tessera && <span>Tessera #{atleta.numero_tessera}</span>}
            {isMe && atleta.data_nascita && (
              <span>
                Nato/a il {new Date(atleta.data_nascita + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}
              </span>
            )}
          </div>
        )}

        {/* Punti e posizione — Swiss 2-col stat grid */}
        <div className="grid grid-cols-2 border border-[#D8D4C9] divide-x divide-[#D8D4C9] bg-[#FAF9F6] rounded-[2px]">
          <div className="p-4 text-center">
            <div className="font-mono text-2xl font-semibold tabular-nums text-[#141512]">
              {puntiTotali.toLocaleString('it-IT')}
            </div>
            <div className="bb-eyebrow mt-1">Punti {anno}</div>
          </div>
          <div className="p-4 text-center">
            <div className="font-mono text-2xl font-semibold tabular-nums text-[#C24626]">
              #{String(posizione).padStart(2, '0')}
            </div>
            <div className="bb-eyebrow mt-1">In classifica</div>
          </div>
        </div>

        {/* Barra progressione Finisher */}
        {!finisher ? (
          <div>
            <div className="flex justify-between font-mono text-[10px] uppercase tracking-[0.1em] text-[#5C5E56] mb-1.5">
              <span>Progressione Finisher</span>
              <span className="tabular-nums">
                {puntiTotali.toLocaleString('it-IT')} / {sogliaFinisher.toLocaleString('it-IT')} PT
              </span>
            </div>
            <div className="w-full bg-[#EAE6DD] h-2 rounded-[1px] overflow-hidden">
              <div
                className="bg-[#1F3A2E] h-2 transition-all"
                style={{ width: `${progressione}%` }}
              />
            </div>
            <div className="font-mono text-[10px] text-[#8C8E85] text-right mt-1.5 tabular-nums">
              Mancano {(sogliaFinisher - puntiTotali).toLocaleString('it-IT')} PT
            </div>
          </div>
        ) : (
          <div className="bg-[#1F3A2E]/[0.07] border border-[#1F3A2E]/30 rounded-[2px] py-2.5 px-3 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-[#1F3A2E] font-semibold">
            Soglia Finisher raggiunta
          </div>
        )}

        {/* Statistiche stagione */}
        {canSeeEvents && eventi && eventi.length > 0 && (
          <div className="pt-5 border-t border-[#EAE6DD]">
            <div className="bb-eyebrow mb-3">Statistiche stagione</div>
            <div className="grid grid-cols-3 border border-[#D8D4C9] divide-x divide-[#D8D4C9] bg-[#FAF9F6] rounded-[2px] mb-5">
              <div className="p-3 text-center">
                <div className="font-mono text-lg font-semibold tabular-nums text-[#141512]">
                  {kmTotali.toLocaleString('it-IT')}
                </div>
                <div className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#8C8E85] mt-0.5">
                  KM totali
                </div>
              </div>
              <div className="p-3 text-center">
                <div className="font-mono text-lg font-semibold tabular-nums text-[#141512]">
                  {dislivelloTotale.toLocaleString('it-IT')}
                </div>
                <div className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#8C8E85] mt-0.5">
                  M dislivello
                </div>
              </div>
              <div className="p-3 text-center">
                <div className="font-mono text-lg font-semibold tabular-nums text-[#141512]">
                  {eventiCompletati}
                </div>
                <div className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#8C8E85] mt-0.5">
                  Completati
                </div>
              </div>
            </div>

            {/* Grafico punti cumulativi */}
            <div>
              <div className="flex items-center justify-between mb-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#8C8E85]">
                <span>Andamento punti</span>
                <span>
                  Target <strong className="text-[#141512]">{sogliaFinisher.toLocaleString('it-IT')} PT</strong>
                </span>
              </div>
              <div className="bg-[#FAF9F6] border border-[#E4E0D6] rounded-[2px] p-2">
                <GraficoPunti />
              </div>
              {puntiCumulativi.length >= 2 && (
                <div className="flex justify-between font-mono text-[10px] text-[#8C8E85] mt-1 mb-3">
                  <span>{new Date(eventiOrdinati[0].data + 'T12:00:00').toLocaleDateString('it-IT', { day: '2-digit', month: 'short' })}</span>
                  <span>{new Date(eventiOrdinati[eventiOrdinati.length - 1].data + 'T12:00:00').toLocaleDateString('it-IT', { day: '2-digit', month: 'short' })}</span>
                </div>
              )}

              {/* Info finisher */}
              {!finisher && (
                <div className="bg-[#FAF9F6] border border-[#D8D4C9] rounded-[2px] p-3.5 flex flex-col gap-1.5 mt-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#5C5E56]">Punti mancanti</span>
                    <span className="font-mono font-semibold tabular-nums text-[#C24626]">
                      {puntiMancanti.toLocaleString('it-IT')} PT
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-[#5C5E56]">Ritmo necessario</span>
                    <span className="font-mono font-semibold tabular-nums text-[#141512]">
                      {puntiSettimanaNecessari.toLocaleString('it-IT')} PT / sett.
                    </span>
                  </div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#8C8E85] pt-1.5 mt-1 border-t border-[#EAE6DD]">
                    Scadenza {scadenzaDate.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })} · {giorniRimasti} gg rimanenti
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Confronto atleti — solo per l'atleta stesso */}
        {isMe && (
          <div className="pt-5 border-t border-[#141512]">
            <SezioneConfronto atletaId={atleta.id} atletaNome={atleta.nome} categoria={atleta.categoria} />
          </div>
        )}

        {/* Storico eventi — visibile all'atleta e all'admin */}
        {canSeeEvents && eventi && (
          <div className="pt-5 border-t border-[#141512]">
            <div className="flex items-center justify-between mb-3">
              <h2 className="bb-eyebrow">
                {isMe ? 'I tuoi eventi' : 'Eventi'}
              </h2>
              <span className="font-mono text-[10px] tabular-nums text-[#8C8E85]">
                {eventi.length}
              </span>
            </div>

            {eventi.length === 0 ? (
              <div className="bg-[#FAF9F6] rounded-[2px] border border-[#D8D4C9] p-6 text-center text-[#5C5E56] text-xs">
                Nessun evento registrato ancora.{' '}
                <Link href="/registra" className="font-mono uppercase tracking-[0.1em] text-[#1F3A2E] underline ml-1">
                  Registra il primo →
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-[#EAE6DD] border-t border-b border-[#EAE6DD]">
                {eventi.map((e, i) => (
                  <div key={i} className="py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#8C8E85] mb-0.5">
                          {new Date(e.data + 'T12:00:00').toLocaleDateString('it-IT', {
                            weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
                          })}
                          {e.luogo ? ` · ${e.luogo}` : ''}
                        </div>
                        <div className="font-semibold text-[#141512] text-sm truncate">{e.nome}</div>
                        <div className="font-mono text-xs tabular-nums text-[#5C5E56] mt-0.5">
                          {e.percorso} · {e.km} KM · +{e.dislivello_m} M
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          {e.tipologia && (
                            <span className="font-mono text-[9.5px] uppercase tracking-[0.06em] text-[#1F3A2E] bg-[#1F3A2E]/10 px-1.5 py-0.5 rounded-[2px]">
                              {e.tipologia}
                            </span>
                          )}
                          {!e.completato && (
                            <span className="font-mono text-[9.5px] uppercase tracking-[0.06em] text-[#8C6239] bg-[#F5EFE6] border border-[#DECBB3] rounded-[2px] px-1.5 py-0.5">
                              Parziale · {e.km_effettivi} KM
                            </span>
                          )}
                          {e.url && (
                            <a
                              href={e.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#2E4A62] hover:text-[#141512]"
                            >
                              Link ↗
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono font-semibold text-[#C24626] text-base tabular-nums">{e.punti}</div>
                        <div className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#8C8E85]">pt</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Messaggio se stai vedendo la scheda di un altro atleta senza permessi */}
        {!canSeeEvents && (
          <div className="text-center font-mono text-[10px] uppercase tracking-[0.1em] text-[#8C8E85] pt-2">
            Lo storico eventi è visibile solo all&apos;atleta stesso.
          </div>
        )}
      </div>
    </PageShell>
  )
}
