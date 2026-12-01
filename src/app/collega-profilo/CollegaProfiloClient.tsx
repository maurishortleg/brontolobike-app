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
    <PageShell title="Collega il tuo profilo" eyebrow="CONFIGURAZIONE ACCOUNT">
      <p className="text-xs text-[#5C5E56] mb-4">
        Seleziona il tuo nome dalla lista atleti. Questa associazione viene eseguita una volta sola.
      </p>

      {errore && (
        <div className="mb-4 px-3.5 py-2.5 rounded-lg border border-[#6D3B8E]/40 bg-[#F3EDF7] text-xs text-[#542B70]">
          {errore}
        </div>
      )}

      <input
        type="text"
        placeholder="Cerca per nome o cognome..."
        value={ricerca}
        onChange={(e) => setRicerca(e.target.value)}
        className="bb-input w-full px-3.5 py-2.5 text-sm mb-3"
        autoFocus
      />

      <div className="max-h-96 overflow-y-auto divide-y divide-[#EAE6DD] border-t border-[#EAE6DD]">
        {atletiFiltrati.length === 0 ? (
          <p className="font-mono text-xs uppercase tracking-[0.1em] text-[#8C8E85] py-6 text-center">
            Nessun atleta trovato
          </p>
        ) : (
          atletiFiltrati.map((a) => (
            <button
              key={a.id}
              onClick={() => collegaAtleta(a)}
              disabled={loading}
              className="w-full text-left px-3 py-3 rounded-lg hover:bg-[#EEF1EA]/60 transition-colors flex justify-between items-center gap-3 cursor-pointer"
            >
              <span className="text-sm font-medium text-[#141512]">{a.nome_cognome}</span>
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#6D3B8E]">
                {a.categoria_corrente}
              </span>
            </button>
          ))
        )}
      </div>
    </PageShell>
  )
}
