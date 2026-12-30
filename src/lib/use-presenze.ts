'use client'

import { useCallback, useEffect, useState } from 'react'
import type { PartecipanteEvento } from '@/components/CiSaroButton'

function normalizeId(raw: string | number): string {
  return String(raw).trim().replace(/^ev-/i, '')
}

function readLocalAtletaId(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem('atleta_selezionato')
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed.id === 'string' && parsed.id.trim()) {
      return parsed.id.trim()
    }
    return null
  } catch {
    return null
  }
}

export function usePresenze(enabled = true) {
  const [mappa, setMappa] = useState<Record<string, PartecipanteEvento[]>>({})
  const [currentAtletaId, setCurrentAtletaId] = useState<string | null>(null)
  const [caricato, setCaricato] = useState(false)

  useEffect(() => {
    if (!enabled || caricato) return
    let active = true

    const localId = readLocalAtletaId()
    if (localId) setCurrentAtletaId(localId)

    fetch('/api/presenze')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return
        if (data.presenze && typeof data.presenze === 'object') {
          setMappa(data.presenze)
        }
        if (data.currentAtletaId) {
          setCurrentAtletaId(data.currentAtletaId)
        } else if (localId) {
          setCurrentAtletaId(localId)
        }
        setCaricato(true)
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [enabled, caricato])

  const getPartecipanti = useCallback(
    (eventoId: string | number): PartecipanteEvento[] => {
      return mappa[normalizeId(eventoId)] ?? []
    },
    [mappa]
  )

  const aggiornaEvento = useCallback(
    (eventoId: string | number, partecipanti: PartecipanteEvento[]) => {
      const key = normalizeId(eventoId)
      setMappa((prev) => ({ ...prev, [key]: partecipanti }))
    },
    []
  )

  return {
    currentAtletaId,
    getPartecipanti,
    aggiornaEvento,
  }
}
