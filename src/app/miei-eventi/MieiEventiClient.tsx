'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import PageShell from '@/components/PageShell'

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
    <PageShell title="I miei eventi" eyebrow="REGISTRO PERSONALE">
      <div>

        {!loading && eventi.length > 0 && (
          <div className="bg-[#141512] text-[#FAF9F6] rounded-xl px-4 py-3.5 mb-5 flex justify-between items-baseline">
            <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#C8CFC4]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4FF00]" />
              {eventi.length} {eventi.length === 1 ? 'evento registrato' : 'eventi registrati'}
            </span>
            <span className="font-mono text-lg font-semibold tabular-nums">
              {puntiTotali.toLocaleString('it-IT')} <span className="text-[10px] text-[#D4FF00]">PT</span>
            </span>
          </div>
        )}

        {loading ? (
          <div className="text-center font-mono text-xs uppercase tracking-[0.12em] text-[#8C8E85] py-10">
            Caricamento...
          </div>
        ) : eventi.length === 0 ? (
          <div className="bg-[#FAF9F6] rounded-xl border border-[#DDD9CE] p-8 text-center">
            <p className="text-sm text-[#5C5E56] mb-3">Nessun evento registrato.</p>
            <Link
              href="/registra"
              className="bb-btn-primary inline-block px-4 py-2.5 text-[11px]"
            >
              Registra il primo →
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-[#EAE6DD] border-t border-b border-[#EAE6DD]">
            {eventi.map((e) => (
              <div key={e.id} className="py-3.5 px-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#4E5D3E] mb-1">
                      {e.data ? new Date(e.data + 'T12:00:00').toLocaleDateString('it-IT', {
                        weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
                      }) : '—'}
                      {e.luogo ? ` · ${e.luogo}` : ''}
                    </div>
                    <div className="font-semibold text-[#141512] text-[14px] truncate">{e.nome}</div>
                    <div className="font-mono text-xs tabular-nums text-[#5C5E56] mt-1">
                      {e.percorso} · {e.km} KM · +{e.dislivello_m} M
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5">
                      {e.tipologia && (
                        <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#4E5D3E] bg-[#EEF1EA] px-2 py-0.5 rounded-full">
                          {e.tipologia}
                        </span>
                      )}
                      {!e.completato && (
                        <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#8C6239] bg-[#F5EFE6] border border-[#DECBB3] rounded-full px-2 py-0.5">
                          Parziale · {e.km_effettivi} KM
                        </span>
                      )}
                      {e.url && (
                        <a
                          href={e.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#6D3B8E] hover:text-[#141512]"
                        >
                          Link ↗
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono font-semibold text-[#6D3B8E] text-base tabular-nums">
                      {e.punti}
                    </div>
                    <div className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#8C8E85]">pt</div>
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
