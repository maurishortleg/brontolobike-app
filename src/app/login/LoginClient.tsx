'use client'

import { useState } from 'react'
import { createSupabaseBrowserClient } from '@/lib/supabase-browser'
import NavBar from '@/components/NavBar'

type Atleta = { id: string; nome_cognome: string; categoria_corrente: string }

export default function LoginClient({ atleti }: { atleti: Atleta[] }) {
  const supabase = createSupabaseBrowserClient()
  const [modalitaSenzaLogin, setModalitaSenzaLogin] = useState(false)
  const [ricerca, setRicerca] = useState('')
  const [loading, setLoading] = useState(false)

  const atletiFiltrati = atleti.filter((a) =>
    a.nome_cognome.toLowerCase().includes(ricerca.toLowerCase())
  )

  async function loginGoogle() {
    setLoading(true)
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${location.origin}/auth/callback`,
        queryParams: { access_type: 'offline', prompt: 'select_account' },
      },
    })
  }

  async function selezionaAtleta(atleta: Atleta) {
    setLoading(true)
    localStorage.setItem('atleta_selezionato', JSON.stringify(atleta))
    window.location.href = '/'
  }

  // ── Vista selezione atleta (senza account) ────────────────────────────────
  if (modalitaSenzaLogin) {
    return (
      <div className="min-h-screen flex flex-col">
        <div className="bb-stripe w-full h-[3px] shrink-0" />
        <NavBar />

        <div className="flex-1 flex flex-col items-center px-4 py-8">
          <div className="w-full max-w-lg bb-card p-6">
            <button
              onClick={() => setModalitaSenzaLogin(false)}
              className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#6D3B8E] hover:text-[#141512] mb-5 inline-flex items-center gap-1.5 cursor-pointer"
            >
              ← Torna al login
            </button>

            <div className="bb-eyebrow text-[#4E5D3E] mb-1">ACCESSO RAPIDO · TEAM</div>
            <h2 className="text-xl font-semibold tracking-[-0.025em] text-[#141512] mb-1">
              Seleziona il tuo nome
            </h2>
            <p className="text-xs text-[#5C5E56] mb-5">
              Accesso senza account — riservato agli atleti BrontoloBike
            </p>

            <input
              type="text"
              placeholder="Cerca per nome o cognome..."
              value={ricerca}
              onChange={(e) => setRicerca(e.target.value)}
              autoFocus
              className="bb-input w-full px-3.5 py-2.5 text-sm mb-3"
            />

            <div className="max-h-96 overflow-y-auto divide-y divide-[#EAE6DD] border-t border-[#EAE6DD]">
              {atletiFiltrati.length === 0 ? (
                <p className="text-xs font-mono uppercase tracking-[0.1em] text-[#8C8E85] text-center py-6">
                  Nessun atleta trovato
                </p>
              ) : (
                atletiFiltrati.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => selezionaAtleta(a)}
                    disabled={loading}
                    className="w-full text-left px-3 py-3 rounded-lg hover:bg-[#EEF1EA]/60 transition-colors flex justify-between items-center gap-3 cursor-pointer"
                  >
                    <span className="text-sm font-medium text-[#141512]">
                      {a.nome_cognome}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#6D3B8E]">
                      {a.categoria_corrente}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── Vista principale login ─────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex flex-col">
      <div className="bb-stripe w-full h-[3px] shrink-0" />
      <NavBar />

      <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-sm bb-card p-7 sm:p-8 flex flex-col gap-6">
          {/* Header */}
          <div className="border-b border-[#EAE6DD] pb-5">
            <div className="bb-eyebrow mb-2 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4E5D3E]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#6D3B8E]" />
              ACCESSO ATLETI · {new Date().getFullYear()}
            </div>
            <h1 className="text-3xl font-semibold tracking-[-0.04em] text-[#141512] uppercase leading-none">
              Brontolo<span className="font-light text-[#4E5D3E]">Bike</span>
            </h1>
            <p className="text-xs text-[#5C5E56] mt-2">
              Accedi per registrare uscite e monitorare il tuo punteggio stagionale.
            </p>
          </div>

          {/* Pulsante Google */}
          <div className="flex flex-col gap-2">
            <button
              onClick={loginGoogle}
              disabled={loading}
              className="bb-btn-primary w-full py-3.5 px-4 flex items-center justify-center gap-3 text-xs cursor-pointer disabled:opacity-50"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#D4FF00" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#FAF9F6" fillOpacity="0.9" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FAF9F6" fillOpacity="0.75" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                <path fill="#FAF9F6" fillOpacity="0.95" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              {loading ? 'Accesso in corso...' : 'Accedi con Google'}
            </button>
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#8C8E85] text-center">
              Sessione persistente sul dispositivo
            </p>
          </div>

          {/* Separatore */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-[1px] bg-[#E2DED4]" />
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8C8E85]">oppure</span>
            <div className="flex-1 h-[1px] bg-[#E2DED4]" />
          </div>

          {/* Accesso senza account */}
          <div className="flex flex-col gap-2">
            <button
              onClick={() => setModalitaSenzaLogin(true)}
              disabled={loading}
              className="bb-btn-outline w-full py-3 px-4 font-mono text-[11px] uppercase tracking-[0.1em] cursor-pointer disabled:opacity-50"
            >
              Continua senza account →
            </button>
            <p className="text-[11px] text-[#8C8E85] text-center">
              Seleziona il tuo nome dalla lista atleti del team
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
