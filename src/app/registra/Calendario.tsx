'use client'

import { useState, useEffect } from 'react'

type Props = {
  onDataSelezionata: (data: string) => void
  dataSelezionata: string | null
  apiPallini?: '/api/eventi-calendario' | '/api/calendario-club'
}

const GIORNI = ['Lu', 'Ma', 'Me', 'Gi', 'Ve', 'Sa', 'Do']
const MESI = [
  'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
  'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre',
]

export default function Calendario({ onDataSelezionata, dataSelezionata, apiPallini = '/api/eventi-calendario' }: Props) {
  const oggi = new Date()
  const [anno, setAnno] = useState(oggi.getFullYear())
  const [mese, setMese] = useState(oggi.getMonth())
  const [giorniConEventi, setGiorniConEventi] = useState<Set<string>>(new Set())

  const meseStr = `${anno}-${String(mese + 1).padStart(2, '0')}`

  useEffect(() => {
    fetch(`${apiPallini}?mese=${meseStr}`)
      .then((r) => r.json())
      .then((d) => {
        setGiorniConEventi(new Set(d.giorni ?? []))
      })
      .catch(() => { setGiorniConEventi(new Set()) })
  }, [meseStr, apiPallini])

  function mesePrecedente() {
    if (mese === 0) { setMese(11); setAnno(a => a - 1) }
    else setMese(m => m - 1)
  }

  function meseSuccessivo() {
    if (mese === 11) { setMese(0); setAnno(a => a + 1) }
    else setMese(m => m + 1)
  }

  function costruisciGriglia() {
    const primoGiorno = new Date(anno, mese, 1)
    const ultimoGiorno = new Date(anno, mese + 1, 0)
    const offsetInizio = (primoGiorno.getDay() + 6) % 7
    const totaleDays = ultimoGiorno.getDate()
    const celle: (number | null)[] = [
      ...Array(offsetInizio).fill(null),
      ...Array.from({ length: totaleDays }, (_, i) => i + 1),
    ]
    while (celle.length % 7 !== 0) celle.push(null)
    return celle
  }

  const griglia = costruisciGriglia()
  const oggiStr = oggi.toISOString().split('T')[0]

  return (
    <div className="bg-bg rounded-event border border-border p-4 mb-[18px]">
      {/* Header mese */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-surface-2">
        <button
          type="button"
          onClick={mesePrecedente}
          className="w-[44px] h-[44px] flex items-center justify-center rounded-input text-primary hover:bg-surface-2 tg-transition cursor-pointer"
          aria-label="Mese precedente"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M10 3.5L5.5 8L10 12.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <span className="font-display text-[18px] font-semibold text-primary">
          {MESI[mese]} {anno}
        </span>
        <button
          type="button"
          onClick={meseSuccessivo}
          className="w-[44px] h-[44px] flex items-center justify-center rounded-input text-primary hover:bg-surface-2 tg-transition cursor-pointer"
          aria-label="Mese successivo"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M6 3.5L10.5 8L6 12.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {/* Intestazione giorni */}
      <div className="grid grid-cols-7 mb-1.5">
        {GIORNI.map((g) => (
          <div key={g} className="text-center text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted py-1">
            {g}
          </div>
        ))}
      </div>

      {/* Griglia giorni */}
      <div className="grid grid-cols-7 gap-1">
        {griglia.map((giorno, i) => {
          if (!giorno) return <div key={i} />

          const dataStr = `${anno}-${String(mese + 1).padStart(2, '0')}-${String(giorno).padStart(2, '0')}`
          const isOggi = dataStr === oggiStr
          const isSelezionato = dataStr === dataSelezionata
          const haEventi = giorniConEventi.has(dataStr)

          return (
            <button
              type="button"
              key={i}
              onClick={() => onDataSelezionata(isSelezionato ? '' : dataStr)}
              aria-pressed={isSelezionato}
              aria-label={`${giorno} ${MESI[mese]} ${anno}${haEventi ? ' (eventi in programma)' : ''}`}
              className={`relative flex flex-col items-center justify-center min-h-[44px] w-full rounded-date text-[14px] tg-tabular tg-transition cursor-pointer
                ${isSelezionato ? 'bg-primary text-on-primary font-semibold' : ''}
                ${isOggi && !isSelezionato ? 'border border-accent text-accent font-semibold bg-surface' : ''}
                ${!isSelezionato && !isOggi && haEventi ? 'bg-surface-2 text-primary font-semibold hover:bg-surface' : ''}
                ${!isSelezionato && !isOggi && !haEventi ? 'text-text hover:bg-surface-2' : ''}
              `}
            >
              <span>{giorno}</span>
              {haEventi && (
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-pill mt-0.5 ${
                    isSelezionato ? 'bg-on-primary' : 'bg-accent'
                  }`}
                />
              )}
            </button>
          )
        })}
      </div>

      {dataSelezionata && (
        <button
          type="button"
          onClick={() => onDataSelezionata('')}
          className="mt-3 w-full min-h-[44px] rounded-input text-[13px] font-medium text-accent hover:bg-surface-2 tg-transition cursor-pointer"
        >
          Rimuovi filtro data
        </button>
      )}
    </div>
  )
}
