'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import PageShell from '@/components/PageShell'

type AtletaClassifica = {
  id: string
  nome: string
  punti: number
  finisher: boolean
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
        if (d.stagioni?.length) setStagioni(d.stagioni)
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
    <PageShell title={`Classifica ${anno}`} eyebrow="RANKING · CAMPIONATO SOCIALE">
      <div>

        {/* Selettore Stagione */}
        {stagioni.length > 1 && (
          <div className="flex gap-2 mb-5">
            {stagioni.map((s) => (
              <button
                key={s.anno}
                onClick={() => setAnno(s.anno)}
                className={`flex-1 py-2 px-3 rounded-lg font-mono text-[11px] uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                  anno === s.anno
                    ? 'bg-[#141512] text-[#FAF9F6] border-[#141512]'
                    : 'bg-[#FAF9F6] text-[#5C5E56] border-[#DDD9CE] hover:border-[#4E5D3E] hover:text-[#141512]'
                }`}
              >
                {s.attiva ? `Stagione ${s.anno}` : `Archivio ${s.anno}`}
              </button>
            ))}
          </div>
        )}

        {/* Campione Sociale */}
        {campione && (
          <div className="bg-[#141512] text-[#FAF9F6] rounded-xl p-4 mb-5 border border-[#4E5D3E]">
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#D4FF00] mb-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4FF00]" />
              Campione Sociale {anno}
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <div className="font-semibold text-lg tracking-[-0.02em]">{campione.nome}</div>
              <div className="font-mono text-base font-semibold tabular-nums">
                {campione.punti.toLocaleString('it-IT')} <span className="text-[10px] text-[#D4FF00]">PT</span>
              </div>
            </div>
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#A8B5AD] mt-1">
              Categoria {campione.categoria === 'AMATORI' ? 'Amatori' : 'Cicloturisti'}
            </div>
          </div>
        )}

        {/* Banner Finisher */}
        {finishers.length > 0 && (
          <div className="bg-[#EEF1EA]/70 border border-[#4E5D3E]/30 rounded-xl p-4 mb-5">
            <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-[#4E5D3E]/15">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#4E5D3E]">
                Finisher {anno} · {categoria === 'AMATORI' ? 'Amatori' : 'Cicloturisti'}
              </span>
              <span className="font-mono text-[10px] tabular-nums px-2 py-0.5 rounded-full bg-[#4E5D3E] text-[#FAF9F6]">
                {finishers.length}
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              {finishers.map((a) => (
                <div key={a.id} className="flex justify-between items-baseline text-sm">
                  <span className="font-medium text-[#141512]">{a.nome}</span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#4E5D3E]">
                    {a.punti.toLocaleString('it-IT')} PT
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Info scadenza campione */}
        {!campione && scadenzaFormattata && (
          <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#8C8E85] text-center mb-4">
            Chiusura classifica: {scadenzaFormattata}
          </div>
        )}

        {/* Tab categorie */}
        <div className="grid grid-cols-2 border border-[#DDD9CE] rounded-xl p-1 mb-3 bg-[#FAF9F6]">
          {(['AMATORI', 'CICLOTURISTI'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoria(cat)}
              className={`py-2 rounded-lg font-mono text-[11px] uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                categoria === cat
                  ? 'bg-[#141512] text-[#FAF9F6]'
                  : 'text-[#5C5E56] hover:text-[#141512]'
              }`}
            >
              {cat === 'AMATORI' ? 'Amatori' : 'Cicloturisti'}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between pb-2 mb-1 border-b-2 border-[#4E5D3E]">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#8C8E85]">
            Pos / Atleta
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#4E5D3E]">
            Soglia Finisher {sogliaFinisher.toLocaleString('it-IT')} PT
          </span>
        </div>

        {loading ? (
          <div className="text-center font-mono text-xs uppercase tracking-[0.12em] text-[#8C8E85] py-10">
            Caricamento...
          </div>
        ) : classifica.length === 0 ? (
          <div className="py-10 text-center font-mono text-xs uppercase tracking-[0.1em] text-[#8C8E85]">
            Nessun atleta in questa categoria
          </div>
        ) : (
          <div className="divide-y divide-[#EAE6DD]">
            {classifica.map((a, i) => (
              <div
                key={a.id}
                className={`py-3 px-2 rounded-lg flex items-center gap-3.5 transition-colors hover:bg-[#FAF9F6] ${
                  a.finisher ? 'bg-[#EEF1EA]/45' : ''
                }`}
              >
                <span
                  className={`font-mono text-xs tabular-nums w-7 shrink-0 ${
                    i === 0 && a.punti > 0 ? 'font-semibold text-[#6D3B8E]' : 'text-[#8C8E85]'
                  }`}
                >
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div className="flex-1 min-w-0">
                  <Link
                    href={`/atleta/${a.id}`}
                    className="text-[14px] font-medium text-[#141512] hover:text-[#6D3B8E] truncate block transition-colors"
                  >
                    {a.nome}
                  </Link>
                  {a.finisher && (
                    <span className="inline-flex items-center gap-1 mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#FAF9F6] bg-[#4E5D3E] px-2 py-0.5 rounded-full">
                      <span className="w-1 h-1 rounded-full bg-[#D4FF00]" />
                      Finisher
                    </span>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-sm font-semibold tabular-nums text-[#141512]">
                    {a.punti.toLocaleString('it-IT')}
                  </div>
                  <div className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#8C8E85]">
                    pt
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageShell>
  )
}
