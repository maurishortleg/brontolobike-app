'use client'

import { useState, useEffect } from 'react'

type Props = {
  onDataSelezionata: (data: string) => void
  dataSelezionata: string | null
  apiPallini?: '/api/eventi-calendario' | '/api/calendario-club'
}

const GIORNI = ['LU', 'MA', 'ME', 'GI', 'VE', 'SA', 'DO']
const MESI = [
  'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
  'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre',
]

function colorePerTipologia(tipologia: string): string {
  const t = tipologia.toLowerCase()
  if (t.includes('gravel') || t.includes('brevetto permanente gravel')) return '#4E5D3E' // Verde Oliva
  if (t.includes('mtb'))                                                  return '#3B472E' // Oliva scuro
  if (t.includes('randonn') || t.includes('brevetto permanente strada') || t.includes('percorso con credenziale')) return '#2E4A62' // Ardesia
  if (t.includes('gran') || t.includes('fondo') || t.includes('crit'))   return '#4E5D3E' // Oliva
  if (t.includes('trail'))                                                return '#6D3B8E' // Viola
  if (t.includes('ciclocross'))                                           return '#6D3B8E' // Viola
  if (t.includes('pedalata'))                                             return '#7A683B' // Ocra
  if (t.includes('uva fragola') || t.includes('brontolo') || t.includes('camp')) return '#6D3B8E' // Viola
  return '#4E5D3E'
}

export default function Calendario({ onDataSelezionata, dataSelezionata, apiPallini = '/api/eventi-calendario' }: Props) {
  const oggi = new Date()
  const [anno, setAnno] = useState(oggi.getFullYear())
  const [mese, setMese] = useState(oggi.getMonth())
  const [giorniConEventi, setGiorniConEventi] = useState<Set<string>>(new Set())
  const [tipologiePerGiorno, setTipologiePerGiorno] = useState<Record<string, string>>({})

  const meseStr = `${anno}-${String(mese + 1).padStart(2, '0')}`

  useEffect(() => {
    fetch(`${apiPallini}?mese=${meseStr}`)
      .then((r) => r.json())
      .then((d) => {
        setGiorniConEventi(new Set(d.giorni ?? []))
        setTipologiePerGiorno(d.tipologie ?? {})
      })
      .catch(() => { setGiorniConEventi(new Set()); setTipologiePerGiorno({}) })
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
    <div className="bg-[#FAF9F6] rounded-xl border border-[#DDD9CE] p-4 mb-4">
      {/* Header mese */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E4E0D6]">
        <button
          onClick={mesePrecedente}
          className="w-8 h-8 flex items-center justify-center font-mono text-sm text-[#5C5E56] hover:text-[#141512] hover:bg-[#EEF1EA] rounded-lg transition-colors cursor-pointer"
          aria-label="Mese precedente"
        >
          ←
        </button>
        <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#141512]">
          {MESI[mese]} {anno}
        </span>
        <button
          onClick={meseSuccessivo}
          className="w-8 h-8 flex items-center justify-center font-mono text-sm text-[#5C5E56] hover:text-[#141512] hover:bg-[#EEF1EA] rounded-lg transition-colors cursor-pointer"
          aria-label="Mese successivo"
        >
          →
        </button>
      </div>

      {/* Intestazione giorni */}
      <div className="grid grid-cols-7 mb-1.5">
        {GIORNI.map((g) => (
          <div key={g} className="text-center font-mono text-[10px] tracking-[0.12em] text-[#8C8E85] py-1">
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
          const tipologia = tipologiePerGiorno[dataStr] ?? ''
          const colore = haEventi ? colorePerTipologia(tipologia) : ''

          return (
            <button
              key={i}
              onClick={() => onDataSelezionata(isSelezionato ? '' : dataStr)}
              className={`relative flex flex-col items-center justify-center h-9 w-full rounded-lg font-mono text-xs tabular-nums transition-colors cursor-pointer
                ${isSelezionato ? 'bg-[#141512] text-[#FAF9F6] font-semibold' : ''}
                ${isOggi && !isSelezionato ? 'border border-[#6D3B8E] text-[#6D3B8E] font-semibold bg-[#F3EDF7]/60' : ''}
                ${!isSelezionato && !isOggi && haEventi ? 'bg-[#EEF1EA]/70 text-[#141512] font-semibold hover:bg-[#EEF1EA]' : ''}
                ${!isSelezionato && !isOggi && !haEventi ? 'text-[#5C5E56] hover:bg-[#EAE6DD]/70' : ''}
              `}
            >
              {giorno}
              {haEventi && (
                <span
                  className="absolute bottom-1 w-1.5 h-1.5 rounded-full"
                  style={{ background: isSelezionato ? '#D4FF00' : colore }}
                />
              )}
            </button>
          )
        })}
      </div>

      {dataSelezionata && (
        <button
          onClick={() => onDataSelezionata('')}
          className="mt-3 pt-2.5 border-t border-[#E4E0D6] font-mono text-[10px] uppercase tracking-[0.12em] text-[#6D3B8E] hover:text-[#141512] w-full text-center cursor-pointer"
        >
          × Rimuovi filtro data
        </button>
      )}
    </div>
  )
}
