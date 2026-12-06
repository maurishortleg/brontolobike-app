'use client'

import { useState, useEffect, useRef } from 'react'
import { createSupabaseBrowserClient } from '@/lib/supabase-browser'
import { calcolaPunteggio } from '@/lib/punteggio'
import { useRouter } from 'next/navigation'
import Calendario from './Calendario'
import NavBar from '@/components/NavBar'
import EventoMappaButton from '@/components/EventoMappaButton'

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
  const [luogoEvento, setLuogoEvento] = useState('')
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
    if (eventoIniziale.luogo) setLuogoEvento(eventoIniziale.luogo)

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
    setLuogoEvento(ev.luogo ?? '')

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
    setLuogoEvento('')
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
        .insert({
          nome: nomeEvento.trim(),
          data_evento: dataEvento,
          stagione_id,
          url: urlEvento || null,
          luogo: luogoEvento.trim() || null,
        })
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
      <div className="min-h-screen flex flex-col bg-bg">
        <NavBar />
        <div className="flex-1 flex items-center justify-center px-[20px] py-10">
          <div className="tg-card p-8 text-center max-w-[400px] w-full space-y-5">
            <div>
              <span className="tg-pill">Registrazione completata</span>
            </div>
            <div>
              <div className="font-display text-[56px] font-extrabold leading-none tracking-[-0.03em] text-primary tg-tabular">
                {successo}
              </div>
              <div className="text-[14px] text-text-muted mt-1.5">
                punti assegnati
              </div>
            </div>
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={resetForm}
                className="tg-btn-primary w-full min-h-[48px]"
              >
                Registra un altro evento
              </button>
              <button
                type="button"
                onClick={() => router.push('/')}
                className="tg-btn-secondary w-full min-h-[48px]"
              >
                Torna alla Home
              </button>
            </div>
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
      <div className="min-h-screen flex flex-col bg-bg">
        <NavBar />

        <div className="w-full px-[20px] lg:px-8 pt-[26px] pb-[18px]">
          <div className="max-w-[760px] mx-auto">
            <p className="text-[12px] font-medium text-text-muted mb-1">
              Nuova registrazione · Passaggio 1 di 2
            </p>
            <h1 className="font-display text-[32px] sm:text-[36px] font-semibold tracking-[-0.03em] text-primary leading-[1.05]">
              Registra evento
            </h1>
            <p className="text-[14px] text-text-muted mt-1.5">
              Cerca per nome o seleziona una data nel calendario
            </p>
          </div>
        </div>

        <main className="flex-1 px-[20px] lg:px-8 pb-14">
          <div className="max-w-[760px] mx-auto tg-card p-5 sm:p-6 space-y-[18px]">

            {/* Calendario */}
            <Calendario
              onDataSelezionata={onDataCalendario}
              dataSelezionata={dataFiltro}
            />

            {/* Search bar con autocomplete */}
            <div className="relative">
              <label htmlFor="cerca-evento-input" className="tg-label">
                Cerca evento per nome
              </label>
              <div className="flex gap-[10px]">
                <div className="relative flex-1">
                  <input
                    id="cerca-evento-input"
                    type="text"
                    value={queryRicerca}
                    onChange={(e) => onQueryChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { setMostraSuggerimenti(false); cercaConAI() }
                      if (e.key === 'Escape') setMostraSuggerimenti(false)
                    }}
                    onBlur={() => setTimeout(() => setMostraSuggerimenti(false), 150)}
                    onFocus={() => suggerimenti.length > 0 && setMostraSuggerimenti(true)}
                    placeholder="Es. Strade Bianche"
                    className="tg-input"
                    autoFocus
                  />
                  {/* Dropdown autocomplete dal DB */}
                  {mostraSuggerimenti && suggerimenti.length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-1.5 bg-surface border border-border-strong rounded-event shadow-subtle z-20 overflow-hidden divide-y divide-surface-2">
                      {suggerimenti.map((ev, i) => (
                        <div key={i} className="p-3.5">
                          <div className="text-[15px] font-semibold text-text leading-[1.3]">{ev.nome}</div>
                          <div className="text-[12px] text-text-muted mt-0.5 mb-2">
                            {ev.data && new Date(ev.data).toLocaleDateString('it-IT')}
                            {ev.luogo && ` · ${ev.luogo}`}
                          </div>
                          {ev.percorsi?.length > 0 ? (
                            <div className="space-y-1.5">
                              {ev.percorsi.map((p, j) => (
                                <button
                                  type="button"
                                  key={j}
                                  onMouseDown={() => selezionaEvento(ev, p)}
                                  className="w-full min-h-[44px] text-left flex items-center justify-between bg-bg hover:bg-surface-2 border border-border rounded-date px-3 py-2 tg-transition gap-2 cursor-pointer"
                                >
                                  <span className="text-[14px] font-medium text-text">{p.nome}</span>
                                  <span className="text-[12px] text-text-muted tg-tabular flex items-center gap-2 shrink-0">
                                    <span>{p.km} km</span>
                                    {p.dislivello != null && <span>+{p.dislivello} m</span>}
                                    {p.tipologia && (
                                      <span className="tg-pill bg-surface text-[11px] whitespace-nowrap">
                                        {p.tipologia}
                                      </span>
                                    )}
                                  </span>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onMouseDown={() => selezionaEvento(ev)}
                              className="inline-flex items-center min-h-[44px] text-[13px] font-semibold text-accent cursor-pointer"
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
                  type="button"
                  onClick={cercaConAI}
                  disabled={loadingRicerca || !queryRicerca.trim()}
                  className="tg-btn-primary px-5 min-h-[48px] whitespace-nowrap"
                >
                  {loadingRicerca ? '...' : 'Cerca'}
                </button>
              </div>
              {queryRicerca.length >= 2 && !mostraSuggerimenti && !loadingRicerca && risultatiRicerca.length === 0 && !erroreRicerca && (
                <p className="text-[12px] text-text-muted mt-2">
                  Premi <strong className="text-text">Cerca</strong> per cercare online con AI
                </p>
              )}
            </div>

            {/* Loading indicators */}
            {(loadingRicerca || loadingGiorno) && (
              <div className="space-y-2.5 py-2" aria-label="Ricerca in corso">
                <p className="text-center text-[13px] text-text-muted">
                  {loadingRicerca ? 'Ricerca in corso con AI...' : 'Caricamento eventi...'}
                </p>
                <div className="tg-skeleton h-20 w-full" />
              </div>
            )}

            {/* Error/empty */}
            {erroreRicerca && !loadingRicerca && (
              <p role="alert" className="text-[14px] text-accent font-medium bg-bg border border-accent rounded-input p-3.5">
                {erroreRicerca}
              </p>
            )}

            {/* Results */}
            {listaVisibile.length > 0 && (
              <div className="space-y-3">
                <h2 className="font-display text-[22px] font-semibold text-primary">
                  Risultati trovati
                </h2>
                <div className="space-y-[10px]">
                  {listaVisibile.map((ev, i) => (
                    <article
                      key={i}
                      className="border border-border bg-bg rounded-event overflow-hidden"
                    >
                      {ev.immagine_url && (
                        <img
                          src={ev.immagine_url}
                          alt={ev.nome}
                          className="w-full h-36 object-cover border-b border-border"
                          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                        />
                      )}
                      <div className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="text-[12px] font-medium text-accent flex flex-wrap gap-2 mb-0.5">
                              {ev.data && (
                                <span>
                                  {new Date(ev.data + 'T12:00:00').toLocaleDateString('it-IT')}
                                  {ev.data_fine && ` → ${new Date(ev.data_fine + 'T12:00:00').toLocaleDateString('it-IT')}`}
                                </span>
                              )}
                              {ev.luogo && <span className="text-text-muted">· {ev.luogo}</span>}
                            </div>
                            <h3 className="text-[15px] font-semibold text-text leading-[1.3]">
                              {ev.nome}
                            </h3>
                          </div>
                          <EventoMappaButton eventoNome={ev.nome} luogo={ev.luogo} />
                        </div>

                        {ev.percorsi?.length > 0 ? (
                          <div className="space-y-2">
                            <p className="text-[12px] text-text-muted">
                              Scegli il tuo percorso:
                            </p>
                            {ev.percorsi.map((p, j) => (
                              <button
                                type="button"
                                key={j}
                                onClick={() => selezionaEvento(ev, p)}
                                className="w-full min-h-[48px] text-left flex items-center justify-between bg-surface hover:bg-surface-2 border border-border rounded-date px-3.5 py-2.5 tg-transition cursor-pointer gap-3"
                              >
                                <span className="text-[14px] font-semibold text-text">{p.nome}</span>
                                <div className="flex flex-col items-end gap-1 shrink-0">
                                  <span className="text-[12px] text-text-muted tg-tabular flex gap-2">
                                    <span>{p.km} km</span>
                                    {p.dislivello != null && <span>+{p.dislivello} m</span>}
                                  </span>
                                  {p.tipologia && (
                                    <span className="tg-pill text-[11px] bg-bg whitespace-nowrap">
                                      {p.tipologia}
                                    </span>
                                  )}
                                </div>
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => selezionaEvento(ev)}
                              className="inline-flex items-center min-h-[44px] text-[13px] font-medium text-accent hover:text-primary tg-transition cursor-pointer"
                            >
                              Vedi tutti i percorsi nel form →
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => selezionaEvento(ev)}
                            className="tg-btn-secondary w-full"
                          >
                            Seleziona evento →
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {/* Manual fallback */}
            <div className="pt-3 border-t border-surface-2">
              <button
                type="button"
                onClick={vaiAlForm}
                className="tg-btn-secondary w-full sm:w-auto"
              >
                Inserisci manualmente →
              </button>
            </div>
          </div>
        </main>
      </div>
    )
  }

  // --- Form phase ---
  const anteprima = calcolaAnteprima()

  return (
    <div className="min-h-screen flex flex-col bg-bg">
      <NavBar />

      <div className="w-full px-[20px] lg:px-8 pt-[26px] pb-[18px]">
        <div className="max-w-[760px] mx-auto flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[12px] font-medium text-text-muted mb-1">
              Nuova registrazione · Passaggio 2 di 2
            </p>
            <h1 className="font-display text-[32px] sm:text-[36px] font-semibold tracking-[-0.03em] text-primary leading-[1.05]">
              Dettagli evento
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setFase('cerca')}
            className="tg-btn-secondary"
          >
            ← Torna alla ricerca
          </button>
        </div>
      </div>

      <main className="flex-1 px-[20px] lg:px-8 pb-14">
        <div className="max-w-[760px] mx-auto tg-card p-5 sm:p-6 space-y-[18px]">

          {errore && (
            <div role="alert" className="px-4 py-3 rounded-input border border-accent bg-bg text-[14px] font-medium text-accent">
              {errore}
            </div>
          )}

          {/* Nome evento */}
          <div>
            <label htmlFor="nome-evento-input" className="tg-label">Nome evento</label>
            <input
              id="nome-evento-input"
              type="text"
              value={nomeEvento}
              onChange={(e) => setNomeEvento(e.target.value)}
              placeholder="Es. Granfondo Pinarello"
              className="tg-input"
            />
          </div>

          {/* Data */}
          <div>
            <label htmlFor="data-evento-input" className="tg-label">Data evento</label>
            <input
              id="data-evento-input"
              type="date"
              value={dataEvento}
              onChange={(e) => setDataEvento(e.target.value)}
              className="tg-input tg-tabular"
            />
          </div>

          {/* Percorsi */}
          <div className="pt-4 border-t border-surface-2 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[22px] font-semibold text-primary leading-tight">
                  Percorsi disponibili
                </h2>
                <p className="text-[12px] text-text-muted mt-0.5">
                  Seleziona il percorso completato tramite il selettore a sinistra.
                </p>
              </div>
              <button
                type="button"
                onClick={aggiungiPercorso}
                className="tg-btn-secondary"
              >
                + Aggiungi percorso
              </button>
            </div>

            <div className="space-y-3">
              {percorsi.map((p, idx) => {
                const tip = getTipologia(p.tipologia_id)
                const isSelected = percorsoSelezionato === idx
                return (
                  <div
                    key={idx}
                    className={`rounded-event border p-4 tg-transition ${
                      isSelected
                        ? 'border-primary bg-surface-2/60'
                        : 'border-border bg-bg'
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-3">
                      <input
                        type="radio"
                        name="percorso-selezionato"
                        aria-label={`Seleziona percorso ${p.nome_percorso || idx + 1}`}
                        checked={isSelected}
                        onChange={() => setPercorsoSelezionato(idx)}
                        className="accent-primary w-5 h-5 shrink-0 cursor-pointer"
                      />
                      <input
                        type="text"
                        aria-label="Nome percorso"
                        value={p.nome_percorso}
                        onChange={(e) => aggiornaPercorso(idx, 'nome_percorso', e.target.value)}
                        placeholder="Nome percorso"
                        className="tg-input flex-1"
                      />
                      {percorsi.length > 1 && (
                        <button
                          type="button"
                          onClick={() => rimuoviPercorso(idx)}
                          className="min-h-[44px] px-2.5 rounded-input text-[13px] font-medium text-accent hover:bg-surface-2 tg-transition shrink-0 cursor-pointer"
                        >
                          Rimuovi
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-[10px] mb-3">
                      <div>
                        <label htmlFor={`percorso-km-${idx}`} className="tg-label">Distanza (km)</label>
                        <input
                          id={`percorso-km-${idx}`}
                          type="number"
                          value={p.km}
                          onChange={(e) => aggiornaPercorso(idx, 'km', e.target.value)}
                          placeholder="0"
                          min="0"
                          step="0.1"
                          className="tg-input font-display text-[20px] font-extrabold text-primary tg-tabular text-center"
                        />
                      </div>
                      <div>
                        <label htmlFor={`percorso-disl-${idx}`} className="tg-label">Dislivello (m)</label>
                        <input
                          id={`percorso-disl-${idx}`}
                          type="number"
                          value={p.dislivello_m}
                          onChange={(e) => aggiornaPercorso(idx, 'dislivello_m', e.target.value)}
                          placeholder="0"
                          min="0"
                          className="tg-input font-display text-[20px] font-extrabold text-primary tg-tabular text-center"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor={`percorso-tip-${idx}`} className="tg-label">Tipologia evento</label>
                      <select
                        id={`percorso-tip-${idx}`}
                        value={p.tipologia_id}
                        onChange={(e) => aggiornaPercorso(idx, 'tipologia_id', Number(e.target.value))}
                        className="tg-input"
                      >
                        <option value="">Tipologia evento...</option>
                        {tipologie.map((t) => (
                          <option key={t.id} value={t.id}>{t.nome}</option>
                        ))}
                      </select>
                    </div>

                    {tip && p.km && p.dislivello_m && (
                      <div className="mt-2.5 text-right font-display text-[15px] font-semibold tg-tabular text-accent">
                        {calcolaPunteggio(tip, parseFloat(p.km), parseInt(p.dislivello_m))} punti
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Completato */}
          <div className="pt-2 space-y-2.5">
            <span className="tg-label">Hai completato il percorso selezionato?</span>
            <div role="group" aria-label="Stato completamento" className="grid grid-cols-2 bg-surface-2 rounded-pill p-[3px]">
              <button
                type="button"
                aria-pressed={completato}
                onClick={() => setCompletato(true)}
                className={`min-h-[44px] rounded-pill text-[14px] tg-transition cursor-pointer ${
                  completato ? 'bg-primary text-on-primary font-semibold' : 'text-primary font-medium'
                }`}
              >
                Sì, completato
              </button>
              <button
                type="button"
                aria-pressed={!completato}
                onClick={() => setCompletato(false)}
                className={`min-h-[44px] rounded-pill text-[14px] tg-transition cursor-pointer ${
                  !completato ? 'bg-primary text-on-primary font-semibold' : 'text-primary font-medium'
                }`}
              >
                No, parziale
              </button>
            </div>
          </div>

          {!completato && (
            <div className="bg-surface-2 rounded-event p-4 space-y-3">
              <p className="text-[13px] font-medium text-text">
                Inserisci chilometri e dislivello effettivamente percorsi:
              </p>
              <div className="grid grid-cols-2 gap-[10px]">
                <div>
                  <label htmlFor="km-effettivi-input" className="tg-label">Km effettivi</label>
                  <input
                    id="km-effettivi-input"
                    type="number"
                    value={kmEffettivi}
                    onChange={(e) => setKmEffettivi(e.target.value)}
                    placeholder="0"
                    min="0"
                    step="0.1"
                    className="tg-input font-display text-[20px] font-extrabold text-primary tg-tabular text-center"
                  />
                </div>
                <div>
                  <label htmlFor="dislivello-eff-input" className="tg-label">Dislivello eff. (m)</label>
                  <input
                    id="dislivello-eff-input"
                    type="number"
                    value={dislivelloEff}
                    onChange={(e) => setDislivelloEff(e.target.value)}
                    placeholder="0"
                    min="0"
                    className="tg-input font-display text-[20px] font-extrabold text-primary tg-tabular text-center"
                  />
                </div>
              </div>
            </div>
          )}

          {anteprima !== null && (
            <div className="bg-surface-2 rounded-event px-5 py-4 flex items-baseline justify-between gap-3">
              <span className="text-[14px] font-medium text-text">
                Punteggio che verrà assegnato
              </span>
              <span className="font-display text-[30px] font-extrabold leading-none text-accent tg-tabular">
                {anteprima} <span className="text-[14px] font-medium text-text-muted">pt</span>
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={salva}
            disabled={loading}
            className="tg-btn-primary w-full min-h-[52px] text-[15px]"
          >
            {loading ? 'Salvataggio...' : 'Conferma e registra evento'}
          </button>
        </div>
      </main>
    </div>
  )
}
