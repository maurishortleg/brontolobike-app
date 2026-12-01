'use client'

import { useState, useEffect } from 'react'
import Calendario from '@/app/registra/Calendario'
import PageShell from '@/components/PageShell'

type Registrazione = {
  evento: string
  percorso: string
  km: number
  dislivello_m: number
  completato: boolean
  km_effettivi: number
  punti: number
}

type EventoCatalogo = {
  id: string
  nome: string
  data: string | null
  data_fine: string | null
  luogo: string | null
  tipologia: string | null
  url: string
  percorsi: { nome: string; km: number; dislivello: number | null; tipologia?: string | null }[]
  immagine_url?: string | null
}

type EventoLibero = {
  id: string
  nome: string
  tipologia: string | null
  url: string
  percorsi: { nome: string; km: number; dislivello: number | null }[]
  immagine_url?: string | null
  luogo: string | null
}

export default function CalendarioClient() {
  const [dataSelezionata, setDataSelezionata] = useState<string>('')
  const [registrazioni, setRegistrazioni] = useState<Registrazione[]>([])
  const [eventiCatalogo, setEventiCatalogo] = useState<EventoCatalogo[]>([])
  const [eventiLiberi, setEventiLiberi] = useState<EventoLibero[]>([])
  const [loading, setLoading] = useState(false)
  const [imgIngrandita, setImgIngrandita] = useState<string | null>(null)
  const [liberiAperti, setLiberiAperti] = useState(false)

  // Carica i percorsi liberi una sola volta (non dipendono dalla data)
  useEffect(() => {
    fetch('/api/eventi-per-data?data=2099-01-01')
      .then(r => r.json())
      .then(d => setEventiLiberi(d.liberi ?? []))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!dataSelezionata) { setRegistrazioni([]); setEventiCatalogo([]); return }
    setLoading(true)
    Promise.all([
      fetch(`/api/calendario-club/giorno?data=${dataSelezionata}`).then((r) => r.json()),
      fetch(`/api/eventi-per-data?data=${dataSelezionata}`).then((r) => r.json()),
    ])
      .then(([club, catalogo]) => {
        setRegistrazioni(club.registrazioni ?? [])
        setEventiCatalogo(catalogo.risultati ?? [])
      })
      .catch(() => { setRegistrazioni([]); setEventiCatalogo([]) })
      .finally(() => setLoading(false))
  }, [dataSelezionata])

  const dataFormattata = dataSelezionata
    ? new Date(dataSelezionata + 'T12:00:00').toLocaleDateString('it-IT', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      })
    : null

  return (
    <PageShell title="Il mio calendario" eyebrow="AGENDA MENSILE · ATTIVITÀ">
      {/* Lightbox */}
      {imgIngrandita && (
        <div
          className="fixed inset-0 bg-[#141512]/85 z-50 flex items-center justify-center p-4"
          onClick={() => setImgIngrandita(null)}
        >
          <img
            src={imgIngrandita}
            alt="Locandina evento"
            className="max-w-full max-h-full rounded-[2px] border border-[#D8D4C9]"
          />
        </div>
      )}

      <div>
        <Calendario
          onDataSelezionata={setDataSelezionata}
          dataSelezionata={dataSelezionata}
          apiPallini="/api/calendario-club"
        />

        {/* Banner percorsi liberi (sempre visibile) */}
        {eventiLiberi.length > 0 && (
          <div className="my-4 rounded-[2px] border border-[#CFD6DC] bg-[#FAF9F6] overflow-hidden">
            <button
              onClick={() => setLiberiAperti(!liberiAperti)}
              className="w-full flex items-center justify-between px-3.5 py-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#2E4A62]">
                  {eventiLiberi.length} percors{eventiLiberi.length === 1 ? 'o libero' : 'i liberi'} tutto l&apos;anno
                </span>
              </div>
              <span className={`font-mono text-xs text-[#2E4A62] transition-transform ${liberiAperti ? 'rotate-180' : ''}`}>
                ▾
              </span>
            </button>

            {liberiAperti && (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-[#E2E7EB] flex flex-col gap-2 bg-white">
                <p className="text-[11px] text-[#5C5E56] mb-1">
                  Brevetti permanenti e percorsi con credenziale — nessuna data fissa, percorribili durante tutta la stagione.
                </p>
                {eventiLiberi.map(ev => (
                  <div
                    key={ev.id}
                    className="p-3 rounded-[2px] bg-[#FAF9F6] border border-[#E2DED4]"
                  >
                    <div className="text-[13px] font-semibold text-[#141512]">{ev.nome}</div>
                    {ev.tipologia && (
                      <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#2E4A62] mt-0.5">
                        {ev.tipologia}
                      </div>
                    )}
                    {ev.percorsi?.length > 0 && (
                      <div className="font-mono text-[11px] tabular-nums text-[#5C5E56] mt-1">
                        {ev.percorsi.map((p, i) => (
                          <span key={i}>{i > 0 ? ' · ' : ''}{p.km ? `${p.km} KM` : p.nome}</span>
                        ))}
                      </div>
                    )}
                    {ev.url && (
                      <a
                        href={ev.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#2E4A62] hover:text-[#141512] mt-1.5 inline-block"
                      >
                        Sito ufficiale ↗
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {!dataSelezionata && (
          <p className="text-center font-mono text-[11px] uppercase tracking-[0.1em] text-[#8C8E85] mt-5">
            Seleziona un giorno per visualizzare gli eventi
          </p>
        )}

        {loading && (
          <div className="text-center font-mono text-xs uppercase tracking-[0.12em] text-[#8C8E85] py-6">
            Caricamento...
          </div>
        )}

        {dataSelezionata && !loading && (
          <div className="mt-4">
            <h2 className="font-mono text-[11px] font-semibold text-[#5C5E56] uppercase tracking-[0.12em] pb-2 mb-3 border-b border-[#141512]">
              {dataFormattata}
            </h2>

            {/* Le mie registrazioni */}
            {registrazioni.length === 0 ? (
              <div className="bg-[#FAF9F6] rounded-[2px] border border-[#D8D4C9] p-6 text-center text-[#5C5E56] text-xs">
                Nessuna registrazione per questo giorno
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {registrazioni.map((r, i) => (
                  <div key={i} className="bg-[#FAF9F6] rounded-[2px] border border-[#D8D4C9] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#141512] text-[14px]">{r.evento}</div>
                        <div className="font-mono text-xs tabular-nums text-[#5C5E56] mt-1">
                          {r.percorso} · {r.km} KM · +{r.dislivello_m} M
                        </div>
                        {!r.completato && (
                          <span className="inline-block mt-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[#8C6239] bg-[#F5EFE6] border border-[#DECBB3] rounded-[2px] px-2 py-0.5">
                            Parziale · {r.km_effettivi} KM
                          </span>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono font-semibold text-[#C24626] text-base tabular-nums">
                          {r.punti}
                        </span>
                        <span className="block font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#8C8E85]">
                          PT
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Eventi dal catalogo */}
            {eventiCatalogo.length > 0 && (
              <div className="mt-6">
                <h3 className="font-mono text-[10px] font-semibold text-[#5C5E56] uppercase tracking-[0.14em] mb-2.5">
                  Eventi in calendario
                </h3>
                <div className="flex flex-col gap-2.5">
                  {eventiCatalogo.map((ev) => (
                    <div key={ev.id} className="bg-[#FAF9F6] rounded-[2px] border border-[#D8D4C9] p-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-[#141512] text-sm">{ev.nome}</div>
                          {ev.luogo && (
                            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#8C8E85] mt-0.5">
                              {ev.luogo}
                            </div>
                          )}
                          {ev.percorsi?.length > 0 && (
                            <div className="mt-2.5 flex flex-col gap-1.5">
                              {ev.percorsi.map((p, i) => (
                                <div key={i} className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono text-[11px] tabular-nums text-[#141512]">
                                    {p.nome !== 'Unico' && p.nome ? `${p.nome} · ` : ''}
                                    {p.km} KM{p.dislivello ? ` · +${p.dislivello} M` : ''}
                                  </span>
                                  {p.tipologia && (
                                    <span className="font-mono text-[9.5px] uppercase tracking-[0.06em] bg-[#1F3A2E]/10 text-[#1F3A2E] border border-[#1F3A2E]/25 rounded-[2px] px-1.5 py-0.5 whitespace-nowrap">
                                      {p.tipologia}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {ev.immagine_url && (
                          <button onClick={() => setImgIngrandita(ev.immagine_url!)} className="shrink-0 cursor-pointer">
                            <img
                              src={ev.immagine_url}
                              alt={ev.nome}
                              className="w-16 h-16 object-cover rounded-[2px] border border-[#D8D4C9] hover:opacity-80 transition-opacity"
                              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                            />
                          </button>
                        )}
                      </div>

                      {ev.url && (
                        <a
                          href={ev.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#1F3A2E] hover:text-[#141512] mt-2.5 inline-block"
                        >
                          Sito ufficiale ↗
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </PageShell>
  )
}
