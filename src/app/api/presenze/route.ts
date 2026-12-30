import { NextRequest } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { createSupabaseAdminClient } from '@/lib/supabase-admin'
import {
  leggiPresenze,
  normalizzaEventoId,
  togglePresenzaEvento,
} from '@/lib/presenze'

async function getAnnoStagioneAttiva(): Promise<number> {
  const admin = createSupabaseAdminClient()
  const { data } = await admin
    .from('stagioni')
    .select('anno')
    .eq('attiva', true)
    .single()
  return data?.anno ?? 2027
}

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient()
    const { data: { user } } = await supabase.auth.getUser()

    const anno = await getAnnoStagioneAttiva()
    const presenze = await leggiPresenze(anno)

    return Response.json({
      anno,
      presenze,
      currentAtletaId: (user?.user_metadata?.atleta_id as string | undefined) ?? null,
      currentAtletaNome: (user?.user_metadata?.atleta_nome as string | undefined) ?? null,
    })
  } catch (err) {
    console.error('GET /api/presenze error:', err)
    return Response.json({ error: 'Errore nel caricamento delle presenze' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const eventoId = normalizzaEventoId(body?.evento_id ?? '')
    if (!eventoId || !/^\d+$/.test(eventoId)) {
      return Response.json({ error: 'Evento non valido' }, { status: 400 })
    }

    const supabase = await createSupabaseServerClient()
    const { data: { user } } = await supabase.auth.getUser()

    const sessionAtletaId = (user?.user_metadata?.atleta_id as string | undefined) ?? null
    const bodyAtletaId = typeof body?.atleta_id === 'string' ? body.atleta_id.trim() : null
    const atletaId = sessionAtletaId || bodyAtletaId

    if (!atletaId) {
      return Response.json(
        { error: 'Accedi con Google o seleziona il tuo nome per segnare la presenza.' },
        { status: 401 }
      )
    }

    const admin = createSupabaseAdminClient()
    const { data: atleta } = await admin
      .from('atleti')
      .select('id, nome_cognome, attivo')
      .eq('id', atletaId)
      .eq('attivo', true)
      .maybeSingle()

    if (!atleta) {
      return Response.json({ error: 'Atleta non trovato o non attivo.' }, { status: 404 })
    }

    const anno = await getAnnoStagioneAttiva()
    const result = await togglePresenzaEvento(anno, eventoId, {
      id: atleta.id,
      nome: atleta.nome_cognome,
    })

    return Response.json({
      ok: true,
      evento_id: result.eventoId,
      presente: result.presente,
      partecipanti: result.partecipanti,
    })
  } catch (err) {
    console.error('POST /api/presenze error:', err)
    return Response.json({ error: 'Impossibile aggiornare la presenza.' }, { status: 500 })
  }
}
