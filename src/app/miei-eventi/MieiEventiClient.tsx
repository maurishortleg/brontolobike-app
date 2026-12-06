'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import PageShell from '@/components/PageShell'
import EventoMappaButton from '@/components/EventoMappaButton'

type EventoPersonale = {
  id: string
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

export default function MieiEventiClient() {
  const [eventi, setEventi] = useState<EventoPersonale[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/miei-eventi')
      .then((r) => r.json())
      .then((d) => setEventi(d.eventi ?? []))
      .catch(() => setEventi([]))
      .finally(() => setLoading(false))
  }, [])

  const puntiTotali = eventi.reduce((acc, e) => acc + e.punti, 0)

  return (
    <PageShell title="I miei eventi" eyebrow="Registro personale">
      <div className="space-y-[18px]">

        {!loading && eventi.length > 0 && (
          <div className="grid grid-cols-2 gap-[10px]">
            <div className="bg-surface-2 rounded-event px-4 py-[14px]">
              <div className="font-display text-[30px] font-extrabold leading-none text-primary tg-tabular">
                {eventi.length}
              </div>
              <div className="text-[12px] text-text-muted mt-1.5">
                {eventi.length === 1 ? 'evento registrato' : 'eventi registrati'}
              </div>
            </div>
            <div className="bg-surface-2 rounded-event px-4 py-[14px]">
              <div className="font-display text-[30px] font-extrabold leading-none text-primary tg-tabular">
                {puntiTotali.toLocaleString('it-IT')}
              </div>
              <div className="text-[12px] text-text-muted mt-1.5">
                punti totali
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="space-y-[10px]" aria-label="Caricamento eventi personali">
            {[0, 1, 2].map((i) => (
              <div key={i} className="tg-skeleton h-20 w-full" />
            ))}
          </div>
        ) : eventi.length === 0 ? (
          <div className="bg-bg rounded-event border border-border p-8 text-center space-y-4">
            <p className="text-[14px] text-text-muted">Nessun evento registrato.</p>
            <Link href="/registra" className="tg-btn-primary">
              Registra il primo →
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-surface-2">
            {eventi.map((e) => (
              <article key={e.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="text-[12px] font-medium text-accent mb-0.5">
                      {e.data ? new Date(e.data + 'T12:00:00').toLocaleDateString('it-IT', {
                        weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
                      }) : '—'}
                      {e.luogo ? ` · ${e.luogo}` : ''}
                    </div>
                    <h2 className="text-[15px] font-semibold text-text leading-[1.3] truncate">
                      {e.nome}
                    </h2>
                    <div className="text-[12px] text-text-muted tg-tabular mt-1">
                      {e.percorso} · {e.km} km · +{e.dislivello_m} m
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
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
                          className="inline-flex items-center min-h-[44px] px-1 text-[12px] font-medium text-accent hover:text-primary tg-transition"
                        >
                          Sito evento →
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 shrink-0">
                    <EventoMappaButton eventoNome={e.nome} luogo={e.luogo} />
                    <div className="text-right">
                      <div className="font-display text-[22px] font-extrabold text-primary tg-tabular leading-none">
                        {e.punti}
                      </div>
                      <div className="text-[11px] text-text-muted mt-0.5">pt</div>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </PageShell>
  )
}
