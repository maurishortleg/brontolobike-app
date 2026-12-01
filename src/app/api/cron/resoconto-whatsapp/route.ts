import { NextRequest } from 'next/server'
import {
  generaESalvaResoconto,
  getIsoWeekNumber,
  isSettimanaResoconto,
  listaResoconti,
} from '@/lib/resoconto-whatsapp'

export const maxDuration = 60

// GET /api/cron/resoconto-whatsapp
// Eseguito da Vercel Cron ogni martedì alle 08:00 UTC (09:00 CET / 10:00 CEST).
// Genera il resoconto WhatsApp solo nelle settimane ISO pari (settimane alterne),
// a meno che non venga passato ?force=1.
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  const cronSecret = process.env.CRON_SECRET
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return Response.json({ error: 'Non autorizzato' }, { status: 401 })
  }

  const oggi = new Date()
  const force = req.nextUrl.searchParams.get('force') === '1'
  const settimanaIso = getIsoWeekNumber(oggi)

  // Settimane alterne: esegue solo nelle settimane ISO pari
  if (!force && !isSettimanaResoconto(oggi)) {
    return Response.json({
      ok: true,
      eseguito: false,
      motivo: `Settimana ISO ${settimanaIso} (dispari) — salto per cadenza a settimane alterne.`,
    })
  }

  // Evita doppia generazione automatica nello stesso giorno
  if (!force) {
    const oggiIso = oggi.toISOString().split('T')[0]
    const esistenti = await listaResoconti(5)
    const giaFattoOggi = esistenti.some(
      (r) => r.origine === 'cron' && r.created_at.startsWith(oggiIso)
    )
    if (giaFattoOggi) {
      return Response.json({
        ok: true,
        eseguito: false,
        motivo: `Resoconto automatico già generato oggi (${oggiIso}).`,
      })
    }
  }

  try {
    const resoconto = await generaESalvaResoconto('cron')
    return Response.json({
      ok: true,
      eseguito: true,
      id: resoconto.id,
      settimana_iso: resoconto.settimana_iso,
      stats: resoconto.stats,
    })
  } catch (err: any) {
    return Response.json(
      { ok: false, error: err?.message ?? 'Errore generazione resoconto' },
      { status: 500 }
    )
  }
}
