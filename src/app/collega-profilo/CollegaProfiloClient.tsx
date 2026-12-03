'use client'

import { useState } from 'react'
import { createSupabaseBrowserClient } from '@/lib/supabase-browser'
import { useRouter } from 'next/navigation'
import PageShell from '@/components/PageShell'

type Atleta = { id: string; nome_cognome: string; categoria_corrente: string }

export default function CollegaProfiloClient({ atleti }: { atleti: Atleta[] }) {
  const supabase = createSupabaseBrowserClient()
  const router = useRouter()
  const [ricerca, setRicerca] = useState('')
  const [loading, setLoading] = useState(false)
  const [errore, setErrore] = useState('')

  const atletiFiltrati = atleti.filter((a) =>
    a.nome_cognome.toLowerCase().includes(ricerca.toLowerCase())
  )

  async function collegaAtleta(atleta: Atleta) {
    setLoading(true)
    setErrore('')
    const { error } = await supabase.auth.updateUser({
      data: { atleta_id: atleta.id, atleta_nome: atleta.nome_cognome },
    })
    if (error) {
      setErrore('Errore nel collegamento. Riprova.')
      setLoading(false)
      return
    }
    router.push('/')
  }

  return (
    <PageShell title="Collega il tuo profilo" eyebrow="Configurazione account">
      <p className="text-[14px] text-text-muted mb-5">
        Seleziona il tuo nome dalla lista atleti. Questa associazione viene eseguita una volta sola.
      </p>

      {errore && (
        <div role="alert" className="mb-4 px-4 py-3 rounded-input border border-accent bg-bg text-[14px] font-medium text-accent">
          {errore}
        </div>
      )}

      <label htmlFor="cerca-atleta-collega" className="tg-label">
        Cerca il tuo nome
      </label>
      <input
        id="cerca-atleta-collega"
        type="text"
        placeholder="Cerca per nome o cognome..."
        value={ricerca}
        onChange={(e) => setRicerca(e.target.value)}
        className="tg-input mb-4"
        autoFocus
      />

      <div className="max-h-96 overflow-y-auto divide-y divide-surface-2 border-t border-surface-2">
        {atletiFiltrati.length === 0 ? (
          <p className="text-[14px] text-text-muted py-8 text-center">
            Nessun atleta trovato
          </p>
        ) : (
          atletiFiltrati.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => collegaAtleta(a)}
              disabled={loading}
              className="w-full min-h-[52px] text-left px-2 py-2.5 hover:bg-surface-2/60 tg-transition flex justify-between items-center gap-3 cursor-pointer"
            >
              <span className="text-[15px] font-medium text-text">{a.nome_cognome}</span>
              <span className="text-[12px] text-text-muted capitalize">
                {a.categoria_corrente.toLowerCase()}
              </span>
            </button>
          ))
        )}
      </div>
    </PageShell>
  )
}
