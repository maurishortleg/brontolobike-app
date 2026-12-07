'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import PageShell from '@/components/PageShell'

type LivelloBadgeSintesi = {
  id: string
  nome: string
  oltreFinisher: boolean
} | null

type AtletaClassifica = {
  id: string
  nome: string
  punti: number
  finisher: boolean
  livello?: LivelloBadgeSintesi
}

type Campione = {
  id: string
  nome: string
  categoria: string
  punti: number
} | null

type StagioneInfo = {
  anno: number
  attiva: boolean
}

export default function ClassificaClient() {
  const [categoria, setCategoria] = useState<'AMATORI' | 'CICLOTURISTI'>('AMATORI')
  const [anno, setAnno] = useState<number>(2027)
  const [stagioni, setStagioni] = useState<StagioneInfo[]>([])
  const [classifica, setClassifica] = useState<AtletaClassifica[]>([])
  const [campione, setCampione] = useState<Campione>(null)
  const [scadenza, setScadenza] = useState<string>('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`/api/campione-sociale?anno=${anno}`)
      .then((r) => r.json())
      .then((d) => { setCampione(d.campione); setScadenza(d.scadenza) })
      .catch(() => {})
  }, [anno])

  useEffect(() => {
    setLoading(true)
    fetch(`/api/classifica?categoria=${categoria}&anno=${anno}`)
      .then((r) => r.json())
      .then((d) => {
        setClassifica(d.classifica ?? [])
        if (d.stagioni?.length) {
          setStagioni((d.stagioni as StagioneInfo[]).filter((s) => s.anno !== 2026))
        }
        if (d.anno) setAnno(d.anno)
      })
      .catch(() => setClassifica([]))
      .finally(() => setLoading(false))
  }, [categoria, anno])

  const sogliaFinisher = categoria === 'AMATORI' ? 9000 : 4000

  const scadenzaFormattata = scadenza
    ? new Date(scadenza + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
    : ''

  const finishers = classifica.filter((a) => a.finisher)

  return (
    <PageShell title={`Classifica ${anno}`} eyebrow="Campionato Sociale · Ranking">
      <div className="space-y-[18px]">

        {/* Selettore Stagione */}
        {stagioni.length > 1 && (
          <div role="group" aria-label="Seleziona stagione" className="flex flex-wrap gap-[10px]">
            {stagioni.map((s) => {
              const active = anno === s.anno
              return (
                <button
                  key={s.anno}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setAnno(s.anno)}
                  className={`flex-1 min-h-[44px] px-4 rounded-pill text-[14px] font-medium tg-transition cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary font-semibold'
                      : 'bg-surface border border-border-strong text-primary hover:bg-surface-2'
                  }`}
                >
                  {s.attiva ? `Stagione ${s.anno}` : `Archivio ${s.anno}`}
                </button>
              )
            })}
          </div>
        )}

        {/* Campione Sociale */}
        {campione && (
          <div className="bg-primary text-on-primary rounded-event p-5">
            <div className="text-[12px] font-medium text-on-primary-muted mb-1">
              Campione Sociale {anno}
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div className="font-display text-[22px] font-semibold leading-tight">
                {campione.nome}
              </div>
              <div className="font-display text-[24px] font-extrabold tg-tabular">
                {campione.punti.toLocaleString('it-IT')} <span className="text-[12px] font-medium text-on-primary-muted">pt</span>
              </div>
            </div>
            <div className="text-[12px] text-on-primary-muted mt-1">
              Categoria {campione.categoria === 'AMATORI' ? 'Amatori' : 'Cicloturisti'}
            </div>
          </div>
        )}

        {/* Banner Finisher */}
        {finishers.length > 0 && (
          <div className="bg-surface-2 rounded-event p-4">
            <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-border">
              <h2 className="font-display text-[18px] font-semibold text-primary">
                Finisher {anno} · {categoria === 'AMATORI' ? 'Amatori' : 'Cicloturisti'}
              </h2>
              <span className="tg-pill bg-surface tg-tabular">{finishers.length}</span>
            </div>
            <div className="space-y-1.5">
              {finishers.map((a) => (
                <div key={a.id} className="flex justify-between items-baseline text-[14px]">
                  <span className="font-medium text-text">{a.nome}</span>
                  <span className="font-display font-semibold tg-tabular text-primary">
                    {a.punti.toLocaleString('it-IT')} pt
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Controllo segmentato categorie + scadenza */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filtra per categoria"
            className="grid grid-cols-2 bg-surface-2 rounded-pill p-[3px] w-full sm:w-auto sm:min-w-[280px]"
          >
            {(['AMATORI', 'CICLOTURISTI'] as const).map((cat) => {
              const active = categoria === cat
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategoria(cat)}
                  className={`min-h-[44px] px-4 rounded-pill text-[14px] tg-transition cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary font-semibold'
                      : 'bg-transparent text-primary font-medium hover:bg-surface/60'
                  }`}
                >
                  {cat === 'AMATORI' ? 'Amatori' : 'Cicloturisti'}
                </button>
              )
            })}
          </div>

          <div className="text-[12px] text-text-muted sm:text-right">
            <div>Soglia Finisher: <span className="font-semibold text-primary tg-tabular">{sogliaFinisher.toLocaleString('it-IT')} pt</span></div>
            {!campione && scadenzaFormattata && (
              <div>Chiusura al {scadenzaFormattata}</div>
            )}
          </div>
        </div>

        {/* Lista classifica */}
        {loading ? (
          <div className="space-y-[10px]" aria-label="Caricamento classifica">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="tg-skeleton h-[60px] w-full" />
            ))}
          </div>
        ) : classifica.length === 0 ? (
          <div className="py-10 text-center text-[14px] text-text-muted">
            Nessun atleta in questa categoria
          </div>
        ) : (
          <div className="space-y-[10px]">
            {classifica.map((a, i) => {
              const isPodio = i < 3
              return (
                <div
                  key={a.id}
                  className={`rounded-event px-4 py-3 flex items-center gap-3.5 ${
                    isPodio
                      ? 'bg-surface-2'
                      : 'bg-surface border border-border'
                  }`}
                >
                  <span
                    className={`font-display text-[22px] font-extrabold leading-none w-9 text-center shrink-0 tg-tabular ${
                      isPodio ? 'text-accent' : 'text-primary'
                    }`}
                  >
                    {i + 1}
                  </span>

                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/atleta/${a.id}`}
                      className="inline-flex items-center min-h-[44px] text-[15px] font-semibold text-text hover:text-primary tg-transition max-w-full"
                    >
                      <span className="truncate">{a.nome}</span>
                    </Link>
                    {a.livello && (
                      <div className="-mt-1.5 mb-1">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-pill text-[11px] font-semibold leading-tight ${
                            a.livello.oltreFinisher
                              ? 'bg-primary text-on-primary'
                              : 'border border-border-strong bg-surface text-primary'
                          }`}
                        >
                          {a.livello.nome}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-display text-[20px] font-extrabold leading-none text-primary tg-tabular">
                      {a.punti.toLocaleString('it-IT')}
                    </div>
                    <div className="text-[11px] text-text-muted mt-0.5">
                      pt
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </PageShell>
  )
}
