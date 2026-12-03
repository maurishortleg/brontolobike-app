import { createSupabaseServerClient } from '@/lib/supabase-server'
import { createClient } from '@supabase/supabase-js'
import { isAdmin } from '@/lib/is-admin'
import { TIPOLOGIE_LIBERE } from '@/lib/classifica-tipologia'
import Link from 'next/link'
import HomeEventiList, { type EventoUnificato } from './HomeEventiList'

export default async function HomePage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  const atletaId = user?.user_metadata?.atleta_id ?? null
  const admin = isAdmin(user)

  // ── Fetch eventi dalla tabella unificata in parallelo ────────────────────
  const anonClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const { data: stagioneAttiva } = await anonClient
    .from('stagioni')
    .select('id, anno')
    .eq('attiva', true)
    .single()
  const annoStagione = stagioneAttiva?.anno ?? 2027

  const [
    { data: eventiConData },
    { data: eventiLiberiRaw },
    { data: percorsiDb },
    { data: tipologieDb },
  ] = await Promise.all([
    anonClient
      .from('eventi')
      .select('id, nome, data_evento, data_fine, luogo, tipologia, url, immagine_url, attivo')
      .eq('attivo', true)
      .not('data_evento', 'is', null)
      .gte('data_evento', `${annoStagione}-01-01`)
      .is('tipologia', null)
      .order('data_evento', { ascending: true }),

    anonClient
      .from('eventi')
      .select('id, nome, data_evento, data_fine, luogo, tipologia, url, immagine_url, attivo')
      .eq('attivo', true)
      .in('tipologia', TIPOLOGIE_LIBERE)
      .order('nome', { ascending: true }),

    anonClient
      .from('percorsi')
      .select('id, evento_id, nome_percorso, km, dislivello_m, tipologia_id'),

    anonClient
      .from('tipologie_evento')
      .select('id, nome'),
  ])

  const tipologiaMap = Object.fromEntries((tipologieDb ?? []).map(t => [t.id, t.nome]))

  const percorsiPerEvento: Record<string, EventoUnificato['percorsi']> = {}
  for (const p of percorsiDb ?? []) {
    const eid = String(p.evento_id)
    if (!percorsiPerEvento[eid]) percorsiPerEvento[eid] = []
    percorsiPerEvento[eid].push({
      nome: p.nome_percorso ?? 'Percorso unico',
      km: p.km ?? null,
      dislivello: p.dislivello_m ?? null,
      tipologia: p.tipologia_id ? tipologiaMap[p.tipologia_id] : null,
    })
  }

  type RawEvento = {
    id: number; nome: string; data_evento: string | null; data_fine: string | null
    luogo: string | null; tipologia: string | null; url: string | null; immagine_url: string | null
  }

  const normalizza = (ev: RawEvento, isLibero = false): EventoUnificato => ({
    id: `ev-${ev.id}`,
    sorgente: 'ricercato' as const,
    nome: ev.nome,
    data: ev.data_evento,
    data_fine: ev.data_fine ?? null,
    luogo: ev.luogo ?? null,
    tipologia: ev.tipologia ?? null,
    url: ev.url ?? null,
    immagine_url: ev.immagine_url ?? null,
    isLibero,
    percorsi: percorsiPerEvento[String(ev.id)] ?? [],
  })

  const listaConData: EventoUnificato[] = (eventiConData ?? []).map(ev => normalizza(ev, false))
  const listaLiberi: EventoUnificato[]  = (eventiLiberiRaw ?? []).map(ev => normalizza(ev, true))

  const tuttiEventi: EventoUnificato[] = [
    ...listaConData.sort((a, b) => {
      if (!a.data && !b.data) return 0
      if (!a.data) return 1
      if (!b.data) return -1
      return a.data.localeCompare(b.data)
    }),
    ...listaLiberi,
  ]

  // Voci del menu principale
  const menuItems: { href: string; label: string; hint: string }[] = [
    { href: '/classifica', label: 'Classifica generale', hint: 'Ranking' },
    { href: '/calendario', label: 'Calendario eventi', hint: 'Mese' },
  ]
  if (user) {
    if (atletaId) {
      menuItems.push({ href: `/atleta/${atletaId}`, label: 'La mia scheda', hint: 'Profilo' })
    }
    menuItems.push({ href: '/miei-eventi', label: 'I miei eventi', hint: 'Storico' })
    if (!atletaId) {
      menuItems.push({ href: '/collega-profilo', label: 'Collega il tuo profilo atleta', hint: 'Richiesto' })
    }
    if (admin) {
      menuItems.push({ href: '/admin', label: 'Pannello amministrazione', hint: 'Admin' })
    }
  } else {
    menuItems.push({ href: '/login', label: 'Accedi o seleziona atleta', hint: 'Account' })
  }

  return (
    <main className="min-h-screen bg-bg">
      <div className="max-w-[1120px] mx-auto pt-[26px] px-[20px] lg:px-8 lg:pt-10 pb-14">

        {/* 1. Intestazione */}
        <header className="mb-[18px] lg:mb-8">
          <div className="flex items-center justify-between gap-3 mb-3">
            <span className="text-[12px] font-medium text-text-muted">
              Brontolobike Cycling Club
            </span>
            <span className="tg-pill shrink-0">
              Stagione {annoStagione}
            </span>
          </div>

          <h1 className="font-display text-[50px] leading-[0.95] tracking-[-0.035em] text-primary font-extrabold">
            Brontolo<span className="font-normal">bike</span>
          </h1>

          <p className="text-[14px] text-text-muted mt-2.5">
            Campionato Sociale · Registro uscite, eventi &amp; classifiche
          </p>
        </header>

        {/* Layout responsive: colonna singola mobile, 2 colonne bilanciate desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[18px] lg:gap-8 items-start">

          {/* Colonna sinistra (mobile: top) — CTA, Statistiche, Menu */}
          <div className="lg:col-span-5 space-y-[18px]">

            {/* 2. Pulsante "Registra evento" */}
            <Link
              href="/registra"
              className="w-full flex items-center justify-between gap-4 bg-primary hover:bg-primary-hover rounded-cta px-[20px] py-[18px] shadow-subtle tg-transition"
            >
              <div className="min-w-0">
                <div className="font-display text-[22px] font-semibold leading-tight text-on-primary">
                  Registra evento
                </div>
                <div className="text-[12px] text-on-primary-muted mt-0.5">
                  Aggiungi la tua uscita
                </div>
              </div>
              <span
                aria-hidden="true"
                className="w-[46px] h-[46px] rounded-pill bg-accent text-on-accent flex items-center justify-center shrink-0"
              >
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M10 4V16M4 10H16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                </svg>
              </span>
            </Link>

            {/* 3. Statistiche */}
            <section aria-label="Riepilogo stagione" className="grid grid-cols-2 gap-[10px]">
              <div className="bg-surface-2 rounded-event px-4 py-[14px]">
                <div className="font-display text-[30px] font-extrabold leading-none text-primary tg-tabular">
                  {listaConData.length}
                </div>
                <div className="text-[12px] text-text-muted mt-1.5">
                  eventi in stagione
                </div>
              </div>
              <div className="bg-surface-2 rounded-event px-4 py-[14px]">
                <div className="font-display text-[30px] font-extrabold leading-none text-primary tg-tabular">
                  {listaLiberi.length}
                </div>
                <div className="text-[12px] text-text-muted mt-1.5">
                  permanenti
                </div>
              </div>
            </section>

            {/* 4. Menu */}
            <nav
              aria-label="Menu principale"
              className="bg-surface rounded-card px-[18px] py-1 shadow-subtle divide-y divide-surface-2"
            >
              {menuItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="min-h-[52px] flex items-center justify-between gap-3 py-2 text-text hover:text-primary tg-transition"
                >
                  <span className="text-[15px] font-medium truncate">
                    {item.label}
                  </span>
                  <span className="inline-flex items-center gap-2 shrink-0">
                    <span className="text-[12px] text-text-muted">
                      {item.hint}
                    </span>
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="text-accent">
                      <path d="M3 8H13M9 4L13 8L9 12" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </Link>
              ))}
            </nav>

            {/* Session bar per utenti autenticati */}
            {user && (
              <form action="/auth/logout" method="POST" className="flex items-center justify-between gap-2 px-1">
                <span className="text-[12px] text-text-muted truncate">
                  {user.email}
                </span>
                <button
                  type="submit"
                  className="min-h-[44px] px-2 rounded-input text-[12px] font-medium text-text-muted hover:text-accent tg-transition cursor-pointer shrink-0"
                >
                  Esci
                </button>
              </form>
            )}
          </div>

          {/* Colonna destra (mobile: bottom) — Sezione Eventi */}
          <div className="lg:col-span-7">
            <HomeEventiList eventi={tuttiEventi} />
          </div>

        </div>
      </div>
    </main>
  )
}
