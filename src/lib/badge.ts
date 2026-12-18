export type CategoriaAtleta = 'AMATORI' | 'CICLOTURISTI' | string

export type LivelloBadgeId =
  | 'in_sella'
  | 'bronzo'
  | 'argento'
  | 'oro'
  | 'finisher'
  | 'master'
  | 'leggenda'
  | 'fuoriclasse'

export type LivelloBadge = {
  id: LivelloBadgeId
  nome: string
  /** Percentuale rispetto alla soglia Finisher (0 per "In Sella" = ≥ 1 pt) */
  percentuale: number
  sogliaPunti: number
  sbloccato: boolean
  /** Evidenziazione visiva (true da Finisher in su) */
  oltreFinisher: boolean
}

export type RiepilogoLivelli = {
  sogliaFinisher: number
  livelloAttuale: LivelloBadge | null
  prossimoLivello: LivelloBadge | null
  puntiAlProssimo: number
  /** Percentuale di avanzamento (0..100) dentro lo step corrente verso il prossimo livello */
  progressioneProssimo: number
  livelliSbloccati: LivelloBadge[]
  tuttiLivelli: LivelloBadge[]
}

const DEFINIZIONE_LIVELLI: Array<{
  id: LivelloBadgeId
  nome: string
  percentuale: number
  oltreFinisher: boolean
}> = [
  { id: 'in_sella',    nome: 'In Sella',    percentuale: 0,   oltreFinisher: false },
  { id: 'bronzo',      nome: 'Bronzo',      percentuale: 25,  oltreFinisher: false },
  { id: 'argento',     nome: 'Argento',     percentuale: 50,  oltreFinisher: false },
  { id: 'oro',         nome: 'Oro',         percentuale: 75,  oltreFinisher: false },
  { id: 'finisher',    nome: 'Finisher',    percentuale: 100, oltreFinisher: true },
  { id: 'master',      nome: 'Master',      percentuale: 150, oltreFinisher: true },
  { id: 'leggenda',    nome: 'Leggenda',    percentuale: 200, oltreFinisher: true },
  { id: 'fuoriclasse', nome: 'Fuoriclasse', percentuale: 250, oltreFinisher: true },
]

export function getSogliaFinisher(categoria: CategoriaAtleta): number {
  return categoria === 'AMATORI' ? 9000 : 4000
}

export function calcolaLivelliProgressivi(
  punti: number,
  categoria: CategoriaAtleta
): RiepilogoLivelli {
  const sogliaFinisher = getSogliaFinisher(categoria)
  const puntiSicuri = Math.max(0, Math.round(punti || 0))

  const tuttiLivelli: LivelloBadge[] = DEFINIZIONE_LIVELLI.map((def) => {
    const sogliaPunti =
      def.percentuale === 0
        ? 1
        : Math.round((sogliaFinisher * def.percentuale) / 100)
    return {
      id: def.id,
      nome: def.nome,
      percentuale: def.percentuale,
      sogliaPunti,
      sbloccato: puntiSicuri >= sogliaPunti,
      oltreFinisher: def.oltreFinisher,
    }
  })

  const livelliSbloccati = tuttiLivelli.filter((l) => l.sbloccato)
  const livelloAttuale =
    livelliSbloccati.length > 0
      ? livelliSbloccati[livelliSbloccati.length - 1]
      : null
  const prossimoLivello = tuttiLivelli.find((l) => !l.sbloccato) ?? null

  const puntiAlProssimo = prossimoLivello
    ? Math.max(0, prossimoLivello.sogliaPunti - puntiSicuri)
    : 0

  let progressioneProssimo = 100
  if (prossimoLivello) {
    const base = livelloAttuale ? livelloAttuale.sogliaPunti : 0
    const span = Math.max(1, prossimoLivello.sogliaPunti - base)
    progressioneProssimo = Math.min(
      100,
      Math.max(0, Math.round(((puntiSicuri - base) / span) * 100))
    )
  }

  return {
    sogliaFinisher,
    livelloAttuale,
    prossimoLivello,
    puntiAlProssimo,
    progressioneProssimo,
    livelliSbloccati,
    tuttiLivelli,
  }
}

// ── Evento del Mese ──────────────────────────────────────────────────────────

export const MESI_BREVI_IT = [
  'GEN', 'FEB', 'MAR', 'APR', 'MAG', 'GIU',
  'LUG', 'AGO', 'SET', 'OTT', 'NOV', 'DIC',
]

type EventoCandidatoMese = {
  nome?: string | null
  data_evento?: string | null
  data?: string | null
  url?: string | null
  evento_del_mese?: boolean | null
  percorsi?: Array<{
    tipologia_id?: number | null
    tipologia?: string | null
  }> | null
}

/**
 * Determina se un evento è un "Evento del Mese" del Campionato Sociale:
 * - Tutti gli eventi GRAvellAND (URL gravelland.it o percorso con tipologia GRAvellAND)
 * - Febbraio: Rando d'Inverno
 * - Giugno: Brontolo Bike Camp 2027 (Livigno)
 * - Luglio: 20mo anniversario Maglia Rosa
 * - Oppure flag esplicito `evento_del_mese === true`
 */
export function isEventoDelMese(evento: EventoCandidatoMese | null | undefined): boolean {
  if (!evento) return false
  if (evento.evento_del_mese === true) return true

  const url = (evento.url ?? '').toLowerCase()
  if (url.includes('gravelland')) return true

  const percorsi = evento.percorsi ?? []
  if (
    percorsi.some((p) => {
      if (p.tipologia_id === 12) return true
      const tip = (p.tipologia ?? '').toLowerCase()
      return tip.includes('gravelland') && !tip.includes('non di')
    })
  ) {
    return true
  }

  const dataStr = evento.data_evento ?? evento.data ?? ''
  const mese = dataStr.length >= 7 ? dataStr.slice(5, 7) : ''
  const nome = (evento.nome ?? '').toLowerCase()

  if (mese === '02' && /rando\s*d['’]inverno/i.test(nome)) return true
  if (mese === '06' && nome.includes('bike camp')) return true
  if (mese === '07' && nome.includes('maglia rosa')) return true

  return false
}

export type EventoDelMeseStato = {
  eventoId: number
  nome: string
  data: string
  meseNumero: number // 1..12
  meseSigla: string  // GEN, FEB...
  luogo: string | null
  completato: boolean
}

export type BadgeSquadraMese = {
  id: 'spirito_squadra' | 'colonna_club' | 'sempre_presente'
  nome: string
  soglia: number
  sbloccato: boolean
}

export type RiepilogoEventiDelMese = {
  eventi: EventoDelMeseStato[]
  completatiCount: number
  totaleCount: number
  badgeSquadra: BadgeSquadraMese[]
  badgeSquadraAttuale: BadgeSquadraMese | null
}

export function calcolaRiepilogoEventiDelMese(
  eventiDelMeseStagione: Array<{
    id: number
    nome: string
    data_evento: string
    luogo?: string | null
  }>,
  eventiCompletatiIds: Set<number>
): RiepilogoEventiDelMese {
  const ordinati = [...eventiDelMeseStagione].sort((a, b) =>
    a.data_evento.localeCompare(b.data_evento)
  )

  const eventi: EventoDelMeseStato[] = ordinati.map((ev) => {
    const meseNumero = parseInt(ev.data_evento.slice(5, 7), 10) || 1
    return {
      eventoId: ev.id,
      nome: ev.nome,
      data: ev.data_evento,
      meseNumero,
      meseSigla: MESI_BREVI_IT[meseNumero - 1] ?? '',
      luogo: ev.luogo ?? null,
      completato: eventiCompletatiIds.has(ev.id),
    }
  })

  const completatiCount = eventi.filter((e) => e.completato).length
  const totaleCount = eventi.length
  const sogliaTutti = Math.max(totaleCount, 8)

  const badgeSquadra: BadgeSquadraMese[] = [
    {
      id: 'spirito_squadra',
      nome: 'Spirito di Squadra',
      soglia: 3,
      sbloccato: completatiCount >= 3,
    },
    {
      id: 'colonna_club',
      nome: 'Colonna del Club',
      soglia: 6,
      sbloccato: completatiCount >= 6,
    },
    {
      id: 'sempre_presente',
      nome: 'Sempre Presente',
      soglia: totaleCount > 0 ? totaleCount : sogliaTutti,
      sbloccato: totaleCount > 0 && completatiCount >= totaleCount,
    },
  ]

  const sbloccati = badgeSquadra.filter((b) => b.sbloccato)
  const badgeSquadraAttuale =
    sbloccati.length > 0 ? sbloccati[sbloccati.length - 1] : null

  return {
    eventi,
    completatiCount,
    totaleCount,
    badgeSquadra,
    badgeSquadraAttuale,
  }
}
