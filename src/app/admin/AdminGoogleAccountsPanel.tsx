'use client'

import { useCallback, useEffect, useState } from 'react'

type GoogleAccount = {
  userId: string
  email: string
  googleNome: string
  provider: string
  atletaId: string | null
  atletaNome: string | null
  atletaAttivo: boolean | null
  atletaCategoria: string | null
  stato: 'ok' | 'scollegato' | 'inattivo' | 'mismatch'
  duplicato: boolean
  lastSignInAt: string | null
  createdAt: string | null
}

type AtletaOption = {
  id: string
  nome_cognome: string
  categoria_corrente: string
  attivo: boolean
}

export default function AdminGoogleAccountsPanel() {
  const [accounts, setAccounts] = useState<GoogleAccount[]>([])
  const [atleti, setAtleti] = useState<AtletaOption[]>([])
  const [loading, setLoading] = useState(true)
  const [errore, setErrore] = useState<string | null>(null)
  const [cerca, setCerca] = useState('')
  const [soloAnomalie, setSoloAnomalie] = useState(false)
  const [bozze, setBozze] = useState<Record<string, string>>({})
  const [savingId, setSavingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<Record<string, string>>({})

  const carica = useCallback(async () => {
    setLoading(true)
    setErrore(null)
    try {
      const res = await fetch('/api/admin/account-google')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Errore caricamento')
      const list: GoogleAccount[] = data.accounts ?? []
      setAccounts(list)
      setAtleti(data.atleti ?? [])
      const initBozze: Record<string, string> = {}
      for (const acc of list) {
        initBozze[acc.userId] = acc.atletaId ?? ''
      }
      setBozze(initBozze)
    } catch (err: any) {
      setErrore(err?.message ?? 'Impossibile caricare gli account Google.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    carica()
  }, [carica])

  async function salvaAssociazione(userId: string, atletaId: string | null) {
    setSavingId(userId)
    setFeedback((prev) => ({ ...prev, [userId]: '' }))
    try {
      const res = await fetch('/api/admin/account-google', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, atleta_id: atletaId }),
      })
      const data = await res.json()
      if (!res.ok) {
        setFeedback((prev) => ({ ...prev, [userId]: data.error ?? 'Errore salvataggio' }))
        return
      }
      setFeedback((prev) => ({
        ...prev,
        [userId]: atletaId ? 'Associazione salvata.' : 'Account scollegato.',
      }))
      await carica()
    } catch {
      setFeedback((prev) => ({ ...prev, [userId]: 'Errore di rete.' }))
    } finally {
      setSavingId(null)
    }
  }

  const atletiAttivi = atleti.filter((a) => a.attivo)
  const anomalieCount = accounts.filter((a) => a.stato !== 'ok' || a.duplicato).length
  const collegatiOkCount = accounts.filter((a) => a.stato === 'ok' && !a.duplicato).length

  const q = cerca.trim().toLowerCase()
  const filtrati = accounts.filter((acc) => {
    if (soloAnomalie && acc.stato === 'ok' && !acc.duplicato) return false
    if (q) {
      const hit =
        acc.email.toLowerCase().includes(q) ||
        acc.googleNome.toLowerCase().includes(q) ||
        (acc.atletaNome ?? '').toLowerCase().includes(q)
      if (!hit) return false
    }
    return true
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-surface-2">
        <div>
          <h2 className="font-display text-[22px] font-semibold text-primary">
            Account Google
          </h2>
          <p className="text-[12px] text-text-muted mt-0.5">
            Verifica e correggi l&apos;associazione tra account Google e profilo atleta
          </p>
        </div>

        <button
          type="button"
          onClick={carica}
          disabled={loading}
          className="tg-btn-primary"
        >
          {loading ? 'Aggiornamento...' : 'Aggiorna'}
        </button>
      </div>

      {/* Statistiche rapide */}
      <div className="grid grid-cols-3 gap-[10px]">
        <div className="bg-surface-2 rounded-event px-3.5 py-3">
          <div className="font-display text-[24px] font-extrabold text-primary tg-tabular leading-none">
            {accounts.length}
          </div>
          <div className="text-[12px] text-text-muted mt-1">account totali</div>
        </div>
        <div className="bg-surface-2 rounded-event px-3.5 py-3">
          <div className="font-display text-[24px] font-extrabold text-primary tg-tabular leading-none">
            {collegatiOkCount}
          </div>
          <div className="text-[12px] text-text-muted mt-1">collegati OK</div>
        </div>
        <div className="bg-surface-2 rounded-event px-3.5 py-3">
          <div className="font-display text-[24px] font-extrabold text-accent tg-tabular leading-none">
            {anomalieCount}
          </div>
          <div className="text-[12px] text-text-muted mt-1">da verificare</div>
        </div>
      </div>

      {/* Ricerca e filtro */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="flex-1">
          <label htmlFor="admin-cerca-google" className="sr-only">
            Cerca per email, nome Google o atleta collegato
          </label>
          <input
            id="admin-cerca-google"
            type="search"
            placeholder="Cerca per email, nome Google o atleta..."
            value={cerca}
            onChange={(e) => setCerca(e.target.value)}
            className="tg-input"
          />
        </div>
        <button
          type="button"
          aria-pressed={soloAnomalie}
          onClick={() => setSoloAnomalie((v) => !v)}
          className={`min-h-[48px] px-4 rounded-pill text-[13px] font-semibold border tg-transition cursor-pointer shrink-0 whitespace-nowrap ${
            soloAnomalie
              ? 'bg-accent text-on-accent border-accent'
              : 'bg-surface text-primary border-border-strong hover:bg-surface-2'
          }`}
        >
          Solo anomalie ({anomalieCount})
        </button>
      </div>

      {errore && (
        <div className="p-4 rounded-date bg-surface border border-accent text-[13px] text-accent">
          {errore}
        </div>
      )}

      {loading && accounts.length === 0 ? (
        <div className="space-y-2" aria-label="Caricamento account Google">
          {[0, 1, 2].map((i) => <div key={i} className="tg-skeleton h-20 w-full" />)}
        </div>
      ) : filtrati.length === 0 ? (
        <div className="text-center py-8 text-[14px] text-text-muted bg-surface border border-border rounded-event">
          Nessun account trovato con questi filtri.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtrati.map((acc) => {
            const valoreSelezionato = bozze[acc.userId] ?? ''
            const cambiato = valoreSelezionato !== (acc.atletaId ?? '')
            const isSaving = savingId === acc.userId
            const haWarning = acc.stato !== 'ok' || acc.duplicato

            // Se l'atleta attualmente associato è inattivo, includilo comunque nella select
            const atletaCorrenteInattivo =
              acc.atletaId && acc.atletaAttivo === false
                ? atleti.find((a) => a.id === acc.atletaId)
                : null

            return (
              <div
                key={acc.userId}
                className={`bg-surface rounded-event border p-4 space-y-3 ${
                  haWarning ? 'border-accent' : 'border-border'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[15px] font-semibold text-text leading-snug">
                      {acc.googleNome || acc.email}
                    </div>
                    <div className="text-[12px] text-text-muted break-all">
                      {acc.email}
                      {acc.lastSignInAt && (
                        <>
                          {' '}· ultimo accesso{' '}
                          {new Date(acc.lastSignInAt).toLocaleDateString('it-IT', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {acc.stato === 'ok' && !acc.duplicato && (
                      <span className="tg-pill bg-surface-2 text-primary border-border-strong">
                        Collegato
                      </span>
                    )}
                    {acc.stato === 'scollegato' && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-pill border border-accent text-accent text-[11px] font-semibold">
                        Scollegato
                      </span>
                    )}
                    {acc.stato === 'mismatch' && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-pill bg-accent text-on-accent text-[11px] font-semibold">
                        Verifica nome
                      </span>
                    )}
                    {acc.stato === 'inattivo' && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-pill bg-accent text-on-accent text-[11px] font-semibold">
                        Atleta inattivo
                      </span>
                    )}
                    {acc.duplicato && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-pill border border-accent text-accent text-[11px] font-semibold">
                        Duplicato
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
                  <div className="flex-1">
                    <label htmlFor={`link-atleta-${acc.userId}`} className="tg-label">
                      Profilo atleta associato
                    </label>
                    <select
                      id={`link-atleta-${acc.userId}`}
                      value={valoreSelezionato}
                      onChange={(e) =>
                        setBozze((prev) => ({ ...prev, [acc.userId]: e.target.value }))
                      }
                      className="tg-input"
                    >
                      <option value="">— Nessun atleta (scollegato) —</option>
                      {atletaCorrenteInattivo && (
                        <option value={atletaCorrenteInattivo.id}>
                          {atletaCorrenteInattivo.nome_cognome} (INATTIVO)
                        </option>
                      )}
                      {atletiAttivi.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.nome_cognome} ({a.categoria_corrente === 'AMATORI' ? 'AM' : 'CT'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={!cambiato || isSaving}
                      onClick={() =>
                        salvaAssociazione(acc.userId, valoreSelezionato || null)
                      }
                      className="tg-btn-primary min-h-[48px]"
                    >
                      {isSaving ? '...' : 'Salva'}
                    </button>
                    {acc.atletaId && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => {
                          if (!confirm(`Scollegare l'account ${acc.email} da ${acc.atletaNome ?? 'questo atleta'}?`)) return
                          salvaAssociazione(acc.userId, null)
                        }}
                        className="tg-btn-accent-outline min-h-[48px]"
                      >
                        Scollega
                      </button>
                    )}
                  </div>
                </div>

                {feedback[acc.userId] && (
                  <p className="text-[12px] font-medium text-primary">
                    {feedback[acc.userId]}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
