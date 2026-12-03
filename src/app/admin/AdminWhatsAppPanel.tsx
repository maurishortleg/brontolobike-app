'use client'

import { useEffect, useState } from 'react'
import type { ResocontoWhatsApp } from '@/lib/resoconto-whatsapp'

export default function AdminWhatsAppPanel() {
  const [resoconti, setResoconti] = useState<ResocontoWhatsApp[]>([])
  const [prossimoMartedi, setProssimoMartedi] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [generando, setGenerando] = useState(false)
  const [spunto, setSpunto] = useState('')
  const [errore, setErrore] = useState('')
  const [selezionatoId, setSelezionatoId] = useState<string | null>(null)
  const [testoEdit, setTestoEdit] = useState('')
  const [copiato, setCopiato] = useState(false)

  async function carica() {
    setLoading(true)
    setErrore('')
    try {
      const r = await fetch('/api/admin/resoconto-whatsapp')
      const d = await r.json()
      if (!r.ok) throw new Error(d.error ?? 'Errore caricamento')
      const lista: ResocontoWhatsApp[] = d.resoconti ?? []
      setResoconti(lista)
      setProssimoMartedi(d.prossimo_martedi ?? '')
      if (lista.length > 0) {
        setSelezionatoId((prev) => {
          const exists = lista.find((x) => x.id === prev)
          const target = exists ?? lista[0]
          setTestoEdit(target.testo)
          return target.id
        })
      } else {
        setSelezionatoId(null)
        setTestoEdit('')
      }
    } catch (e: any) {
      setErrore(e?.message ?? 'Errore di rete')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    carica()
  }, [])

  async function generaOra() {
    setGenerando(true)
    setErrore('')
    try {
      const r = await fetch('/api/admin/resoconto-whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ spunto: spunto.trim() || undefined }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error ?? 'Errore generazione')
      const nuovo: ResocontoWhatsApp = d.resoconto
      setResoconti((prev) => [nuovo, ...prev])
      setSelezionatoId(nuovo.id)
      setTestoEdit(nuovo.testo)
      setSpunto('')
    } catch (e: any) {
      setErrore(e?.message ?? 'Errore nella generazione con Gemini')
    } finally {
      setGenerando(false)
    }
  }

  async function elimina(id: string) {
    if (!confirm('Eliminare questo resoconto salvato?')) return
    const r = await fetch('/api/admin/resoconto-whatsapp', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    if (r.ok) {
      const rimasti = resoconti.filter((x) => x.id !== id)
      setResoconti(rimasti)
      if (selezionatoId === id) {
        if (rimasti.length > 0) {
          setSelezionatoId(rimasti[0].id)
          setTestoEdit(rimasti[0].testo)
        } else {
          setSelezionatoId(null)
          setTestoEdit('')
        }
      }
    }
  }

  async function copiaTesto() {
    if (!testoEdit.trim()) return
    try {
      await navigator.clipboard.writeText(testoEdit)
      setCopiato(true)
      setTimeout(() => setCopiato(false), 2500)
    } catch {
      alert('Impossibile copiare automaticamente: seleziona il testo manualmente.')
    }
  }

  const selezionato = resoconti.find((r) => r.id === selezionatoId) ?? null
  const prossimoFormattato = prossimoMartedi
    ? new Date(prossimoMartedi + 'T12:00:00').toLocaleDateString('it-IT', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : ''

  const whatsappUrl = testoEdit.trim()
    ? `https://wa.me/?text=${encodeURIComponent(testoEdit)}`
    : '#'

  return (
    <div className="space-y-[18px]">
      <div className="pb-3 border-b border-surface-2">
        <h2 className="font-display text-[22px] font-semibold text-primary">
          Resoconto WhatsApp
        </h2>
        <p className="text-[13px] text-text-muted mt-0.5">
          Riassunto bisettimanale delle classifiche Amatori e Cicloturisti pronto per il gruppo Brontolobike
        </p>
      </div>

      {/* Banner pianificazione automatica */}
      <div className="bg-primary text-on-primary rounded-event px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[14px] font-semibold">
            Cron attivo · ogni martedì a settimane alterne (09:00)
          </div>
          {prossimoFormattato && (
            <div className="text-[12px] text-on-primary-muted mt-0.5 capitalize">
              Prossima generazione automatica: {prossimoFormattato}
            </div>
          )}
        </div>
        <span className="inline-flex items-center px-3 py-1 rounded-pill bg-accent text-on-accent text-[12px] font-semibold">
          Gemini 2.5 Flash
        </span>
      </div>

      {/* Generazione manuale */}
      <div className="bg-surface border border-border rounded-event p-4 space-y-3">
        <label htmlFor="spunto-whatsapp-input" className="tg-label">
          Spunto extra per Gemini (opzionale)
        </label>
        <div className="flex flex-col sm:flex-row gap-[10px]">
          <input
            id="spunto-whatsapp-input"
            type="text"
            value={spunto}
            onChange={(e) => setSpunto(e.target.value)}
            placeholder="Es. Fai i complimenti al gruppo per il weekend di pioggia..."
            className="tg-input flex-1"
          />
          <button
            type="button"
            onClick={generaOra}
            disabled={generando}
            className="tg-btn-primary whitespace-nowrap"
          >
            {generando ? 'Generazione in corso...' : 'Genera ora'}
          </button>
        </div>
        {errore && (
          <div role="alert" className="px-4 py-3 rounded-input border border-accent bg-bg text-[14px] font-medium text-accent">
            {errore}
          </div>
        )}
      </div>

      {/* Anteprima e Invio WhatsApp */}
      {loading ? (
        <div className="space-y-3" aria-label="Caricamento resoconti">
          <div className="tg-skeleton h-40 w-full" />
        </div>
      ) : !selezionato ? (
        <div className="bg-surface border border-border rounded-event p-8 text-center space-y-1">
          <p className="text-[14px] font-medium text-text">Nessun resoconto generato ancora.</p>
          <p className="text-[13px] text-text-muted">
            Premi &quot;Genera ora&quot; per creare la prima bozza o attendi il prossimo martedì automatico.
          </p>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-event p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-surface-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[14px] font-semibold text-text tg-tabular">
                {new Date(selezionato.created_at).toLocaleString('it-IT', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
              <span className="tg-pill text-[11px] bg-bg">
                {selezionato.origine === 'cron' ? 'Automatico' : 'Manuale'}
              </span>
              <span className="text-[12px] text-text-muted">
                Sett. ISO {selezionato.settimana_iso} · Stagione {selezionato.stagione}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[12px] text-text-muted tg-tabular">
              <span>AM: {selezionato.stats.amatori_con_punti}</span>
              <span>·</span>
              <span>CT: {selezionato.stats.cicloturisti_con_punti}</span>
              <span>·</span>
              <span>14gg: {selezionato.stats.registrazioni_14gg}</span>
            </div>
          </div>

          <div>
            <label htmlFor="testo-whatsapp-edit" className="tg-label">
              Testo pronto per WhatsApp (modificabile)
            </label>
            <textarea
              id="testo-whatsapp-edit"
              value={testoEdit}
              onChange={(e) => setTestoEdit(e.target.value)}
              rows={12}
              className="tg-input tg-input-textarea resize-y"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-[10px]">
            <button
              type="button"
              onClick={copiaTesto}
              className="tg-btn-primary flex-1"
            >
              {copiato ? 'Testo copiato negli appunti' : 'Copia per WhatsApp'}
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tg-btn-secondary flex-1"
            >
              Apri in WhatsApp →
            </a>
          </div>
        </div>
      )}

      {/* Storico resoconti */}
      {resoconti.length > 1 && (
        <div className="bg-surface border border-border rounded-event p-4 space-y-2.5">
          <h3 className="font-display text-[18px] font-semibold text-primary">
            Storico resoconti ({resoconti.length})
          </h3>
          <div className="divide-y divide-surface-2">
            {resoconti.map((r) => (
              <div
                key={r.id}
                className={`py-2.5 px-2 rounded-date flex items-center justify-between gap-3 ${
                  r.id === selezionatoId ? 'bg-surface-2' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelezionatoId(r.id)
                    setTestoEdit(r.testo)
                  }}
                  className="flex-1 min-w-0 min-h-[44px] text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-semibold text-text tg-tabular">
                      {new Date(r.created_at).toLocaleDateString('it-IT', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                    <span className="tg-pill text-[11px] bg-bg">
                      {r.origine === 'cron' ? 'Auto' : 'Manuale'}
                    </span>
                  </div>
                  <p className="text-[12px] text-text-muted truncate mt-0.5">
                    {r.testo.replace(/\n+/g, ' ').slice(0, 100)}...
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => elimina(r.id)}
                  className="min-h-[44px] px-2 text-[13px] font-medium text-accent hover:underline shrink-0 cursor-pointer"
                >
                  Elimina
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
