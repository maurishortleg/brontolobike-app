import { NextRequest } from 'next/server'
import { createClient } from '@supabase/supabase-js'

// GET /api/eventi-calendario?mese=YYYY-MM
// Restituisce i giorni del mese con eventi del catalogo + tipologia principale per i pallini colorati.
// Esclusi gli eventi senza data fissa (Brevetti Permanenti, Percorso con Credenziale).
export async function GET(req: NextRequest) {
  const mese = req.nextUrl.searchParams.get('mese')
  if (!mese) return Response.json({ giorni: [], tipologie: {} })

  const inizioMese = `${mese}-01`
  const fineDate = new Date(mese + '-01')
  fineDate.setMonth(fineDate.getMonth() + 1)
  fineDate.setDate(0)
  const fineMese = fineDate.toISOString().split('T')[0]

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const { data: eventi } = await supabase
    .from('eventi')
    .select('id, data_evento, data_fine, tipologia')
    .eq('attivo', true)
    .is('tipologia', null)
    .lte('data_evento', fineMese)
    .or(`data_fine.gte.${inizioMese},data_evento.gte.${inizioMese}`)

  if (!eventi?.length) return Response.json({ giorni: [], tipologie: {} })

  // Recupera la tipologia del primo percorso di ciascun evento (le tipologie sono sui percorsi)
  const eventoIds = eventi.map((e) => e.id)
  const { data: percorsiRows } = await supabase
    .from('percorsi')
    .select('evento_id, tipologie_evento(nome)')
    .in('evento_id', eventoIds)

  const tipologiaEventoMap: Record<number, string> = {}
  for (const p of percorsiRows ?? []) {
    const eid = p.evento_id as number
    const nomeTip = (p as any).tipologie_evento?.nome ?? ''
    if (nomeTip && !tipologiaEventoMap[eid]) {
      tipologiaEventoMap[eid] = nomeTip
    }
  }

  const tipologiePerGiorno: Record<string, string> = {}

  for (const ev of eventi) {
    const inizio = new Date(ev.data_evento)
    const fine = ev.data_fine ? new Date(ev.data_fine) : new Date(ev.data_evento)
    const cur = new Date(inizio)
    const tip = tipologiaEventoMap[ev.id] || ev.tipologia || ''
    while (cur <= fine) {
      const iso = cur.toISOString().split('T')[0]
      if (iso >= inizioMese && iso <= fineMese && !tipologiePerGiorno[iso]) {
        tipologiePerGiorno[iso] = tip
      }
      cur.setDate(cur.getDate() + 1)
    }
  }

  const giorni = Object.keys(tipologiePerGiorno)
  return Response.json({ giorni, tipologie: tipologiePerGiorno })
}
