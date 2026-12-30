'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Calendario from '@/app/registra/Calendario'
import PageShell from '@/components/PageShell'
import EventoMappaButton from '@/components/EventoMappaButton'
import CiSaroButton from '@/components/CiSaroButton'
import { scaricaIcsEvento } from '@/lib/ics'
import { usePresenze } from '@/lib/use-presenze'

type Registrazione = {
  evento: string
  luogo?: string | null
  percorso: string
  km: number
  dislivello_m: number
  completato: boolean
  km_effettivi: number
  punti: number
}

type PercorsoCatalogo = {
  nome: string
  km: number | null
  dislivello: number | null
  tipologia?: string | null
}

type EventoCatalogo = {
  id: string
  nome: string
  data: string | null
  data_fine: string | null
  luogo: string | null
  tipologia: string | null
  url: string
  percorsi: PercorsoCatalogo[]
  immagine_url?: string | null
  eventoDelMese?: boolean
}

type EventoLibero = {
  id: string
  nome: string
  tipologia: string | null
  url: string
  percorsi: { nome: string; km: number | null; dislivello: number | null; tipologia?: string | null }[]
  immagine_url?: string | null
  luogo: string | null
}

export default function CalendarioClient() {
  const router = useRouter()
  const [dataSelezionata, setDataSelezionata] = useState<string>('')
  const [registrazioni, setRegistrazioni] = useState<Registrazione[]>([])
  const [eventiCatalogo, setEventiCatalogo] = useState<EventoCatalogo[]>([])
  const [eventiLiberi, setEventiLiberi] = useState<EventoLibero[]>([])
  const [loading, setLoading] = useState(false)
  const [imgIngrandita, setImgIngrandita] = useState<string | null>(null)
  const [liberiAperti, setLiberiAperti] = useState(false)
  const { currentAtletaId, getPartecipanti, aggiornaEvento } = usePresenze(true)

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
      fetch(`/api/eventi-per-data?data=${dataSelezionata}`).then((r) => r.json()),
      fetch(`/api/calendario-club/giorno?data=${dataSelezionata}`).then((r) => r.json()).catch(() => ({ registrazioni: [] })),
    ])
      .then(([catalogo, club]) => {
        setEventiCatalogo(catalogo.risultati ?? [])
        setRegistrazioni(club.registrazioni ?? [])
      })
      .catch(() => { setRegistrazioni([]); setEventiCatalogo([]) })
      .finally(() => setLoading(false))
  }, [dataSelezionata])

  function handleRegistra(ev: EventoCatalogo | EventoLibero, percorso?: PercorsoCatalogo, isLibero = false) {
    const params = new URLSearchParams()
    params.set('nome', ev.nome)
    if (!isLibero && 'data' in ev && ev.data) params.set('data', ev.data)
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

  const dataFormattata = dataSelezionata
    ? new Date(dataSelezionata + 'T12:00:00').toLocaleDateString('it-IT', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      })
    : null

  return (
    <PageShell title="Calendario eventi" eyebrow="Agenda mensile · Eventi in programma">
      {/* Lightbox modale */}
      {imgIngrandita && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Locandina evento"
          className="fixed inset-0 bg-backdrop z-50 flex flex-col items-center justify-center p-5 gap-4"
          onClick={() => setImgIngrandita(null)}
        >
          <button
            type="button"
            onClick={() => setImgIngrandita(null)}
            aria-label="Chiudi locandina"
            className="min-h-[44px] px-4 rounded-pill bg-surface text-primary font-semibold text-[14px] cursor-pointer"
          >
            Chiudi
          </button>
          <img
            src={imgIngrandita}
            alt="Locandina evento"
            className="max-w-full max-h-[80vh] rounded-event border border-border"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      <div className="space-y-[18px]">
        <Calendario
          onDataSelezionata={setDataSelezionata}
          dataSelezionata={dataSelezionata}
          apiPallini="/api/eventi-calendario"
        />

        {/* Banner percorsi liberi */}
        {eventiLiberi.length > 0 && (
          <div className="rounded-event border border-border bg-bg overflow-hidden">
            <button
              type="button"
              onClick={() => setLiberiAperti(!liberiAperti)}
              aria-expanded={liberiAperti}
              className="w-full min-h-[52px] flex items-center justify-between px-4 py-3 text-left cursor-pointer hover:bg-surface-2/50 tg-transition"
            >
              <span className="text-[14px] font-semibold text-primary">
                {eventiLiberi.length} percors{eventiLiberi.length === 1 ? 'o libero' : 'i liberi'} tutto l&apos;anno
              </span>
              <span
                aria-hidden="true"
                className={`text-text-muted ${liberiAperti ? 'rotate-180' : ''}`}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </button>

            {liberiAperti && (
              <div className="px-4 pb-4 pt-3 border-t border-border space-y-[10px] bg-surface">
                <p className="text-[12px] text-text-muted">
                  Brevetti permanenti e percorsi con credenziale — nessuna data fissa, percorribili durante tutta la stagione.
                </p>
                {eventiLiberi.map(ev => (
                  <div key={ev.id} className="p-3.5 rounded-date bg-bg border border-border">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-semibold text-text leading-[1.3]">{ev.nome}</div>
                        {ev.luogo && (
                          <div className="text-[12px] text-text-muted mt-0.5">{ev.luogo}</div>
                        )}
                        {ev.tipologia && (
                          <div className="text-[12px] text-accent font-medium mt-0.5">{ev.tipologia}</div>
                        )}
                      </div>
                      <EventoMappaButton eventoNome={ev.nome} luogo={ev.luogo} />
                    </div>
                    {ev.percorsi?.length > 0 && (
                      <div className="text-[12px] text-text-muted tg-tabular mt-1">
                        {ev.percorsi.map((p, i) => (
                          <span key={i}>{i > 0 ? ' · ' : ''}{p.km ? `${p.km} km` : p.nome}</span>
                        ))}
                      </div>
                    )}
                    {ev.url && (
                      <a
                        href={ev.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center min-h-[44px] text-[13px] font-medium text-accent hover:text-primary tg-transition mt-1"
                      >
                        Sito ufficiale →
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {!dataSelezionata && (
          <p className="text-center text-[14px] text-text-muted py-4">
            Seleziona un giorno per visualizzare gli eventi in programma
          </p>
        )}

        {loading && (
          <div className="space-y-[10px]" aria-label="Caricamento eventi del giorno">
            <div className="tg-skeleton h-6 w-48" />
            <div className="tg-skeleton h-28 w-full" />
          </div>
        )}

        {dataSelezionata && !loading && (
          <div className="space-y-[18px]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-surface-2">
              <h2 className="font-display text-[22px] font-semibold text-primary capitalize leading-tight">
                {dataFormattata}
              </h2>
              <span className="tg-pill tg-tabular">
                {eventiCatalogo.length} {eventiCatalogo.length === 1 ? 'evento' : 'eventi'}
              </span>
            </div>

            {eventiCatalogo.length === 0 ? (
              <div className="bg-bg rounded-event border border-border p-6 text-center text-[14px] text-text-muted">
                Nessun evento in programma per questo giorno
              </div>
            ) : (
              <div className="space-y-[10px]">
                {eventiCatalogo.map((ev) => (
                  <article key={ev.id} className="bg-bg rounded-event border border-border p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[15px] font-semibold text-text leading-[1.3]">{ev.nome}</h3>
                          {ev.eventoDelMese && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-pill border border-accent text-accent text-[10px] font-semibold uppercase tracking-[0.06em] shrink-0">
                              Evento del mese
                            </span>
                          )}
                        </div>
                        {ev.luogo && (
                          <div className="text-[12px] text-text-muted mt-0.5">{ev.luogo}</div>
                        )}
                      </div>

                      <div className="flex items-start gap-2 shrink-0">
                        <EventoMappaButton eventoNome={ev.nome} luogo={ev.luogo} />
                        {ev.immagine_url && (
                          <button
                            type="button"
                            onClick={() => setImgIngrandita(ev.immagine_url!)}
                            aria-label={`Apri locandina di ${ev.nome}`}
                            className="shrink-0 rounded-date overflow-hidden border border-border cursor-pointer"
                          >
                            <img
                              src={ev.immagine_url}
                              alt={ev.nome}
                              className="w-16 h-16 object-cover"
                              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                            />
                          </button>
                        )}
                      </div>
                    </div>

                    <CiSaroButton
                      eventoId={String(ev.id)}
                      eventoNome={ev.nome}
                      partecipanti={getPartecipanti(ev.id)}
                      currentAtletaId={currentAtletaId}
                      onUpdated={aggiornaEvento}
                    />

                    {ev.percorsi?.length > 0 ? (
                      <div className="space-y-2">
                        {ev.percorsi.map((p, i) => {
                          const dettagli = [
                            p.km != null && Number(p.km) > 0 ? `${p.km} km` : null,
                            p.dislivello != null && Number(p.dislivello) > 0 ? `+${p.dislivello} m` : null,
                          ].filter(Boolean).join(' · ') || 'Dati non disponibili'

                          return (
                            <div
                              key={i}
                              className="flex items-center justify-between gap-3 bg-surface border border-border rounded-date px-3.5 py-2.5"
                            >
                              <div className="min-w-0">
                                <div className="text-[14px] font-semibold text-text truncate">
                                  {p.nome && p.nome !== 'Unico' ? p.nome : 'Percorso unico'}
                                </div>
                                <div className="flex flex-wrap items-center gap-2 mt-1">
                                  <span className="text-[12px] text-text-muted tg-tabular">
                                    {dettagli}
                                  </span>
                                  {p.tipologia && (
                                    <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-pill border border-border-strong text-text bg-bg whitespace-nowrap">
                                      {p.tipologia}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleRegistra(ev, p)}
                                className="shrink-0 min-h-[44px] px-3.5 rounded-input bg-primary hover:bg-primary-hover text-on-primary text-[13px] font-semibold tg-transition cursor-pointer whitespace-nowrap"
                              >
                                + Registra
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRegistra(ev)}
                        className="tg-btn-primary w-full"
                      >
                        + Registra evento
                      </button>
                    )}

                    <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-surface-2">
                      {ev.data && (
                        <button
                          type="button"
                          onClick={() => scaricaIcsEvento(ev)}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-2.5 rounded-input text-[13px] font-medium text-primary hover:bg-surface-2 tg-transition cursor-pointer"
                        >
                          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="text-accent shrink-0">
                            <rect x="2" y="3" width="12" height="11" rx="2" stroke="currentColor" strokeWidth="1.5" />
                            <path d="M5 1.8V4.2M11 1.8V4.2M2 6.5H14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                          </svg>
                          <span>Aggiungi al calendario</span>
                        </button>
                      )}

                      {ev.url && (
                        <a
                          href={ev.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center min-h-[44px] px-2.5 text-[13px] font-medium text-accent hover:text-primary tg-transition ml-auto"
                        >
                          Sito ufficiale →
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Registrazioni personali del giorno (se presenti) */}
            {registrazioni.length > 0 && (
              <div className="pt-4 border-t border-surface-2 space-y-[10px]">
                <h3 className="font-display text-[18px] font-semibold text-primary">
                  Le tue registrazioni in questo giorno
                </h3>
                {registrazioni.map((r, i) => (
                  <div key={i} className="bg-surface-2 rounded-event p-4 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[15px] font-semibold text-text">{r.evento}</div>
                      <div className="text-[12px] text-text-muted tg-tabular mt-1">
                        {r.percorso} · {r.km} km · +{r.dislivello_m} m
                      </div>
                      {!r.completato && (
                        <span className="inline-block mt-2 tg-pill bg-surface text-accent">
                          Parziale · {r.km_effettivi} km
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <EventoMappaButton eventoNome={r.evento} luogo={r.luogo} />
                      <div className="text-right">
                        <span className="font-display text-[22px] font-extrabold text-accent tg-tabular leading-none">
                          {r.punti}
                        </span>
                        <span className="block text-[11px] text-text-muted mt-0.5">pt</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </PageShell>
  )
}
