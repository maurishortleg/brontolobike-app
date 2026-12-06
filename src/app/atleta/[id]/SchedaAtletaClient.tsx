'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import PageShell from '@/components/PageShell'
import EventoMappaButton from '@/components/EventoMappaButton'

// ── Tipi confronto ─────────────────────────────────────────────
type AtletaConfronto = { id: string; nome: string; mensile: Record<string, number>; trimestrale: Record<string, number> }
type AtletaMinimo = { id: string; nome: string }

const COLORI_CONFRONTO = ['var(--primary)', 'var(--accent)', 'var(--text-muted)']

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
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-40" role="img" aria-label="Grafico confronto punti">
      {[0.25, 0.5, 0.75, 1].map((f) => {
        const y = PAD_T + chartH * (1 - f)
        return <line key={f} x1={PAD_L} y1={y} x2={W - PAD_R} y2={y} stroke="var(--border)" strokeWidth="1" />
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
                  <rect x={x} y={y} width={barW} height={Math.max(barH, 1)} fill={COLORI_CONFRONTO[ai]} rx="3" opacity={val === 0 ? 0.18 : 1} />
                  {val > 0 && barH > 14 && (
                    <text x={x + barW / 2} y={y + 10} textAnchor="middle" fontSize="7" fill="var(--on-primary)" fontWeight="600">
                      {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                    </text>
                  )}
                </g>
              )
            })}
            <text x={cx} y={H - 6} textAnchor="middle" fontSize="8" fill="var(--text-muted)">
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
    <div className="space-y-3.5">
      <h2 className="font-display text-[22px] font-semibold text-primary">Confronto atleti</h2>

      <div className="flex flex-wrap gap-3">
        {[atletaNome, selezionati[0], selezionati[1]].map((nome, i) => {
          if (!nome && i > 0) return null
          const label = nome ? tuttiAtleti.find((a) => a.id === nome)?.nome ?? (i === 0 ? nome : '') : ''
          const display = i === 0 ? atletaNome : label
          if (!display) return null
          return (
            <div key={i} className="flex items-center gap-1.5 text-[12px] text-text-muted">
              <span className="w-2.5 h-2.5 rounded-pill inline-block" style={{ backgroundColor: COLORI_CONFRONTO[i] }} />
              <span>{display}</span>
            </div>
          )
        })}
      </div>

      <div className="space-y-2.5">
        {[0, 1].map((i) => (
          <div key={i}>
            <label htmlFor={`confronto-atleta-${i}`} className="tg-label">
              Atleta {i + 1} da confrontare
            </label>
            <select
              id={`confronto-atleta-${i}`}
              value={selezionati[i]}
              onChange={(e) => {
                const nuovo = [...selezionati] as [string, string]
                nuovo[i] = e.target.value
                setSelezionati(nuovo)
              }}
              className="tg-input"
            >
              <option value="">— Seleziona atleta {i + 1} —</option>
              {tuttiAtleti
                .filter((a) => a.id !== selezionati[i === 0 ? 1 : 0])
                .map((a) => (
                  <option key={a.id} value={a.id}>{a.nome}</option>
                ))}
            </select>
          </div>
        ))}
      </div>

      <div role="group" aria-label="Periodo confronto" className="grid grid-cols-2 bg-surface-2 rounded-pill p-[3px]">
        {(['trimestrale', 'mensile'] as const).map((p) => {
          const active = periodo === p
          return (
            <button
              key={p}
              type="button"
              aria-pressed={active}
              onClick={() => setPeriodo(p)}
              className={`min-h-[44px] rounded-pill text-[13px] capitalize tg-transition cursor-pointer ${
                active ? 'bg-primary text-on-primary font-semibold' : 'text-primary font-medium'
              }`}
            >
              {p}
            </button>
          )
        })}
      </div>

      <button
        type="button"
        onClick={caricaConfronto}
        disabled={!selezionati[0] && !selezionati[1]}
        className="tg-btn-primary w-full"
      >
        {loading ? 'Caricamento...' : 'Confronta'}
      </button>

      {dati && (
        <div className="bg-bg border border-border rounded-event p-3">
          <GraficoConfronto atleti={atletiDaVisualizzare} periodo={periodo} />
        </div>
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
    <PageShell title="Scheda atleta" eyebrow="Profilo" backHref="/classifica">
      <div className="space-y-4" aria-label="Caricamento scheda atleta">
        <div className="grid grid-cols-2 gap-[10px]">
          <div className="tg-skeleton h-20" />
          <div className="tg-skeleton h-20" />
        </div>
        <div className="tg-skeleton h-24 w-full" />
      </div>
    </PageShell>
  )

  if (errore || !scheda) return (
    <PageShell title="Atleta non trovato" eyebrow="Profilo" backHref="/classifica">
      <div className="py-10 text-center space-y-3">
        <p className="text-[14px] text-text-muted">Atleta non trovato.</p>
        <Link href="/" className="tg-btn-secondary">
          Torna alla Home
        </Link>
      </div>
    </PageShell>
  )

  const { atleta, puntiTotali, posizione, finisher, progressione, sogliaFinisher, isMe, canSeeEvents, eventi, scadenza } = scheda
  const anno = new Date().getFullYear()
  const categoriaLabel = atleta.categoria === 'AMATORI' ? 'Amatori' : 'Cicloturisti'

  const eventiOrdinati = [...(eventi ?? [])].sort((a, b) => a.data.localeCompare(b.data))
  const kmTotali = Math.round(eventiOrdinati.reduce((s, e) => s + (e.completato ? e.km : e.km_effettivi ?? 0), 0))
  const dislivelloTotale = eventiOrdinati.reduce((s, e) => s + (e.dislivello_m ?? 0), 0)
  const eventiCompletati = eventiOrdinati.filter((e) => e.completato).length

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
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[100px]" role="img" aria-label="Andamento punti cumulativi">
        <line x1={PAD} y1={sogliaNormY} x2={W - PAD_R + 4} y2={sogliaNormY}
          stroke={giaFinisher ? 'var(--primary)' : 'var(--border-strong)'} strokeWidth="1.2" strokeDasharray="3 3" />
        <text x={W - PAD_R + 7} y={sogliaNormY + 3} fontSize="8.5" fill={giaFinisher ? 'var(--primary)' : 'var(--text-muted)'} fontWeight="600">
          {(sogliaFinisher / 1000).toFixed(0)}K
        </text>

        {puntiCumulativi.length > 1 && (
          <polygon
            points={`${toX(0)},${H - PAD} ${pts.join(' ')} ${toX(puntiCumulativi.length - 1)},${H - PAD}`}
            fill="var(--surface-2)"
            opacity="0.7"
          />
        )}

        <polyline points={pts.join(' ')} fill="none" stroke="var(--primary)"
          strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

        <circle cx={lastPt[0]} cy={lastPt[1]} r="4" fill="var(--accent)" />
      </svg>
    )
  }

  return (
    <PageShell
      title={atleta.nome}
      eyebrow={`Scheda atleta · ${categoriaLabel}`}
      backHref="/classifica"
      actions={
        finisher ? (
          <span className="inline-flex items-center px-3 py-1 rounded-pill bg-primary text-on-primary text-[12px] font-semibold">
            Finisher
          </span>
        ) : undefined
      }
    >
      <div className="space-y-6">
        {(atleta.numero_tessera || (isMe && atleta.data_nascita)) && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-text-muted pb-3 border-b border-surface-2">
            {atleta.numero_tessera && <span>Tessera #{atleta.numero_tessera}</span>}
            {isMe && atleta.data_nascita && (
              <span>
                Nato/a il {new Date(atleta.data_nascita + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}
              </span>
            )}
          </div>
        )}

        {/* Punti e posizione */}
        <div className="grid grid-cols-2 gap-[10px]">
          <div className="bg-surface-2 rounded-event px-4 py-[14px]">
            <div className="font-display text-[30px] font-extrabold leading-none text-primary tg-tabular">
              {puntiTotali.toLocaleString('it-IT')}
            </div>
            <div className="text-[12px] text-text-muted mt-1.5">punti {anno}</div>
          </div>
          <div className="bg-surface-2 rounded-event px-4 py-[14px]">
            <div className="font-display text-[30px] font-extrabold leading-none text-accent tg-tabular">
              #{posizione}
            </div>
            <div className="text-[12px] text-text-muted mt-1.5">in classifica</div>
          </div>
        </div>

        {/* Progressione Finisher */}
        {!finisher ? (
          <div>
            <div className="flex justify-between text-[12px] text-text-muted mb-1.5">
              <span>Progressione Finisher</span>
              <span className="tg-tabular font-medium text-text">
                {puntiTotali.toLocaleString('it-IT')} / {sogliaFinisher.toLocaleString('it-IT')} pt
              </span>
            </div>
            <div className="w-full bg-surface-2 h-2.5 rounded-pill overflow-hidden">
              <div
                className="bg-primary h-2.5 rounded-pill"
                style={{ width: `${progressione}%` }}
              />
            </div>
            <div className="text-[12px] text-text-muted text-right mt-1.5 tg-tabular">
              Mancano {(sogliaFinisher - puntiTotali).toLocaleString('it-IT')} pt
            </div>
          </div>
        ) : (
          <div className="bg-surface-2 rounded-event py-3 px-4 text-center text-[14px] font-semibold text-primary">
            Soglia Finisher raggiunta
          </div>
        )}

        {/* Statistiche stagione */}
        {canSeeEvents && eventi && eventi.length > 0 && (
          <div className="pt-5 border-t border-surface-2 space-y-4">
            <h2 className="font-display text-[22px] font-semibold text-primary">Statistiche stagione</h2>
            <div className="grid grid-cols-3 gap-[10px]">
              <div className="bg-surface-2 rounded-event p-3 text-center">
                <div className="font-display text-[22px] font-extrabold text-primary tg-tabular leading-none">
                  {kmTotali.toLocaleString('it-IT')}
                </div>
                <div className="text-[12px] text-text-muted mt-1">km totali</div>
              </div>
              <div className="bg-surface-2 rounded-event p-3 text-center">
                <div className="font-display text-[22px] font-extrabold text-primary tg-tabular leading-none">
                  {dislivelloTotale.toLocaleString('it-IT')}
                </div>
                <div className="text-[12px] text-text-muted mt-1">m dislivello</div>
              </div>
              <div className="bg-surface-2 rounded-event p-3 text-center">
                <div className="font-display text-[22px] font-extrabold text-primary tg-tabular leading-none">
                  {eventiCompletati}
                </div>
                <div className="text-[12px] text-text-muted mt-1">completati</div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5 text-[12px] text-text-muted">
                <span>Andamento punti</span>
                <span>Target <strong className="text-primary">{sogliaFinisher.toLocaleString('it-IT')} pt</strong></span>
              </div>
              <div className="bg-bg border border-border rounded-event p-2.5">
                <GraficoPunti />
              </div>
              {puntiCumulativi.length >= 2 && (
                <div className="flex justify-between text-[12px] text-text-muted mt-1">
                  <span>{new Date(eventiOrdinati[0].data + 'T12:00:00').toLocaleDateString('it-IT', { day: '2-digit', month: 'short' })}</span>
                  <span>{new Date(eventiOrdinati[eventiOrdinati.length - 1].data + 'T12:00:00').toLocaleDateString('it-IT', { day: '2-digit', month: 'short' })}</span>
                </div>
              )}

              {!finisher && (
                <div className="bg-bg border border-border rounded-event p-4 space-y-1.5 mt-3">
                  <div className="flex justify-between text-[14px]">
                    <span className="text-text-muted">Punti mancanti</span>
                    <span className="font-display font-semibold tg-tabular text-accent">
                      {puntiMancanti.toLocaleString('it-IT')} pt
                    </span>
                  </div>
                  <div className="flex justify-between text-[14px]">
                    <span className="text-text-muted">Ritmo necessario</span>
                    <span className="font-display font-semibold tg-tabular text-primary">
                      {puntiSettimanaNecessari.toLocaleString('it-IT')} pt / sett.
                    </span>
                  </div>
                  <div className="text-[12px] text-text-muted pt-1.5 mt-1 border-t border-surface-2">
                    Scadenza {scadenzaDate.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })} · {giorniRimasti} giorni rimanenti
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Confronto atleti */}
        {isMe && (
          <div className="pt-5 border-t border-surface-2">
            <SezioneConfronto atletaId={atleta.id} atletaNome={atleta.nome} categoria={atleta.categoria} />
          </div>
        )}

        {/* Storico eventi */}
        {canSeeEvents && eventi && (
          <div className="pt-5 border-t border-surface-2 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[22px] font-semibold text-primary">
                {isMe ? 'I tuoi eventi' : 'Eventi'}
              </h2>
              <span className="tg-pill tg-tabular">{eventi.length}</span>
            </div>

            {eventi.length === 0 ? (
              <div className="bg-bg rounded-event border border-border p-6 text-center space-y-3">
                <p className="text-[14px] text-text-muted">Nessun evento registrato ancora.</p>
                <Link href="/registra" className="tg-btn-primary">
                  Registra il primo →
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-surface-2">
                {eventi.map((e, i) => (
                  <article key={i} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="text-[12px] font-medium text-accent mb-0.5">
                          {new Date(e.data + 'T12:00:00').toLocaleDateString('it-IT', {
                            weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
                          })}
                          {e.luogo ? ` · ${e.luogo}` : ''}
                        </div>
                        <div className="text-[15px] font-semibold text-text leading-[1.3] truncate">{e.nome}</div>
                        <div className="text-[12px] text-text-muted tg-tabular mt-0.5">
                          {e.percorso} · {e.km} km · +{e.dislivello_m} m
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                          {e.tipologia && (
                            <span className="tg-pill text-[11px]">{e.tipologia}</span>
                          )}
                          {!e.completato && (
                            <span className="tg-pill text-[11px] text-accent">
                              Parziale · {e.km_effettivi} km
                            </span>
                          )}
                          {e.url && (
                            <a
                              href={e.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center min-h-[44px] text-[12px] font-medium text-accent hover:text-primary tg-transition"
                            >
                              Sito evento →
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="flex items-start gap-2.5 shrink-0">
                        <EventoMappaButton eventoNome={e.nome} luogo={e.luogo} />
                        <div className="text-right">
                          <div className="font-display text-[22px] font-extrabold text-primary tg-tabular leading-none">{e.punti}</div>
                          <div className="text-[11px] text-text-muted mt-0.5">pt</div>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {!canSeeEvents && (
          <p className="text-center text-[13px] text-text-muted pt-2">
            Lo storico eventi è visibile solo all&apos;atleta stesso.
          </p>
        )}
      </div>
    </PageShell>
  )
}
