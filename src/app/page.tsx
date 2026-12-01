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

  // Stagione attiva (es. 2027)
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

  // Voci di navigazione numerate Neo-Swiss — 02 sempre "Calendario eventi"
  const menuItems: { href: string; label: string; meta: string; accent?: 'olive' | 'violet' }[] = [
    { href: '/classifica', label: 'Classifica generale', meta: 'Ranking' },
    { href: '/calendario', label: 'Calendario eventi', meta: 'Mese' },
  ]
  if (user) {
    if (atletaId) {
      menuItems.push({ href: `/atleta/${atletaId}`, label: 'La mia scheda', meta: 'Profilo' })
    }
    menuItems.push({ href: '/miei-eventi', label: 'I miei eventi', meta: 'Storico' })
    if (!atletaId) {
      menuItems.push({ href: '/collega-profilo', label: 'Collega il tuo profilo atleta', meta: 'Richiesto', accent: 'violet' })
    }
    if (admin) {
      menuItems.push({ href: '/admin', label: 'Pannello amministrazione', meta: 'Admin', accent: 'olive' })
    }
  } else {
    menuItems.push({ href: '/login', label: 'Accedi o seleziona atleta', meta: 'Account' })
  }

  return (
    <main className="min-h-screen flex flex-col">
      {/* Hairline structural top bar: olive + violet + micro fluo yellow */}
      <div className="bb-stripe w-full h-[3px] shrink-0" />

      {/* ── Editorial Masthead ─────────────────────────────────────────── */}
      <header className="w-full relative overflow-hidden bg-[#FAF9F6] border-b border-[#DDD9CE]">
        {/* Sottile motivo topografico outdoor in filigrana */}
        <svg
          aria-hidden="true"
          viewBox="0 0 800 220"
          fill="none"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.07] text-[#4E5D3E]"
        >
          <path d="M-40 185 C 120 130, 210 195, 380 120 C 520 55, 640 140, 840 70" stroke="currentColor" strokeWidth="1.2" />
          <path d="M-40 160 C 140 95, 230 165, 400 88 C 540 24, 650 110, 840 42" stroke="#6D3B8E" strokeWidth="1" />
          <path d="M-40 208 C 130 165, 250 210, 420 155 C 570 105, 670 175, 840 118" stroke="currentColor" strokeWidth="1" />
        </svg>

        <div className="relative z-10 max-w-xl mx-auto px-4 sm:px-6 pt-6 pb-8">
          {/* Top coordinate / metadata bar */}
          <div className="flex items-center justify-between pb-4 mb-6 border-b border-[#E5E1D8]">
            <span className="bb-eyebrow flex items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#4E5D3E]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#6D3B8E]" />
              </span>
              BRONTOLOBIKE CYCLING CLUB
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-0.5 rounded-full bg-[#141512] text-[#FAF9F6]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4FF00]" />
              STAGIONE {annoStagione}
            </span>
          </div>

          {/* Editorial Title */}
          <h1 className="text-[40px] sm:text-[52px] font-semibold tracking-[-0.045em] leading-[0.94] text-[#141512] uppercase">
            Brontolo<span className="font-light text-[#4E5D3E]">Bike</span>
          </h1>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs sm:text-[13px] text-[#5C5E56] tracking-[-0.01em]">
              Campionato Sociale · Registro uscite, eventi &amp; classifiche
            </p>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8C8E85]">
              {listaConData.length} Eventi · {listaLiberi.length} Permanenti
            </span>
          </div>
        </div>
      </header>

      {/* ── Contenuto principale ───────────────────────────────────────── */}
      <div className="w-full max-w-xl mx-auto px-4 sm:px-6 py-7 pb-14 flex-1">

        {/* Primary CTA — dark obsidian with micro fluo yellow badge */}
        <Link
          href="/registra"
          className="bb-btn-primary w-full px-5 py-4 flex items-center justify-between text-xs sm:text-[13px] mb-5 shadow-xs"
        >
          <span className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] text-[#D4FF00]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4FF00]" />
              00
            </span>
            <span>Registra evento</span>
          </span>
          <span className="font-mono text-sm leading-none text-[#D4FF00]">→</span>
        </Link>

        {/* Swiss Index Menu — softer rounded card */}
        <nav aria-label="Menu principale" className="bb-card mb-4 divide-y divide-[#EAE6DD] overflow-hidden">
          {menuItems.map((item, idx) => (
            <Link
              key={item.href}
              href={item.href}
              className={`group flex items-center justify-between px-4 py-3.5 transition-colors ${
                item.accent === 'violet'
                  ? 'bg-[#F3EDF7]/75 hover:bg-[#F3EDF7]'
                  : item.accent === 'olive'
                  ? 'bg-[#EEF1EA]/75 hover:bg-[#EEF1EA]'
                  : 'hover:bg-[#FAF9F6]'
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="font-mono text-[11px] tabular-nums text-[#6D3B8E] font-medium w-5 shrink-0">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span
                  className={`text-[14px] font-medium tracking-[-0.01em] truncate ${
                    item.accent === 'violet'
                      ? 'text-[#6D3B8E]'
                      : item.accent === 'olive'
                      ? 'text-[#4E5D3E]'
                      : 'text-[#141512]'
                  }`}
                >
                  {item.label}
                </span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0 ml-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#8C8E85] hidden sm:inline">
                  {item.meta}
                </span>
                <span className="font-mono text-xs text-[#8C8E85] group-hover:text-[#4E5D3E] group-hover:translate-x-0.5 transition-all">
                  ↗
                </span>
              </div>
            </Link>
          ))}
        </nav>

        {/* Session bar */}
        {user && (
          <form action="/auth/logout" method="POST" className="flex items-center justify-between px-1 mb-8">
            <span className="font-mono text-[10px] tracking-[0.06em] text-[#8C8E85] truncate max-w-[75%]">
              {user.email}
            </span>
            <button
              type="submit"
              className="font-mono text-[10px] uppercase tracking-[0.14em] bb-btn-logout cursor-pointer"
            >
              Esci ×
            </button>
          </form>
        )}

        {/* ── Directory Eventi ─────────────────────────────────────────── */}
        <section className="mt-6">
          <div className="border-t-2 border-[#4E5D3E] pt-4">
            <HomeEventiList eventi={tuttiEventi} />
          </div>
        </section>

        {/* Colophon editoriale */}
        <footer className="mt-10 pt-5 border-t border-[#DDD9CE] flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em] text-[#8C8E85]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4E5D3E]" />
            BrontoloBike · {annoStagione}
          </span>
          <span>Road · Gravel · Randonnée</span>
        </footer>
      </div>
    </main>
  )
}
