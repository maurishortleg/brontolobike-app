import { NextRequest } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { isAdmin } from '@/lib/is-admin'
import {
  eliminaResoconto,
  generaESalvaResoconto,
  getIsoWeekNumber,
  listaResoconti,
  prossimoMartediResoconto,
} from '@/lib/resoconto-whatsapp'

export const maxDuration = 60

async function checkAdmin() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  return isAdmin(user)
}

// GET /api/admin/resoconto-whatsapp
export async function GET() {
  if (!(await checkAdmin())) {
    return Response.json({ error: 'Non autorizzato' }, { status: 403 })
  }

  try {
    const resoconti = await listaResoconti(20)
    const oggi = new Date()
    return Response.json({
      resoconti,
      prossimo_martedi: prossimoMartediResoconto(oggi),
      settimana_iso_corrente: getIsoWeekNumber(oggi),
    })
  } catch (err: any) {
    return Response.json(
      { error: err?.message ?? 'Errore caricamento resoconti' },
      { status: 500 }
    )
  }
}

// POST /api/admin/resoconto-whatsapp  { spunto?: string }
export async function POST(req: NextRequest) {
  if (!(await checkAdmin())) {
    return Response.json({ error: 'Non autorizzato' }, { status: 403 })
  }

  let spunto: string | undefined
  try {
    const body = await req.json()
    if (typeof body?.spunto === 'string') spunto = body.spunto
  } catch {
    // body vuoto opzionale
  }

  try {
    const resoconto = await generaESalvaResoconto('manuale', spunto)
    return Response.json({ ok: true, resoconto })
  } catch (err: any) {
    return Response.json(
      { error: err?.message ?? 'Errore generazione resoconto' },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/resoconto-whatsapp  { id: string }
export async function DELETE(req: NextRequest) {
  if (!(await checkAdmin())) {
    return Response.json({ error: 'Non autorizzato' }, { status: 403 })
  }

  const body = await req.json().catch(() => ({}))
  if (!body?.id || typeof body.id !== 'string') {
    return Response.json({ error: 'ID mancante' }, { status: 400 })
  }

  const ok = await eliminaResoconto(body.id)
  return Response.json({ ok })
}
