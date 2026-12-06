'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'

type PercorsoAuto = {
  distanzaKm: number
  durataMinuti: number
}

type MappaResponse = {
  citta: string
  dettaglio: string | null
  luogoOriginale: string
  lat: number
  lng: number
  bbox: [number, number, number, number]
  percorsoAuto: PercorsoAuto | null
  errorePercorso?: boolean
  error?: string
}

type GeoState =
  | { status: 'idle' }
  | { status: 'locating' }
  | { status: 'ready'; lat: number; lng: number }
  | { status: 'denied' }
  | { status: 'unavailable'; message: string }

function formatDurata(minuti: number): string {
  if (minuti < 60) return `${minuti} min`
  const ore = Math.floor(minuti / 60)
  const rest = minuti % 60
  return rest > 0 ? `${ore} h ${rest} min` : `${ore} h`
}

function formatKm(km: number): string {
  return km.toLocaleString('it-IT', { maximumFractionDigits: 1 })
}

function MapIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M3 6.5L9 4L15 6.5L21 4V17.5L15 20L9 17.5L3 20V6.5Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9 4V17.5M15 6.5V20"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function EventoMappaButton({
  eventoNome,
  luogo,
  variant = 'icon',
  className = '',
}: {
  eventoNome: string
  luogo?: string | null
  variant?: 'icon' | 'pill'
  className?: string
}) {
  const [aperto, setAperto] = useState(false)
  const [datiMappa, setDatiMappa] = useState<MappaResponse | null>(null)
  const [loadingMappa, setLoadingMappa] = useState(false)
  const [erroreMappa, setErroreMappa] = useState<string | null>(null)
  const [loadingPercorso, setLoadingPercorso] = useState(false)
  const [geo, setGeo] = useState<GeoState>({ status: 'idle' })

  const luogoPulito = luogo?.trim() ?? ''
  const requestIdRef = useRef(0)

  const caricaMappa = useCallback(
    async (coords?: { lat: number; lng: number }) => {
      if (!luogoPulito) return
      const reqId = ++requestIdRef.current
      if (coords) {
        setLoadingPercorso(true)
      } else {
        setLoadingMappa(true)
        setErroreMappa(null)
      }

      try {
        const params = new URLSearchParams({ luogo: luogoPulito })
        if (coords) {
          params.set('fromLat', String(coords.lat))
          params.set('fromLng', String(coords.lng))
        }
        const res = await fetch(`/api/mappa-evento?${params.toString()}`)
        const data: MappaResponse = await res.json()
        if (reqId !== requestIdRef.current) return

        if (!res.ok) {
          setErroreMappa(data.error || 'Impossibile localizzare la città sulla mappa')
          return
        }
        setDatiMappa(data)
        setErroreMappa(null)
      } catch {
        if (reqId !== requestIdRef.current) return
        if (!coords) {
          setErroreMappa('Errore di connessione durante il caricamento della mappa')
        } else {
          setDatiMappa((prev) => (prev ? { ...prev, errorePercorso: true } : prev))
        }
      } finally {
        if (reqId === requestIdRef.current) {
          setLoadingMappa(false)
          setLoadingPercorso(false)
        }
      }
    },
    [luogoPulito],
  )

  const richiediPosizione = useCallback(
    (altaPrecisione = false) => {
      if (!luogoPulito) return
      if (typeof window === 'undefined' || !('geolocation' in navigator)) {
        setGeo({
          status: 'unavailable',
          message: 'Geolocalizzazione non supportata da questo browser.',
        })
        return
      }

      setGeo({ status: 'locating' })
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude
          const lng = pos.coords.longitude
          setGeo({ status: 'ready', lat, lng })
          caricaMappa({ lat, lng })
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            setGeo({ status: 'denied' })
          } else if (err.code === err.TIMEOUT) {
            setGeo({
              status: 'unavailable',
              message: 'Tempo scaduto nel rilevamento GPS. Riprova all’aperto o controlla la posizione.',
            })
          } else {
            setGeo({
              status: 'unavailable',
              message: 'Posizione attuale non disponibile in questo momento.',
            })
          }
        },
        {
          enableHighAccuracy: altaPrecisione,
          timeout: 10000,
          maximumAge: altaPrecisione ? 0 : 60000,
        },
      )
    },
    [luogoPulito, caricaMappa],
  )

  function handleOpen(e: React.MouseEvent<HTMLButtonElement>) {
    e.stopPropagation()
    setAperto(true)
    if (luogoPulito) {
      if (!datiMappa) {
        caricaMappa()
      }
      richiediPosizione(false)
    }
  }

  function handleClose() {
    setAperto(false)
  }

  useEffect(() => {
    if (!aperto) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setAperto(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [aperto])

  const osmEmbedUrl = datiMappa
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${datiMappa.bbox[2]},${datiMappa.bbox[0]},${datiMappa.bbox[3]},${datiMappa.bbox[1]}&layer=mapnik&marker=${datiMappa.lat},${datiMappa.lng}`
    : null

  const googleMapsDirUrl = datiMappa
    ? `https://www.google.com/maps/dir/?api=1&destination=${datiMappa.lat},${datiMappa.lng}&travelmode=driving`
    : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(luogoPulito || eventoNome)}&travelmode=driving`

  const ariaLabel = luogoPulito
    ? `Apri mappa città (${luogoPulito}) e distanza in auto per ${eventoNome}`
    : `Informazioni mappa per ${eventoNome}`

  return (
    <>
      {variant === 'pill' ? (
        <button
          type="button"
          onClick={handleOpen}
          aria-label={ariaLabel}
          title={luogoPulito ? `Mappa: ${luogoPulito}` : 'Mappa città evento'}
          className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-pill border border-border-strong bg-surface hover:bg-surface-2 text-[12px] font-medium tg-transition cursor-pointer shrink-0 ${
            luogoPulito ? 'text-primary' : 'text-text-muted'
          } ${className}`}
        >
          <MapIcon className={luogoPulito ? 'text-accent shrink-0' : 'text-text-muted shrink-0'} />
          <span>Mappa</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleOpen}
          aria-label={ariaLabel}
          title={luogoPulito ? `Mappa città: ${luogoPulito}` : 'Città non indicata'}
          className={`min-h-[44px] min-w-[52px] px-2 py-1.5 rounded-date border flex flex-col items-center justify-center gap-0.5 tg-transition cursor-pointer shrink-0 ${
            luogoPulito
              ? 'border-border bg-bg hover:bg-surface-2 text-accent hover:text-primary'
              : 'border-border/60 bg-bg/60 hover:bg-surface-2 text-text-muted/65'
          } ${className}`}
        >
          <MapIcon className="w-4 h-4 shrink-0" />
          <span className="text-[10px] font-semibold leading-none tracking-[0.01em]">
            Mappa
          </span>
        </button>
      )}

      {aperto && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="evento-mappa-title"
          className="fixed inset-0 bg-backdrop z-50 flex items-end sm:items-center justify-center p-0 sm:p-5"
          onClick={handleClose}
        >
          <div
            className="w-full sm:max-w-[500px] max-h-[92dvh] overflow-y-auto bg-surface rounded-t-card sm:rounded-card border border-border shadow-subtle p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header modale */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent">
                  Mappa · Città dell&apos;evento
                </p>
                <h2
                  id="evento-mappa-title"
                  className="font-display text-[20px] font-semibold text-primary leading-tight mt-0.5 break-words"
                >
                  {eventoNome}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Chiudi mappa"
                className="min-h-[44px] min-w-[44px] px-3 rounded-pill border border-border-strong bg-bg hover:bg-surface-2 text-primary text-[13px] font-medium tg-transition cursor-pointer shrink-0"
              >
                Chiudi
              </button>
            </div>

            {!luogoPulito ? (
              <div className="space-y-3">
                <div className="rounded-date bg-bg border border-border p-4 text-[14px] text-text-muted leading-relaxed">
                  La città di questo evento non è ancora indicata nel calendario, quindi non è possibile mostrare la mappa né calcolare la distanza stradale in auto.
                </div>
                <a
                  href={googleMapsDirUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tg-btn-secondary w-full gap-2"
                >
                  <MapIcon className="text-accent" />
                  <span>Cerca su Google Maps</span>
                </a>
              </div>
            ) : (
              <>
                {/* Città + nota esplicita: non punto di partenza percorsi */}
                <div className="rounded-date bg-surface-2 px-3.5 py-3 space-y-1.5">
                  <div className="flex items-center gap-2 text-[14px] font-semibold text-primary">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="text-accent shrink-0">
                      <path
                        d="M12 21C12 21 19 14.8 19 9.5C19 5.63 15.87 2.5 12 2.5C8.13 2.5 5 5.63 5 9.5C5 14.8 12 21 12 21Z"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle cx="12" cy="9.5" r="2.5" stroke="currentColor" strokeWidth="1.9" />
                    </svg>
                    <span className="truncate">
                      {datiMappa ? datiMappa.citta : luogoPulito}
                    </span>
                    {datiMappa?.dettaglio && (
                      <span className="text-[12px] font-normal text-text-muted truncate">
                        · {datiMappa.dettaglio}
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-text-muted leading-snug">
                    <strong className="text-text font-medium">Nota:</strong> la mappa mostra il centro della{' '}
                    <strong className="text-text font-medium">città dell&apos;evento</strong>, non il punto esatto di partenza dei singoli percorsi.
                  </p>
                </div>

                {/* Mappa embedded OpenStreetMap */}
                {loadingMappa && !datiMappa ? (
                  <div className="tg-skeleton h-[220px] w-full flex items-center justify-center text-[13px] text-text-muted">
                    Caricamento mappa della città...
                  </div>
                ) : erroreMappa && !datiMappa ? (
                  <div className="rounded-date bg-bg border border-accent/50 p-4 text-[13px] text-accent">
                    {erroreMappa}
                  </div>
                ) : osmEmbedUrl ? (
                  <div className="rounded-date overflow-hidden border border-border bg-bg">
                    <iframe
                      title={`Mappa di ${datiMappa?.citta ?? luogoPulito}`}
                      src={osmEmbedUrl}
                      className="w-full h-[220px] block border-0"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                ) : null}

                {/* Distanza stradale in auto dalla posizione attuale del cellulare */}
                <div className="rounded-event bg-bg border border-border p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-text-muted">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="text-primary shrink-0">
                        <path
                          d="M5 11L6.6 6.5C7 5.6 7.8 5 8.8 5H15.2C16.2 5 17 5.6 17.4 6.5L19 11M4 11H20C20.55 11 21 11.45 21 12V16C21 16.55 20.55 17 20 17H4C3.45 17 3 16.55 3 16V12C3 11.45 3.45 11 4 11Z"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <circle cx="7" cy="17" r="1.5" stroke="currentColor" strokeWidth="1.75" />
                        <circle cx="17" cy="17" r="1.5" stroke="currentColor" strokeWidth="1.75" />
                      </svg>
                      <span>Distanza stradale in auto</span>
                    </div>

                    {(geo.status === 'ready' || geo.status === 'denied' || geo.status === 'unavailable') && (
                      <button
                        type="button"
                        onClick={() => richiediPosizione(true)}
                        className="text-[12px] font-medium text-accent hover:text-primary tg-transition cursor-pointer py-1 px-2 rounded-input"
                      >
                        Aggiorna
                      </button>
                    )}
                  </div>

                  {geo.status === 'locating' || loadingPercorso ? (
                    <p className="text-[13px] text-text-muted">
                      {geo.status === 'locating'
                        ? 'Rilevamento della tua posizione attuale...'
                        : 'Calcolo percorso stradale in auto...'}
                    </p>
                  ) : datiMappa?.percorsoAuto ? (
                    <div className="space-y-1">
                      <div className="flex items-baseline flex-wrap gap-x-3 gap-y-1">
                        <span className="font-display text-[30px] font-extrabold leading-none text-primary tg-tabular">
                          {formatKm(datiMappa.percorsoAuto.distanzaKm)} km
                        </span>
                        <span className="text-[14px] font-medium text-accent tg-tabular">
                          ~ {formatDurata(datiMappa.percorsoAuto.durataMinuti)} in auto
                        </span>
                      </div>
                      <p className="text-[12px] text-text-muted">
                        Dalla tua posizione attuale al centro di {datiMappa.citta} (percorso stradale)
                      </p>
                    </div>
                  ) : geo.status === 'denied' ? (
                    <div className="space-y-2">
                      <p className="text-[13px] text-text-muted leading-snug">
                        Accesso alla posizione negato. Attiva la geolocalizzazione per questo sito nelle impostazioni del cellulare per vedere i km in auto da dove ti trovi ora.
                      </p>
                      <button
                        type="button"
                        onClick={() => richiediPosizione(true)}
                        className="tg-btn-secondary w-full text-[13px]"
                      >
                        Riprova rilevamento posizione
                      </button>
                    </div>
                  ) : geo.status === 'unavailable' ? (
                    <div className="space-y-2">
                      <p className="text-[13px] text-text-muted leading-snug">{geo.message}</p>
                      <button
                        type="button"
                        onClick={() => richiediPosizione(true)}
                        className="tg-btn-secondary w-full text-[13px]"
                      >
                        Riprova rilevamento posizione
                      </button>
                    </div>
                  ) : datiMappa?.errorePercorso ? (
                    <p className="text-[13px] text-text-muted leading-snug">
                      Calcolo stradale temporaneamente non disponibile. Usa il pulsante qui sotto per aprire il percorso in auto su Google Maps.
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => richiediPosizione(false)}
                      className="tg-btn-secondary w-full text-[13px]"
                    >
                      Calcola km in auto dalla mia posizione
                    </button>
                  )}
                </div>

                {/* Azione navigatore */}
                <a
                  href={googleMapsDirUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tg-btn-primary w-full gap-2"
                >
                  <MapIcon />
                  <span>Apri percorso in auto (Google Maps)</span>
                </a>
              </>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
