import { NextRequest } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { isAdmin } from '@/lib/is-admin'
import { ultimaDomenicaOttobre } from '@/lib/date-utils'
import {
  calcolaLivelliProgressivi,
  calcolaRiepilogoEventiDelMese,
  isEventoDelMese,
} from '@/lib/badge'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  const atletaIdCorrente = user?.user_metadata?.atleta_id ?? null
  const isMe = atletaIdCorrente === id
  const canSeeEvents = isMe || isAdmin(user)

  const annoParam = req.nextUrl.searchParams.get('anno')
  const { data: stagioni } = await supabase
    .from('stagioni')
    .select('id, anno, attiva')
    .order('anno', { ascending: false })

  const stagioneSelezionata = annoParam
    ? stagioni?.find((s) => String(s.anno) === annoParam)
    : stagioni?.find((s) => s.attiva) ?? stagioni?.[0]

  const anno = stagioneSelezionata?.anno ?? 2027
  const stagioneId = stagioneSelezionata?.id ?? 2
  const scadenza = ultimaDomenicaOttobre(anno)
  const scadenzaStr = scadenza.toISOString().split('T')[0]

  // 1. Dati atleta
  const { data: atletaList } = await supabase
    .from('atleti')
    .select('id, nome_cognome, categoria_corrente, numero_tessera, data_nascita')
    .filter('id', 'eq', id)
    .limit(1)

  const atleta = atletaList?.[0] ?? null
  if (!atleta) return Response.json({ error: 'Atleta non trovato' }, { status: 404 })

  // 2. Registrazioni dell'atleta nella stagione selezionata
  const { data: regs } = await supabase
    .from('registrazioni')
    .select('id, completato, km_effettivi, punti, percorso_id, stagione_id')
    .eq('atleta_id', id)
    .eq('stagione_id', stagioneId)
    .order('created_at', { ascending: false })

  // 3. Punti stagione selezionata
  const puntiTotali = (regs ?? []).reduce((acc, r: any) => acc + (r.punti ?? 0), 0)

  // 4. Posizione nella categoria + prossimo sorpasso / inseguitore
  const { data: atletiCategoria } = await supabase
    .from('atleti')
    .select('id, nome_cognome')
    .eq('categoria_corrente', atleta.categoria_corrente)
    .eq('attivo', true)
    .neq('id', id)

  const altriIds = (atletiCategoria ?? []).map((a: any) => a.id)

  const { data: regsAltri } = altriIds.length > 0
    ? await supabase
        .from('registrazioni')
        .select('atleta_id, punti')
        .in('atleta_id', altriIds)
        .eq('stagione_id', stagioneId)
    : { data: [] }

  const puntiAltri: Record<string, number> = {}
  for (const r of regsAltri ?? []) {
    const aid = r.atleta_id as string
    puntiAltri[aid] = (puntiAltri[aid] ?? 0) + (r.punti ?? 0)
  }

  const tuttiPuntiCategoria = [puntiTotali, ...Object.values(puntiAltri)]
  const calcolaPosizione = (pt: number) =>
    1 + tuttiPuntiCategoria.filter((p) => p > pt).length

  const posizione = calcolaPosizione(puntiTotali)

  const peers = (atletiCategoria ?? []).map((a: any) => ({
    id: a.id as string,
    nome: a.nome_cognome as string,
    punti: puntiAltri[a.id] ?? 0,
  }))

  const davanti = peers
    .filter((p) => p.punti > puntiTotali)
    .sort((a, b) => a.punti - b.punti || a.nome.localeCompare(b.nome, 'it'))

  const dietro = puntiTotali > 0
    ? peers
        .filter((p) => p.punti > 0 && p.punti < puntiTotali)
        .sort((a, b) => b.punti - a.punti || a.nome.localeCompare(b.nome, 'it'))
    : []

  const prossimoSorpasso = davanti[0]
    ? {
        id: davanti[0].id,
        nome: davanti[0].nome,
        punti: davanti[0].punti,
        posizione: calcolaPosizione(davanti[0].punti),
        puntiMancanti: davanti[0].punti - puntiTotali,
      }
    : null

  const inseguitore = dietro[0]
    ? {
        id: dietro[0].id,
        nome: dietro[0].nome,
        punti: dietro[0].punti,
        posizione: calcolaPosizione(dietro[0].punti),
        vantaggio: puntiTotali - dietro[0].punti,
      }
    : null

  const isLeader = puntiTotali > 0 && prossimoSorpasso === null

  const sogliaFinisher = atleta.categoria_corrente === 'AMATORI' ? 9000 : 4000
  const finisher = puntiTotali >= sogliaFinisher
  const progressione = Math.min(100, Math.round((puntiTotali / sogliaFinisher) * 100))
  const livelliProgressivi = calcolaLivelliProgressivi(puntiTotali, atleta.categoria_corrente)

  // 5. Dettagli percorsi dell'atleta (servono anche per calcolare i badge Evento del Mese)
  const percorsoIds = [...new Set((regs ?? []).map((r: any) => r.percorso_id).filter(Boolean))]
  const [
    { data: percorsiAnno },
    { data: eventiStagioneRaw },
  ] = await Promise.all([
    percorsoIds.length > 0
      ? supabase
          .from('percorsi')
          .select('id, nome_percorso, km, dislivello_m, evento_id, tipologia_id')
          .in('id', percorsoIds)
      : Promise.resolve({ data: [] as any[] }),
    supabase
      .from('eventi')
      .select('id, nome, data_evento, luogo, url, percorsi(tipologia_id)')
      .eq('stagione_id', stagioneId)
      .eq('attivo', true)
      .not('data_evento', 'is', null)
      .order('data_evento', { ascending: true }),
  ])

  const percorsoMap = Object.fromEntries((percorsiAnno ?? []).map((p: any) => [p.id, p]))
  const eventoIds = [...new Set((percorsiAnno ?? []).map((p: any) => p.evento_id).filter(Boolean))]
  const eventiCompletatiSet = new Set<number>(
    (regs ?? [])
      .map((r: any) => percorsoMap[r.percorso_id]?.evento_id)
      .filter((eid: any): eid is number => typeof eid === 'number')
  )

  const eventiDelMeseStagione = (eventiStagioneRaw ?? [])
    .filter((ev: any) => isEventoDelMese(ev))
    .map((ev: any) => ({
      id: ev.id as number,
      nome: ev.nome as string,
      data_evento: ev.data_evento as string,
      luogo: (ev.luogo as string | null) ?? null,
    }))

  const eventiDelMeseIds = new Set(eventiDelMeseStagione.map((e) => e.id))
  const eventiDelMese = calcolaRiepilogoEventiDelMese(eventiDelMeseStagione, eventiCompletatiSet)

  const eventoMap: Record<string, any> = {}
  if (canSeeEvents && eventoIds.length > 0) {
    const { data: evDettagli } = await supabase
      .from('eventi')
      .select('*')
      .in('id', eventoIds)
    for (const e of evDettagli ?? []) eventoMap[e.id] = e
  }

  // 8. Storico eventi (solo atleta o admin)
  const storicoEventi = canSeeEvents
    ? (regs ?? [])
        .map((r: any) => {
          const p = percorsoMap[r.percorso_id]
          const e = p ? eventoMap[p.evento_id] : null
          if (!e) return null
          return {
            data: e.data_evento,
            nome: e.nome,
            luogo: e.luogo ?? '',
            url: e.url ?? null,
            percorso: p.nome_percorso ?? '',
            tipologia: '',
            km: p.km ?? 0,
            dislivello_m: p.dislivello_m ?? 0,
            completato: r.completato,
            km_effettivi: r.km_effettivi,
            punti: r.punti ?? 0,
            eventoDelMese: eventiDelMeseIds.has(e.id) || isEventoDelMese({ ...e, percorsi: [p] }),
          }
        })
        .filter(Boolean)
        .sort((a: any, b: any) => (b.data ?? '').localeCompare(a.data ?? ''))
    : null

  return Response.json({
    atleta: {
      id: atleta.id,
      nome: atleta.nome_cognome,
      categoria: atleta.categoria_corrente,
      numero_tessera: atleta.numero_tessera ?? null,
      data_nascita: atleta.data_nascita ?? null,
    },
    anno,
    puntiTotali,
    posizione,
    prossimoSorpasso,
    inseguitore,
    isLeader,
    finisher,
    progressione,
    sogliaFinisher,
    livelliProgressivi,
    eventiDelMese,
    isMe,
    canSeeEvents,
    eventi: storicoEventi,
    scadenza: scadenzaStr,
  })
}
