'use client'

import { useState } from 'react'
import Link from 'next/link'

export type PartecipanteEvento = {
  atleta_id: string
  nome: string
  updated_at?: string
}

type Props = {
  eventoId: string
  eventoNome: string
  partecipanti: PartecipanteEvento[]
  currentAtletaId: string | null
  onUpdated: (eventoId: string, partecipanti: PartecipanteEvento[]) => void
}

export default function CiSaroButton({
  eventoId,
  eventoNome,
  partecipanti,
  currentAtletaId,
  onUpdated,
}: Props) {
  const [saving, setSaving] = useState(false)
  const [mostraLista, setMostraLista] = useState(false)
  const [messaggio, setMessaggio] = useState<string | null>(null)

  const presente = Boolean(
    currentAtletaId && partecipanti.some((p) => p.atleta_id === currentAtletaId)
  )

  async function handleToggle() {
    setMessaggio(null)
    if (!currentAtletaId) {
      setMessaggio('no_atleta')
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/presenze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          evento_id: eventoId,
          atleta_id: currentAtletaId,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMessaggio(data.error ?? 'Impossibile salvare la presenza.')
        return
      }
      onUpdated(data.evento_id ?? eventoId.replace(/^ev-/i, ''), data.partecipanti ?? [])
    } catch {
      setMessaggio('Errore di rete nel salvataggio.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleToggle}
          disabled={saving}
          aria-pressed={presente}
          aria-label={presente ? `Rimuovi presenza da ${eventoNome}` : `Conferma presenza a ${eventoNome}`}
          className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-input text-[13px] font-semibold tg-transition cursor-pointer disabled:opacity-50 ${
            presente
              ? 'bg-primary text-on-primary hover:bg-primary-hover'
              : 'bg-surface text-primary border border-border-strong hover:bg-surface-2'
          }`}
        >
          {presente ? (
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3.5 8.5L6.5 11.5L12.5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M8 3.5V12.5M3.5 8H12.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
          )}
          <span>{saving ? '...' : presente ? 'Ci sarò' : 'Ci sarò'}</span>
        </button>

        {partecipanti.length > 0 && (
          <button
            type="button"
            onClick={() => setMostraLista((v) => !v)}
            aria-expanded={mostraLista}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-pill bg-surface-2 text-text hover:bg-border/60 text-[12px] font-medium tg-transition cursor-pointer"
          >
            <span className="tg-tabular font-semibold text-primary">{partecipanti.length}</span>
            <span>
              {partecipanti.length === 1
                ? 'Brontolo intende partecipare'
                : 'Brontoli intendono partecipare'}
            </span>
            <svg
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className={`text-text-muted ${mostraLista ? 'rotate-180' : ''}`}
            >
              <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>

      {messaggio === 'no_atleta' && (
        <p className="text-[12px] text-accent leading-snug">
          Per segnare la tua presenza{' '}
          <Link href="/login" className="underline font-semibold text-primary hover:text-accent">
            accedi con Google o seleziona il tuo nome →
          </Link>
        </p>
      )}
      {messaggio && messaggio !== 'no_atleta' && (
        <p className="text-[12px] text-accent leading-snug">{messaggio}</p>
      )}

      {mostraLista && partecipanti.length > 0 && (
        <div className="px-3.5 py-2.5 rounded-date bg-bg border border-border">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted mb-1.5">
            Compagni al via
          </div>
          <div className="flex flex-wrap gap-1.5">
            {partecipanti.map((p) => (
              <Link
                key={p.atleta_id}
                href={`/atleta/${p.atleta_id}`}
                className="inline-flex items-center px-2.5 py-1 rounded-pill bg-surface border border-border text-[12px] text-text hover:border-primary hover:text-primary tg-transition"
              >
                {p.nome}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
