import { NextRequest } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { createSupabaseAdminClient } from '@/lib/supabase-admin'
import { isAdmin } from '@/lib/is-admin'

function normalizzaToken(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3)
}

function nomiCompatibili(googleName: string, email: string, atletaNome: string): boolean {
  const atletaTokens = normalizzaToken(atletaNome)
  if (atletaTokens.length === 0) return true

  const googleTokens = normalizzaToken(googleName)
  const emailLocal = (email.split('@')[0] ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

  if (googleTokens.length > 0) {
    const overlap = atletaTokens.some((at) =>
      googleTokens.some((gt) => gt === at || gt.includes(at) || at.includes(gt))
    )
    if (overlap) return true
  }

  if (emailLocal) {
    const emailMatch = atletaTokens.some((at) => at.length >= 4 && emailLocal.includes(at))
    if (emailMatch) return true
  }

  // Se non abbiamo un nome Google significativo, non segnaliamo falso mismatch
  if (googleTokens.length === 0) return true
  return false
}

export async function GET() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!isAdmin(user)) {
    return Response.json({ error: 'Non autorizzato' }, { status: 403 })
  }

  const admin = createSupabaseAdminClient()

  // Recupera tutti gli utenti Auth (paginati se necessario)
  const allUsers: any[] = []
  let page = 1
  const perPage = 200
  while (true) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage })
    if (error) {
      return Response.json({ error: error.message }, { status: 500 })
    }
    const batch = data?.users ?? []
    allUsers.push(...batch)
    if (batch.length < perPage) break
    page += 1
    if (page > 10) break
  }

  const { data: atletiRows, error: atletiErr } = await admin
    .from('atleti')
    .select('id, nome_cognome, categoria_corrente, attivo')
    .order('nome_cognome', { ascending: true })

  if (atletiErr) {
    return Response.json({ error: atletiErr.message }, { status: 500 })
  }

  const atletiMap = new Map(
    (atletiRows ?? []).map((a) => [a.id as string, a])
  )

  // Conta quanti account puntano allo stesso atleta_id
  const countPerAtleta = new Map<string, number>()
  for (const u of allUsers) {
    const aid = u.user_metadata?.atleta_id as string | undefined
    if (aid) {
      countPerAtleta.set(aid, (countPerAtleta.get(aid) ?? 0) + 1)
    }
  }

  const accounts = allUsers
    .map((u) => {
      const meta = u.user_metadata ?? {}
      const googleNome = (meta.full_name || meta.name || '') as string
      const email = (u.email || '') as string
      const atletaId = (meta.atleta_id as string | undefined) ?? null
      const atletaRecord = atletaId ? atletiMap.get(atletaId) ?? null : null
      const duplicato = Boolean(atletaId && (countPerAtleta.get(atletaId) ?? 0) > 1)

      let stato: 'ok' | 'scollegato' | 'inattivo' | 'mismatch' = 'ok'
      if (!atletaId) {
        stato = 'scollegato'
      } else if (!atletaRecord || !atletaRecord.attivo) {
        stato = 'inattivo'
      } else if (!nomiCompatibili(googleNome, email, atletaRecord.nome_cognome)) {
        stato = 'mismatch'
      }

      return {
        userId: u.id as string,
        email,
        googleNome,
        provider: (u.app_metadata?.provider as string | undefined) ?? 'email',
        atletaId,
        atletaNome: atletaRecord?.nome_cognome ?? (meta.atleta_nome as string | undefined) ?? null,
        atletaAttivo: atletaRecord?.attivo ?? null,
        atletaCategoria: atletaRecord?.categoria_corrente ?? null,
        stato,
        duplicato,
        lastSignInAt: (u.last_sign_in_at as string | undefined) ?? null,
        createdAt: (u.created_at as string | undefined) ?? null,
      }
    })
    .sort((a, b) => {
      // Prima anomalie / scollegati, poi più recenti
      const peso = (x: typeof a) =>
        x.stato === 'mismatch' || x.duplicato ? 0 : x.stato === 'inattivo' ? 1 : x.stato === 'scollegato' ? 2 : 3
      const diff = peso(a) - peso(b)
      if (diff !== 0) return diff
      return (b.lastSignInAt ?? b.createdAt ?? '').localeCompare(a.lastSignInAt ?? a.createdAt ?? '')
    })

  return Response.json({
    accounts,
    atleti: (atletiRows ?? []).map((a) => ({
      id: a.id,
      nome_cognome: a.nome_cognome,
      categoria_corrente: a.categoria_corrente,
      attivo: a.attivo,
    })),
  })
}

export async function PATCH(req: NextRequest) {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!isAdmin(user)) {
    return Response.json({ error: 'Non autorizzato' }, { status: 403 })
  }

  const body = await req.json().catch(() => ({}))
  const userId = typeof body?.userId === 'string' ? body.userId.trim() : ''
  const atletaId = typeof body?.atleta_id === 'string' && body.atleta_id.trim() ? body.atleta_id.trim() : null

  if (!userId) {
    return Response.json({ error: 'userId obbligatorio' }, { status: 400 })
  }

  const admin = createSupabaseAdminClient()

  const { data: existingData, error: fetchErr } = await admin.auth.admin.getUserById(userId)
  if (fetchErr || !existingData?.user) {
    return Response.json({ error: 'Account utente non trovato' }, { status: 404 })
  }

  let atletaNome: string | null = null
  if (atletaId) {
    const { data: atleta, error: atletaErr } = await admin
      .from('atleti')
      .select('id, nome_cognome')
      .eq('id', atletaId)
      .maybeSingle()

    if (atletaErr || !atleta) {
      return Response.json({ error: 'Atleta selezionato non trovato' }, { status: 404 })
    }
    atletaNome = atleta.nome_cognome
  }

  const nextMeta = {
    ...(existingData.user.user_metadata ?? {}),
    atleta_id: atletaId,
    atleta_nome: atletaNome,
  }

  const { error: updateErr } = await admin.auth.admin.updateUserById(userId, {
    user_metadata: nextMeta,
  })

  if (updateErr) {
    return Response.json({ error: updateErr.message }, { status: 500 })
  }

  return Response.json({
    ok: true,
    userId,
    atleta_id: atletaId,
    atleta_nome: atletaNome,
  })
}
