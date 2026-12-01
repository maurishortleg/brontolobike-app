'use client'

import { useState, useEffect, useRef } from 'react'
import { createSupabaseBrowserClient } from '@/lib/supabase-browser'
import { calcolaPunteggio } from '@/lib/punteggio'
import { useRouter } from 'next/navigation'
import Calendario from './Calendario'
import NavBar from '@/components/NavBar'

type Tipologia = {
  id: number
  nome: string
  coefficiente_km: number
  punti_fissi: number | null
  ignora_km_dislivello: boolean
}

type Percorso = {
  nome_percorso: string
  tipologia_id: number | ''
  km: string
  dislivello_m: string
}

type PercorsoTrovato = {
  nome: string
  km: number
  dislivello: number | null
  tipologia: string | null
}

type EventoTrovato = {
  nome: string
  data: string | null
  data_fine: string | null
  luogo: string | null
  tipologia: string | null
  url: string
  percorsi: PercorsoTrovato[]
  immagine_url?: string | null
}

type EventoIniziale = {
  nome: string
  data: string | null
  luogo: string | null
  url: string | null
  tipologia: string | null
  percorso: {
    nome: string
    km: number | null
    dislivello: number | null
    tipologia: string | null
  } | null
}

export default function RegistraClient({
  tipologie,
  atletaIdServer,
  stagione_id,
  eventoIniziale,
}: {
  tipologie: Tipologia[]
  atletaIdServer: string | null
  stagione_id: number
  eventoIniziale?: EventoIniziale | null
}) {
  const supabase = createSupabaseBrowserClient()
  const router = useRouter()

  // --- Search phase state ---
  const [fase, setFase] = useState<'cerca' | 'form'>(eventoIniziale ? 'form' : 'cerca')
  const [queryRicerca, setQueryRicerca] = useState('')
  const [loadingRicerca, setLoadingRicerca] = useState(false)
  const [risultatiRicerca, setRisultatiRicerca] = useState<EventoTrovato[]>([])
  const [suggerimenti, setSuggerimenti] = useState<EventoTrovato[]>([])
  const [mostraSuggerimenti, setMostraSuggerimenti] = useState(false)
  const [erroreRicerca, setErroreRicerca] = useState('')
  const [dataFiltro, setDataFiltro] = useState<string>('')
  const [eventiDelGiorno, setEventiDelGiorno] = useState<EventoTrovato[]>([])
  const [loadingGiorno, setLoadingGiorno] = useState(false)
  const autocompleteTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // --- Form state ---
  const [atletaId, setAtletaId] = useState<string | null>(atletaIdServer)
  const [nomeEvento, setNomeEvento] = useState('')
  const [dataEvento, setDataEvento] = useState('')
  const [percorsi, setPercorsi] = useState<Percorso[]>([
    { nome_percorso: '', tipologia_id: '', km: '', dislivello_m: '' },
  ])
  const [percorsoSelezionato, setPercorsoSelezionato] = useState(0)
  const [completato, setCompletato] = useState(true)
  const [kmEffettivi, setKmEffettivi] = useState('')
  const [dislivelloEff, setDislivelloEff] = useState('')
  const [urlEvento, setUrlEvento] = useState('')
  const [loading, setLoading] = useState(false)
  const [errore, setErrore] = useState('')
  const [successo, setSuccesso] = useState<number | null>(null)

  useEffect(() => {
    if (!atletaIdServer) {
      const stored = localStorage.getItem('atleta_selezionato')
      if (stored) setAtletaId(JSON.parse(stored).id)
    }
  }, [atletaIdServer])

  // Pre-compilazione da eventoIniziale (arrivo dalla lista home)
  useEffect(() => {
    if (!eventoIniziale) return
    setNomeEvento(eventoIniziale.nome)
    if (eventoIniziale.data) setDataEvento(eventoIniziale.data)
    if (eventoIniziale.url) setUrlEvento(eventoIniziale.url)

    // Helper inline: cerca tipologia per nome (indipendente da trovaTipologiaId)
    function findTipId(nomeTip: string | null, km: number | null): number | '' {
      if (!nomeTip) return ''
      let nome = nomeTip
      if (nome.toLowerCase().includes('randonn') && km != null) {
        nome = km <= 120 ? 'Randonnée fino a 120Km' : 'Randonnée oltre i 120Km'
      }
      const match = tipologie.find((t) => t.nome.toLowerCase() === nome.toLowerCase())
      return match ? match.id : ''
    }

    const p = eventoIniziale.percorso
    if (p) {
      setPercorsi([{
        nome_percorso: p.nome || '',
        tipologia_id: findTipId(p.tipologia, p.km),
        km: p.km != null ? String(p.km) : '',
        dislivello_m: p.dislivello != null ? String(p.dislivello) : '',
      }])
    } else if (eventoIniziale.tipologia) {
      setPercorsi([{ nome_percorso: '', tipologia_id: findTipId(eventoIniziale.tipologia, null), km: '', dislivello_m: '' }])
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Autocomplete dal DB mentre l'utente digita
  function onQueryChange(val: string) {
    setQueryRicerca(val)
    setRisultatiRicerca([])
    setErroreRicerca('')

    if (autocompleteTimer.current) clearTimeout(autocompleteTimer.current)

    if (val.trim().length < 2) {
      setSuggerimenti([])
      setMostraSuggerimenti(false)
      return
    }

    autocompleteTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/eventi-db?q=${encodeURIComponent(val.trim())}`)
        const data = await res.json()
        setSuggerimenti(data.risultati ?? [])
        setMostraSuggerimenti((data.risultati ?? []).length > 0)
      } catch {
        setSuggerimenti([])
      }
    }, 300)
  }

  // Cerca con AI (Tavily + Gemini)
  async function cercaConAI() {
    if (!queryRicerca.trim()) return
    setMostraSuggerimenti(false)
    setLoadingRicerca(true)
    setErroreRicerca('')
    setRisultatiRicerca([])
    try {
      const res = await fetch('/api/cerca-evento', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // atleta_id è necessario per la modalità senza account:
        // la guardia anti-abuso dell'API lo usa come prova di identità.
        body: JSON.stringify({ query: queryRicerca, atleta_id: atletaId }),
      })
      const data = await res.json()
      const trovati: EventoTrovato[] = data.risultati ?? []
      setRisultatiRicerca(trovati)
      if (trovati.length === 0) {
        setErroreRicerca('Nessun evento trovato. Puoi inserire i dati manualmente.')
      }
    } catch {
      setErroreRicerca('Errore nella ricerca. Inserisci i dati manualmente.')
    } finally {
      setLoadingRicerca(false)
    }
  }

  function correggiRandonnee(tipologia: string | null, km: number | null): string | null {
    if (!tipologia) return tipologia
    if (!tipologia.toLowerCase().includes('randonn')) return tipologia
    if (km == null) return tipologia
    return km <= 120 ? 'Randonnée fino a 120Km' : 'Randonnée oltre i 120Km'
  }

  function trovaTipologiaId(nomeTipologia: string | null, km?: number | null): number | '' {
    const nome = correggiRandonnee(nomeTipologia, km ?? null)
    if (!nome) return ''
    const match = tipologie.find((t) => t.nome.toLowerCase() === nome.toLowerCase())
    return match ? match.id : ''
  }

  function selezionaEvento(ev: EventoTrovato, percorsoScelto?: PercorsoTrovato) {
    setMostraSuggerimenti(false)
    setNomeEvento(ev.nome)
    if (ev.data) setDataEvento(ev.data)
    setUrlEvento(ev.url ?? '')

    const tipologiaEventoId = trovaTipologiaId(ev.tipologia)

    const percorsiPrecompilati: Percorso[] = ev.percorsi?.length > 0
      ? ev.percorsi.map((p) => ({
          nome_percorso: p.nome,
          tipologia_id: trovaTipologiaId(p.tipologia ?? ev.tipologia, p.km) || tipologiaEventoId,
          km: p.km != null && Number(p.km) > 0 ? String(p.km) : '',
          dislivello_m: p.dislivello != null && Number(p.dislivello) > 0 ? String(p.dislivello) : '',
        }))
      : [{ nome_percorso: '', tipologia_id: tipologiaEventoId, km: '', dislivello_m: '' }]

    setPercorsi(percorsiPrecompilati)

    // Se l'utente ha cliccato un percorso specifico, mostra solo quello nel form
    if (percorsoScelto) {
      const soloPercorso: Percorso = {
        nome_percorso: percorsoScelto.nome,
        tipologia_id: trovaTipologiaId(percorsoScelto.tipologia ?? ev.tipologia, percorsoScelto.km) || tipologiaEventoId,
        km: percorsoScelto.km != null && Number(percorsoScelto.km) > 0 ? String(percorsoScelto.km) : '',
        dislivello_m: percorsoScelto.dislivello != null && Number(percorsoScelto.dislivello) > 0 ? String(percorsoScelto.dislivello) : '',
      }
      setPercorsi([soloPercorso])
      setPercorsoSelezionato(0)
    } else {
      setPercorsoSelezionato(0)
    }

    setFase('form')
  }

  function vaiAlForm() {
    setMostraSuggerimenti(false)
    if (queryRicerca.trim() && nomeEvento === '') setNomeEvento(queryRicerca)
    setFase('form')
  }

  // --- Form logic ---
  function aggiornaPercorso(idx: number, campo: keyof Percorso, valore: string | number) {
    setPercorsi((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, [campo]: valore } : p))
    )
  }

  function aggiungiPercorso() {
    setPercorsi((prev) => [
      ...prev,
      { nome_percorso: '', tipologia_id: '', km: '', dislivello_m: '' },
    ])
  }

  function rimuoviPercorso(idx: number) {
    if (percorsi.length === 1) return
    setPercorsi((prev) => prev.filter((_, i) => i !== idx))
    setPercorsoSelezionato((prev) => Math.min(prev, percorsi.length - 2))
  }

  function getTipologia(id: number | ''): Tipologia | null {
    return tipologie.find((t) => t.id === id) ?? null
  }

  function calcolaAnteprima(): number | null {
    const p = percorsi[percorsoSelezionato]
    const tip = getTipologia(p.tipologia_id)
    if (!tip) return null
    const km = completato ? parseFloat(p.km) : parseFloat(kmEffettivi)
    const dislivello = completato ? parseInt(p.dislivello_m) : parseInt(dislivelloEff)
    if (isNaN(km) || isNaN(dislivello)) return null
    return calcolaPunteggio(tip, km, dislivello)
  }

  async function onDataCalendario(data: string) {
    setDataFiltro(data)
    setRisultatiRicerca([])
    setErroreRicerca('')
    if (!data) { setEventiDelGiorno([]); return }
    setLoadingGiorno(true)
    try {
      const res = await fetch(`/api/eventi-per-data?data=${data}`)
      const d = await res.json()
      setEventiDelGiorno(d.risultati ?? [])
      if ((d.risultati ?? []).length === 0) {
        setErroreRicerca(`Nessun evento trovato per il ${new Date(data + 'T12:00:00').toLocaleDateString('it-IT')}. Cerca per nome o inserisci manualmente.`)
      }
    } catch {
      setEventiDelGiorno([])
    } finally {
      setLoadingGiorno(false)
    }
  }

  function resetForm() {
    setSuccesso(null)
    setNomeEvento('')
    setDataEvento('')
    setPercorsi([{ nome_percorso: '', tipologia_id: '', km: '', dislivello_m: '' }])
    setPercorsoSelezionato(0)
    setCompletato(true)
    setKmEffettivi('')
    setDislivelloEff('')
    setQueryRicerca('')
    setRisultatiRicerca([])
    setSuggerimenti([])
    setErroreRicerca('')
    setDataFiltro('')
    setEventiDelGiorno([])
    setUrlEvento('')
    setFase('cerca')
  }

  async function salva() {
    setErrore('')
    if (!atletaId) { setErrore('Nessun atleta selezionato. Torna alla home e accedi.'); return }
    if (!nomeEvento.trim()) { setErrore("Inserisci il nome dell'evento."); return }
    if (!dataEvento) { setErrore('Inserisci la data.'); return }

    const p = percorsi[percorsoSelezionato]
    if (!p.tipologia_id) { setErrore('Seleziona la tipologia per il percorso scelto.'); return }
    if (!p.km || !p.dislivello_m) { setErrore('Inserisci km e dislivello del percorso scelto.'); return }
    if (!completato && (!kmEffettivi || !dislivelloEff)) {
      setErrore('Inserisci i km e il dislivello effettivamente percorsi.'); return
    }

    const punti = calcolaAnteprima()
    if (punti === null) { setErrore('Dati non validi per il calcolo del punteggio.'); return }

    setLoading(true)

    // 1. Cerca se l'evento esiste già (evita di creare copie quando più atleti registrano lo stesso evento)
    const { data: evEsistenti } = await supabase
      .from('eventi')
      .select('id')
      .ilike('nome', nomeEvento.trim())
      .limit(1)

    let eventoId = evEsistenti?.[0]?.id ?? null

    if (!eventoId) {
      const { data: nuovoEvento, error: errEvento } = await supabase
        .from('eventi')
        .insert({ nome: nomeEvento.trim(), data_evento: dataEvento, stagione_id, url: urlEvento || null })
        .select('id')
        .single()
      if (errEvento || !nuovoEvento) { setErrore('Errore nel salvataggio evento.'); setLoading(false); return }
      eventoId = nuovoEvento.id
    }

    // 2. Cerca se i percorsi esistono già sotto questo evento; altrimenti li inserisce senza duplicarli
    const { data: percorsiEsistenti } = await supabase
      .from('percorsi')
      .select('id, nome_percorso, km, tipologia_id')
      .eq('evento_id', eventoId)

    const kmScelto = parseFloat(p.km) || 0
    const nomeScelto = p.nome_percorso.trim() || 'Percorso'

    let percorsoId: number | null = null
    const matchPercorso = (percorsiEsistenti ?? []).find(
      (pe) =>
        (Number(pe.km) === kmScelto && pe.tipologia_id === p.tipologia_id) ||
        (pe.nome_percorso.toLowerCase() === nomeScelto.toLowerCase() && Number(pe.km) === kmScelto)
    )

    if (matchPercorso) {
      percorsoId = matchPercorso.id
    } else {
      const { data: nuovoPercorso, error: errPercorsi } = await supabase
        .from('percorsi')
        .insert({
          evento_id: eventoId,
          nome_percorso: nomeScelto,
          km: kmScelto,
          dislivello_m: parseInt(p.dislivello_m) || 0,
          tipologia_id: p.tipologia_id || null,
        })
        .select('id')
        .single()
      if (errPercorsi || !nuovoPercorso) { setErrore('Errore nel salvataggio percorso.'); setLoading(false); return }
      percorsoId = nuovoPercorso.id
    }

    const kmEff = completato ? parseFloat(p.km) : parseFloat(kmEffettivi)
    const dislivEff = completato ? parseInt(p.dislivello_m) : parseInt(dislivelloEff)

    const { error: errReg } = await supabase.from('registrazioni').insert({
      atleta_id: atletaId,
      percorso_id: percorsoId,
      stagione_id,
      completato,
      km_effettivi: kmEff,
      dislivello_eff: dislivEff,
      punti,
    })
    if (errReg) { setErrore('Errore nel salvataggio registrazione (forse già registrato).'); setLoading(false); return }

    setSuccesso(punti)
    setLoading(false)
  }

  // --- Success screen ---
  if (successo !== null) {
    return (
      <div className="min-h-screen flex flex-col">
        <div className="bb-stripe w-full h-[3px] shrink-0" />
        <NavBar />
        <div className="flex-1 flex items-center justify-center px-4 py-10">
          <div className="bb-card p-8 text-center max-w-sm w-full">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#141512] text-[#FAF9F6] font-mono text-[10px] uppercase tracking-[0.14em] mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4FF00]" />
              Registrazione completata
            </div>
            <div className="font-mono text-6xl font-semibold tabular-nums tracking-[-0.04em] text-[#6D3B8E] mb-1">
              {successo}
            </div>
            <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#5C5E56] mb-7">
              punti assegnati
            </div>
            <button
              onClick={resetForm}
              className="bb-btn-primary w-full py-3 text-xs mb-3 cursor-pointer"
            >
              Registra un altro evento →
            </button>
            <button
              onClick={() => router.push('/')}
              className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#5C5E56] hover:text-[#141512] transition-colors cursor-pointer"
            >
              ← Torna all&apos;index
            </button>
          </div>
        </div>
      </div>
    )
  }

  // --- Search phase ---
  if (fase === 'cerca') {
    const listaVisibile = dataFiltro
      ? eventiDelGiorno
      : risultatiRicerca

    return (
      <div className="min-h-screen flex flex-col">
        <div className="bb-stripe w-full h-[3px] shrink-0" />
        <NavBar />

        <div className="w-full px-4 sm:px-6 pt-7 pb-5 border-b border-[#DDD9CE] bg-[#FAF9F6]">
          <div className="max-w-xl mx-auto">
            <div className="bb-eyebrow mb-1.5 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#6D3B8E]" />
              NUOVA REGISTRAZIONE · STEP 01
            </div>
            <h1 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.03em] text-[#141512] leading-tight">
              Registra evento
            </h1>
            <p className="text-xs text-[#5C5E56] mt-1.5">
              Cerca per nome o seleziona una data nel calendario
            </p>
          </div>
        </div>

        <div className="flex-1 py-6 px-4 sm:px-6">
          <div className="max-w-xl mx-auto bb-card-content p-5 sm:p-6">

            {/* Calendario */}
            <Calendario
              onDataSelezionata={onDataCalendario}
              dataSelezionata={dataFiltro}
            />

            {/* Search bar con autocomplete */}
            <div className="relative mb-4">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={queryRicerca}
                    onChange={(e) => onQueryChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { setMostraSuggerimenti(false); cercaConAI() }
                      if (e.key === 'Escape') setMostraSuggerimenti(false)
                    }}
                    onBlur={() => setTimeout(() => setMostraSuggerimenti(false), 150)}
                    onFocus={() => suggerimenti.length > 0 && setMostraSuggerimenti(true)}
                    placeholder="Es. Strade Bianche, Veneto Gravel..."
                    className="bb-input w-full px-3.5 py-2.5 text-sm"
                    autoFocus
                  />
                  {/* Dropdown autocomplete dal DB */}
                  {mostraSuggerimenti && suggerimenti.length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-[#4E5D3E] rounded-xl shadow-md z-10 overflow-hidden divide-y divide-[#EAE6DD]">
                      {suggerimenti.map((ev, i) => (
                        <div key={i}>
                          <div className="px-3.5 pt-3 pb-1.5">
                            <div className="font-semibold text-[#141512] text-sm">{ev.nome}</div>
                            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#4E5D3E] mt-0.5">
                              {ev.data && new Date(ev.data).toLocaleDateString('it-IT')}
                              {ev.luogo && ` · ${ev.luogo}`}
                            </div>
                          </div>
                          {ev.percorsi?.length > 0 ? (
                            <div className="px-3.5 pb-2.5 flex flex-col gap-1">
                              {ev.percorsi.map((p, j) => (
                                <button
                                  key={j}
                                  onMouseDown={() => selezionaEvento(ev, p)}
                                  className="text-left flex items-center justify-between hover:bg-[#EEF1EA]/70 border border-transparent hover:border-[#4E5D3E]/30 rounded-lg px-2.5 py-1.5 transition-colors gap-2 cursor-pointer"
                                >
                                  <span className="text-sm font-medium text-[#141512]">{p.nome}</span>
                                  <span className="font-mono text-[11px] tabular-nums text-[#5C5E56] flex items-center gap-2 shrink-0">
                                    <span>{p.km} KM</span>
                                    {p.dislivello != null && <span>+{p.dislivello} M</span>}
                                    {p.tipologia && (
                                      <span className="text-[9.5px] uppercase tracking-[0.06em] bg-[#EEF1EA] text-[#4E5D3E] rounded-full px-2 py-0.5 whitespace-nowrap">
                                        {p.tipologia}
                                      </span>
                                    )}
                                  </span>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <button
                              onMouseDown={() => selezionaEvento(ev)}
                              className="w-full text-left px-3.5 pb-3 font-mono text-[11px] uppercase tracking-[0.1em] text-[#6D3B8E] cursor-pointer"
                            >
                              Seleziona →
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  onClick={cercaConAI}
                  disabled={loadingRicerca || !queryRicerca.trim()}
                  className="bb-btn-primary px-4 py-2.5 text-xs disabled:opacity-40 whitespace-nowrap cursor-pointer"
                >
                  {loadingRicerca ? '...' : 'Cerca'}
                </button>
              </div>
              {queryRicerca.length >= 2 && !mostraSuggerimenti && !loadingRicerca && risultatiRicerca.length === 0 && !erroreRicerca && (
                <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#8C8E85] mt-2">
                  Premi <strong className="text-[#141512]">Cerca</strong> per cercare online con AI
                </p>
              )}
            </div>

            {/* Loading indicators */}
            {(loadingRicerca || loadingGiorno) && (
              <div className="text-center py-6 font-mono text-xs uppercase tracking-[0.12em] text-[#8C8E85]">
                {loadingRicerca ? 'Ricerca in corso con AI...' : 'Caricamento eventi...'}
              </div>
            )}

            {/* Error/empty */}
            {erroreRicerca && !loadingRicerca && (
              <p className="text-xs text-[#5C5E56] mb-4 bg-[#FAF9F6] border border-[#DDD9CE] rounded-xl p-3.5">
                {erroreRicerca}
              </p>
            )}

            {/* Results from AI */}
            {listaVisibile.length > 0 && (
              <div className="mb-5">
                <p className="bb-eyebrow text-[#4E5D3E] mb-2.5 pb-1.5 border-b-2 border-[#4E5D3E]">
                  Risultati trovati — seleziona un percorso
                </p>
                <div className="flex flex-col gap-3">
                  {listaVisibile.map((ev, i) => (
                    <div
                      key={i}
                      className="border border-[#DDD9CE] bg-[#FAF9F6] rounded-xl overflow-hidden"
                    >
                      {ev.immagine_url && (
                        <img
                          src={ev.immagine_url}
                          alt={ev.nome}
                          className="w-full h-32 object-cover border-b border-[#DDD9CE]"
                          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                        />
                      )}
                      <div className="p-4">
                        <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#5C5E56] flex flex-wrap gap-2 mb-1">
                          {ev.data && (
                            <span className="text-[#4E5D3E] font-semibold">
                              {new Date(ev.data + 'T12:00:00').toLocaleDateString('it-IT')}
                              {ev.data_fine && ` → ${new Date(ev.data_fine + 'T12:00:00').toLocaleDateString('it-IT')}`}
                            </span>
                          )}
                          {ev.luogo && <span>· {ev.luogo}</span>}
                        </div>
                        <div className="font-semibold text-[#141512] text-[15px] mb-3 leading-snug">
                          {ev.nome}
                        </div>

                        {ev.percorsi?.length > 0 ? (
                          <div className="flex flex-col gap-2">
                            <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#8C8E85]">
                              Scegli il tuo percorso:
                            </p>
                            {ev.percorsi.map((p, j) => (
                              <button
                                key={j}
                                onClick={() => selezionaEvento(ev, p)}
                                className="text-left flex items-center justify-between bg-white hover:border-[#6D3B8E] border border-[#DDD9CE] rounded-lg px-3.5 py-2.5 transition-colors cursor-pointer gap-3"
                              >
                                <span className="font-medium text-[#141512] text-sm">{p.nome}</span>
                                <div className="flex flex-col items-end gap-1 shrink-0">
                                  <span className="font-mono text-xs tabular-nums text-[#5C5E56] flex gap-2">
                                    <span>{p.km} KM</span>
                                    {p.dislivello != null && <span>+{p.dislivello} M</span>}
                                  </span>
                                  {p.tipologia && (
                                    <span className="font-mono text-[9.5px] uppercase tracking-[0.06em] bg-[#EEF1EA] text-[#4E5D3E] rounded-full px-2 py-0.5 whitespace-nowrap">
                                      {p.tipologia}
                                    </span>
                                  )}
                                </div>
                              </button>
                            ))}
                            <button
                              onClick={() => selezionaEvento(ev)}
                              className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#6D3B8E] hover:text-[#141512] text-left mt-1 cursor-pointer"
                            >
                              Vedi tutti i percorsi nel form →
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => selezionaEvento(ev)}
                            className="font-mono text-xs uppercase tracking-[0.1em] text-[#6D3B8E] font-semibold hover:underline cursor-pointer"
                          >
                            Seleziona evento →
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Manual fallback */}
            <div className="pt-3 border-t border-[#EAE6DD]">
              <button
                onClick={vaiAlForm}
                className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#6D3B8E] hover:text-[#141512] font-semibold cursor-pointer"
              >
                Inserisci manualmente →
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // --- Form phase ---
  const anteprima = calcolaAnteprima()

  return (
    <div className="min-h-screen flex flex-col">
      <div className="bb-stripe w-full h-[3px] shrink-0" />
      <NavBar />

      <div className="w-full px-4 sm:px-6 pt-7 pb-5 border-b border-[#DDD9CE] bg-[#FAF9F6]">
        <div className="max-w-xl mx-auto flex items-end justify-between gap-4">
          <div>
            <div className="bb-eyebrow mb-1.5 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4E5D3E]" />
              NUOVA REGISTRAZIONE · STEP 02
            </div>
            <h1 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.03em] text-[#141512] leading-tight">
              Dettagli evento
            </h1>
          </div>
          <button
            onClick={() => setFase('cerca')}
            className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#6D3B8E] hover:text-[#141512] cursor-pointer"
          >
            ← Cerca
          </button>
        </div>
      </div>

      <div className="flex-1 py-6 px-4 sm:px-6">
        <div className="max-w-xl mx-auto bb-card-content p-5 sm:p-6">

          {errore && (
            <div className="mb-5 px-3.5 py-2.5 rounded-xl border border-[#6D3B8E]/40 bg-[#F3EDF7] text-xs text-[#542B70]">
              {errore}
            </div>
          )}

          {/* Nome evento */}
          <label className="block bb-eyebrow mb-1.5">Nome evento</label>
          <input
            type="text"
            value={nomeEvento}
            onChange={(e) => setNomeEvento(e.target.value)}
            placeholder="Es. Granfondo Pinarello"
            className="bb-input w-full px-3.5 py-2.5 text-sm mb-4"
          />

          {/* Data */}
          <label className="block bb-eyebrow mb-1.5">Data evento</label>
          <input
            type="date"
            value={dataEvento}
            onChange={(e) => setDataEvento(e.target.value)}
            className="bb-input w-full px-3.5 py-2.5 text-sm font-mono mb-6"
          />

          {/* Percorsi */}
          <div className="mb-1.5 flex items-center justify-between border-t-2 border-[#4E5D3E] pt-4">
            <label className="bb-eyebrow text-[#4E5D3E]">Percorsi disponibili</label>
            <button
              type="button"
              onClick={aggiungiPercorso}
              className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6D3B8E] hover:text-[#141512] font-semibold cursor-pointer"
            >
              + Aggiungi percorso
            </button>
          </div>
          <p className="text-xs text-[#5C5E56] mb-3.5">
            Seleziona il percorso completato tramite il selettore a sinistra.
          </p>

          <div className="flex flex-col gap-3 mb-6">
            {percorsi.map((p, idx) => {
              const tip = getTipologia(p.tipologia_id)
              const isSelected = percorsoSelezionato === idx
              return (
                <div
                  key={idx}
                  className={`rounded-xl border p-4 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#4E5D3E] bg-[#EEF1EA]/45'
                      : 'border-[#DDD9CE] bg-white hover:border-[#4E5D3E]/50'
                  }`}
                  onClick={() => setPercorsoSelezionato(idx)}
                >
                  <div className="flex items-center gap-3 mb-3">
                    <input
                      type="radio"
                      checked={isSelected}
                      onChange={() => setPercorsoSelezionato(idx)}
                      onClick={(e) => e.stopPropagation()}
                      className="accent-[#6D3B8E] w-4 h-4 shrink-0 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={p.nome_percorso}
                      onChange={(e) => { e.stopPropagation(); aggiornaPercorso(idx, 'nome_percorso', e.target.value) }}
                      onClick={(e) => e.stopPropagation()}
                      placeholder="Nome percorso"
                      className="bb-input flex-1 px-3 py-1.5 text-sm"
                    />
                    {percorsi.length > 1 && (
                      <button
                        onClick={(e) => { e.stopPropagation(); rimuoviPercorso(idx) }}
                        className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#6D3B8E] hover:underline shrink-0 cursor-pointer"
                      >
                        Rimuovi
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div className="bg-white rounded-lg border border-[#DDD9CE] p-3 text-center">
                      <input
                        type="number"
                        value={p.km}
                        onChange={(e) => { e.stopPropagation(); aggiornaPercorso(idx, 'km', e.target.value) }}
                        onClick={(e) => e.stopPropagation()}
                        placeholder="0"
                        min="0"
                        step="0.1"
                        className="w-full font-mono text-2xl font-semibold tabular-nums text-center text-[#141512] focus:outline-none bg-transparent"
                      />
                      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#8C8E85]">km</span>
                    </div>
                    <div className="bg-white rounded-lg border border-[#DDD9CE] p-3 text-center">
                      <input
                        type="number"
                        value={p.dislivello_m}
                        onChange={(e) => { e.stopPropagation(); aggiornaPercorso(idx, 'dislivello_m', e.target.value) }}
                        onClick={(e) => e.stopPropagation()}
                        placeholder="0"
                        min="0"
                        className="w-full font-mono text-2xl font-semibold tabular-nums text-center text-[#141512] focus:outline-none bg-transparent"
                      />
                      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#8C8E85]">m dislivello</span>
                    </div>
                  </div>

                  <select
                    value={p.tipologia_id}
                    onChange={(e) => { e.stopPropagation(); aggiornaPercorso(idx, 'tipologia_id', Number(e.target.value)) }}
                    onClick={(e) => e.stopPropagation()}
                    className="bb-input w-full px-3 py-2 text-sm"
                  >
                    <option value="">Tipologia evento...</option>
                    {tipologie.map((t) => (
                      <option key={t.id} value={t.id}>{t.nome}</option>
                    ))}
                  </select>

                  {tip && p.km && p.dislivello_m && (
                    <div className="mt-2.5 text-right font-mono text-xs font-semibold tabular-nums text-[#6D3B8E]">
                      {calcolaPunteggio(tip, parseFloat(p.km), parseInt(p.dislivello_m))} PT
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Completato */}
          <label className="block bb-eyebrow mb-2">
            Hai completato il percorso selezionato?
          </label>
          <div className="grid grid-cols-2 border border-[#DDD9CE] rounded-xl p-1 mb-5 bg-[#FAF9F6]">
            <button
              type="button"
              onClick={() => setCompletato(true)}
              className={`py-2 rounded-lg font-mono text-[11px] uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                completato ? 'bg-[#141512] text-[#FAF9F6]' : 'text-[#5C5E56] hover:text-[#141512]'
              }`}
            >
              Sì, completato
            </button>
            <button
              type="button"
              onClick={() => setCompletato(false)}
              className={`py-2 rounded-lg font-mono text-[11px] uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                !completato ? 'bg-[#141512] text-[#FAF9F6]' : 'text-[#5C5E56] hover:text-[#141512]'
              }`}
            >
              No, parziale
            </button>
          </div>

          {!completato && (
            <div className="bg-[#F5EFE6] border border-[#DECBB3] rounded-xl p-4 mb-5">
              <p className="text-xs text-[#6B4E3D] mb-3">
                Inserisci chilometri e dislivello effettivamente percorsi:
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white rounded-lg border border-[#DECBB3] p-3 text-center">
                  <input
                    type="number"
                    value={kmEffettivi}
                    onChange={(e) => setKmEffettivi(e.target.value)}
                    placeholder="0"
                    min="0"
                    step="0.1"
                    className="w-full font-mono text-2xl font-semibold tabular-nums text-center text-[#141512] focus:outline-none bg-transparent"
                  />
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#8C8E85]">km effettivi</span>
                </div>
                <div className="bg-white rounded-lg border border-[#DECBB3] p-3 text-center">
                  <input
                    type="number"
                    value={dislivelloEff}
                    onChange={(e) => setDislivelloEff(e.target.value)}
                    placeholder="0"
                    min="0"
                    className="w-full font-mono text-2xl font-semibold tabular-nums text-center text-[#141512] focus:outline-none bg-transparent"
                  />
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#8C8E85]">m dislivello eff.</span>
                </div>
              </div>
            </div>
          )}

          {anteprima !== null && (
            <div className="bg-[#141512] text-[#FAF9F6] rounded-xl px-4 py-3.5 mb-5 flex items-baseline justify-between">
              <span className="inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#C8CFC4]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#D4FF00]" />
                Punteggio stimato
              </span>
              <span className="font-mono text-2xl font-semibold tabular-nums text-[#D4FF00]">
                {anteprima} <span className="text-xs text-[#C8CFC4]">PT</span>
              </span>
            </div>
          )}

          <button
            onClick={salva}
            disabled={loading}
            className="bb-btn-primary w-full py-3.5 text-xs disabled:opacity-40 cursor-pointer"
          >
            {loading ? 'Salvataggio...' : 'Conferma e registra evento →'}
          </button>
        </div>
      </div>
    </div>
  )
}
