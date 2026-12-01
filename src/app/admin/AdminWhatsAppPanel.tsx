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
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#4E5D3E]">
        <div>
          <h2 className="bb-eyebrow text-[#4E5D3E]">Resoconto WhatsApp · Gemini AI</h2>
          <p className="text-xs text-[#5C5E56] mt-0.5">
            Riassunto bisettimanale delle classifiche Amatori &amp; Cicloturisti pronto per il gruppo BrontoloBike
          </p>
        </div>
      </div>

      {/* Banner pianificazione automatica */}
      <div className="bg-[#141512] text-[#FAF9F6] rounded-xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-[#D4FF00] shrink-0" />
          <div>
            <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#D4FF00]">
              Cron attivo · ogni martedì a settimane alterne (09:00)
            </div>
            {prossimoFormattato && (
              <div className="font-mono text-[11px] text-[#C8CFC4] mt-0.5 capitalize">
                Prossima generazione automatica: {prossimoFormattato}
              </div>
            )}
          </div>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] px-2.5 py-1 rounded-full bg-[#4E5D3E] text-[#FAF9F6]">
          Gemini 2.5 Flash
        </span>
      </div>

      {/* Generazione manuale */}
      <div className="bg-white border border-[#DDD9CE] rounded-xl p-4 space-y-3">
        <label className="block bb-eyebrow">Spunto extra per Gemini (opzionale)</label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={spunto}
            onChange={(e) => setSpunto(e.target.value)}
            placeholder="Es. Fai i complimenti al gruppo per il weekend di pioggia..."
            className="bb-input flex-1 px-3.5 py-2.5 text-sm"
          />
          <button
            onClick={generaOra}
            disabled={generando}
            className="bb-btn-primary px-4 py-2.5 text-xs whitespace-nowrap disabled:opacity-50 cursor-pointer"
          >
            {generando ? 'Generazione in corso...' : 'Genera ora con Gemini →'}
          </button>
        </div>
        {errore && (
          <div className="px-3.5 py-2.5 rounded-lg border border-[#6D3B8E]/40 bg-[#F3EDF7] text-xs text-[#542B70]">
            {errore}
          </div>
        )}
      </div>

      {/* Anteprima e Invio WhatsApp */}
      {loading ? (
        <div className="text-center font-mono text-xs uppercase tracking-[0.12em] text-[#8C8E85] py-8">
          Caricamento resoconti...
        </div>
      ) : !selezionato ? (
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-8 text-center">
          <p className="text-sm text-[#5C5E56] mb-1">Nessun resoconto generato ancora.</p>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#8C8E85]">
            Premi &quot;Genera ora con Gemini&quot; per creare la prima bozza o attendi il prossimo martedì automatico.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAE6DD]">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-semibold text-[#141512]">
                {new Date(selezionato.created_at).toLocaleString('it-IT', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
              <span
                className={`font-mono text-[9.5px] uppercase tracking-[0.1em] px-2 py-0.5 rounded-full ${
                  selezionato.origine === 'cron'
                    ? 'bg-[#EEF1EA] text-[#4E5D3E]'
                    : 'bg-[#F3EDF7] text-[#6D3B8E]'
                }`}
              >
                {selezionato.origine === 'cron' ? 'Automatico' : 'Manuale'}
              </span>
              <span className="font-mono text-[10px] text-[#8C8E85]">
                Sett. ISO {selezionato.settimana_iso} · Stagione {selezionato.stagione}
              </span>
            </div>

            <div className="flex items-center gap-2 font-mono text-[10px] text-[#5C5E56]">
              <span>AM: {selezionato.stats.amatori_con_punti}</span>
              <span>·</span>
              <span>CT: {selezionato.stats.cicloturisti_con_punti}</span>
              <span>·</span>
              <span>14gg: {selezionato.stats.registrazioni_14gg}</span>
            </div>
          </div>

          <textarea
            value={testoEdit}
            onChange={(e) => setTestoEdit(e.target.value)}
            rows={13}
            className="bb-input w-full p-3.5 text-sm leading-relaxed font-sans resize-y"
          />

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              onClick={copiaTesto}
              className="bb-btn-primary flex-1 py-3 px-4 text-xs cursor-pointer"
            >
              {copiato ? 'Testo copiato negli appunti ✓' : 'Copia per WhatsApp'}
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-3 px-4 rounded-[10px] border border-[#4E5D3E] bg-[#EEF1EA] text-[#3B472E] hover:bg-[#4E5D3E] hover:text-[#FAF9F6] font-mono text-xs font-semibold uppercase tracking-[0.08em] text-center transition-colors"
            >
              Apri in WhatsApp ↗
            </a>
          </div>
        </div>
      )}

      {/* Storico resoconti */}
      {resoconti.length > 1 && (
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="bb-eyebrow text-[#6D3B8E] mb-3">
            Storico resoconti ({resoconti.length})
          </div>
          <div className="divide-y divide-[#EAE6DD]">
            {resoconti.map((r) => (
              <div
                key={r.id}
                className={`py-2.5 px-2.5 rounded-lg flex items-center justify-between gap-3 transition-colors ${
                  r.id === selezionatoId ? 'bg-[#EEF1EA]/70' : 'hover:bg-[#FAF9F6]'
                }`}
              >
                <button
                  onClick={() => {
                    setSelezionatoId(r.id)
                    setTestoEdit(r.testo)
                  }}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#141512]">
                      {new Date(r.created_at).toLocaleDateString('it-IT', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                    <span className="font-mono text-[9.5px] uppercase px-2 py-0.5 rounded-full bg-[#FAF9F6] border border-[#DDD9CE] text-[#5C5E56]">
                      {r.origine === 'cron' ? 'Auto' : 'Manuale'}
                    </span>
                  </div>
                  <p className="text-xs text-[#5C5E56] truncate mt-0.5">
                    {r.testo.replace(/\n+/g, ' ').slice(0, 100)}...
                  </p>
                </button>
                <button
                  onClick={() => elimina(r.id)}
                  className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#6D3B8E] hover:underline shrink-0 cursor-pointer"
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
