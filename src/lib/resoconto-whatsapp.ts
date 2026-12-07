import { createSupabaseAdminClient } from '@/lib/supabase-admin'
import { calcolaLivelliProgressivi, isEventoDelMese } from '@/lib/badge'

const BUCKET_NAME = 'resoconti-whatsapp'
const PREFIX = 'digests'

export type ResocontoWhatsApp = {
  id: string
  created_at: string
  stagione: number
  settimana_iso: number
  origine: 'cron' | 'manuale'
  spunto?: string | null
  testo: string
  stats: {
    amatori_con_punti: number
    cicloturisti_con_punti: number
    registrazioni_14gg: number
    prossimi_eventi_14gg: number
  }
}

// ── ISO Week Helpers (settimane alterne: settimane ISO pari) ─────────────────

export function getIsoWeekNumber(date: Date = new Date()): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7)
}

export function isSettimanaResoconto(date: Date = new Date()): boolean {
  return getIsoWeekNumber(date) % 2 === 0
}

/** Restituisce la data ISO (YYYY-MM-DD) del prossimo martedì di generazione (settimana ISO pari) */
export function prossimoMartediResoconto(da: Date = new Date()): string {
  const cur = new Date(da.getFullYear(), da.getMonth(), da.getDate(), 12, 0, 0)
  // Avanza fino al prossimo martedì (getDay() === 2)
  const diff = (2 - cur.getDay() + 7) % 7
  cur.setDate(cur.getDate() + (diff === 0 ? 7 : diff))
  if (!isSettimanaResoconto(cur)) {
    cur.setDate(cur.getDate() + 7)
  }
  return cur.toISOString().split('T')[0]
}

// ── Storage Private Bucket Helpers ───────────────────────────────────────────

async function ensureBucket() {
  const admin = createSupabaseAdminClient()
  const { data: buckets } = await admin.storage.listBuckets()
  const exists = (buckets ?? []).some((b) => b.name === BUCKET_NAME)
  if (!exists) {
    await admin.storage.createBucket(BUCKET_NAME, {
      public: false,
      fileSizeLimit: 1024 * 512,
      allowedMimeTypes: ['application/json'],
    })
  }
  return admin
}

export async function listaResoconti(limit = 20): Promise<ResocontoWhatsApp[]> {
  const admin = await ensureBucket()
  const { data: files, error } = await admin.storage.from(BUCKET_NAME).list(PREFIX, {
    limit,
    sortBy: { column: 'name', order: 'desc' },
  })
  if (error || !files?.length) return []

  const jsonFiles = files.filter((f) => f.name.endsWith('.json'))
  const results = await Promise.all(
    jsonFiles.map(async (f) => {
      const { data: blob } = await admin.storage.from(BUCKET_NAME).download(`${PREFIX}/${f.name}`)
      if (!blob) return null
      try {
        const txt = await blob.text()
        return JSON.parse(txt) as ResocontoWhatsApp
      } catch {
        return null
      }
    })
  )

  return results
    .filter((r): r is ResocontoWhatsApp => r !== null)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export async function eliminaResoconto(id: string): Promise<boolean> {
  const admin = await ensureBucket()
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '')
  if (!safeId) return false
  const { error } = await admin.storage.from(BUCKET_NAME).remove([`${PREFIX}/${safeId}.json`])
  return !error
}

async function salvaResoconto(item: ResocontoWhatsApp) {
  const admin = await ensureBucket()
  const payload = JSON.stringify(item, null, 2)
  const { error } = await admin.storage
    .from(BUCKET_NAME)
    .upload(`${PREFIX}/${item.id}.json`, payload, {
      contentType: 'application/json',
      upsert: true,
    })
  if (error) {
    throw new Error(`Errore salvataggio resoconto: ${error.message}`)
  }
}

// ── Gemini Call ──────────────────────────────────────────────────────────────

async function geminiCall(googleKey: string, prompt: string, maxTentativi = 3): Promise<string> {
  let attesa = 2500
  for (let i = 0; i < maxTentativi; i++) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key=${googleKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.85,
            maxOutputTokens: 4096,
          },
        }),
        signal: AbortSignal.timeout(30000),
      }
    )
    if (res.status === 429) {
      if (i < maxTentativi - 1) await new Promise((r) => setTimeout(r, attesa))
      attesa *= 2
      continue
    }
    if (!res.ok) {
      const errText = await res.text().catch(() => '')
      throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 200)}`)
    }
    const data = await res.json()
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? ''
    if (text) return text
  }
  throw new Error('Gemini non ha restituito testo valido')
}

// ── Generazione Completa Resoconto ───────────────────────────────────────────

type ClassificaRow = {
  nome: string
  punti: number
  finisher: boolean
  eventi: number
  livelloNome: string | null
  prossimoNome: string | null
  puntiAlProssimo: number
}

export async function generaESalvaResoconto(
  origine: 'cron' | 'manuale',
  spunto?: string
): Promise<ResocontoWhatsApp> {
  const googleKey = process.env.GOOGLE_AI_API_KEY
  if (!googleKey) {
    throw new Error('GOOGLE_AI_API_KEY non configurata')
  }

  const admin = createSupabaseAdminClient()

  // 1. Stagione attiva
  const { data: stagioneAttiva } = await admin
    .from('stagioni')
    .select('id, anno')
    .eq('attiva', true)
    .single()

  const anno = stagioneAttiva?.anno ?? 2027
  const stagioneId = stagioneAttiva?.id ?? null

  const oggi = new Date()
  const oggiIso = oggi.toISOString().split('T')[0]
  const quattordiciGiorniFaIso = `${new Date(oggi.getTime() - 14 * 86400000).toISOString().split('T')[0]}T00:00:00Z`
  const traQuattordiciGiorni = new Date(oggi.getTime() + 14 * 86400000).toISOString().split('T')[0]

  // 2. Fetch atleti + registrazioni stagione + registrazioni recenti + prossimi eventi
  const [
    { data: atleti },
    { data: regsRecenti },
    { data: prossimiEventi },
  ] = await Promise.all([
    admin
      .from('atleti')
      .select(`
        id,
        nome_cognome,
        categoria_corrente,
        registrazioni (
          punti,
          stagione_id,
          created_at
        )
      `)
      .eq('attivo', true),

    admin
      .from('registrazioni')
      .select(`
        punti,
        km_effettivi,
        created_at,
        atleti ( nome_cognome, categoria_corrente ),
        percorsi ( nome_percorso, km, dislivello_m, tipologia_id, eventi ( nome, data_evento, url ) )
      `)
      .eq('stagione_id', stagioneId)
      .gte('created_at', quattordiciGiorniFaIso)
      .order('created_at', { ascending: false })
      .limit(30),

    admin
      .from('eventi')
      .select('nome, data_evento, luogo, url, percorsi ( tipologia_id )')
      .eq('attivo', true)
      .is('tipologia', null)
      .gte('data_evento', oggiIso)
      .order('data_evento', { ascending: true })
      .limit(25),
  ])

  const amatori: ClassificaRow[] = []
  const cicloturisti: ClassificaRow[] = []
  const nuoviLivelli14gg: string[] = []

  for (const a of atleti ?? []) {
    const regs = (a.registrazioni ?? []).filter((r: any) => !stagioneId || r.stagione_id === stagioneId)
    const punti = regs.reduce((sum: number, r: any) => sum + (r.punti ?? 0), 0)
    const puntiPrima = regs
      .filter((r: any) => !r.created_at || r.created_at < quattordiciGiorniFaIso)
      .reduce((sum: number, r: any) => sum + (r.punti ?? 0), 0)

    const progOra = calcolaLivelliProgressivi(punti, a.categoria_corrente)
    const progPrima = calcolaLivelliProgressivi(puntiPrima, a.categoria_corrente)

    if (
      progOra.livelloAttuale &&
      progOra.livelloAttuale.id !== progPrima.livelloAttuale?.id
    ) {
      nuoviLivelli14gg.push(
        `- ${a.nome_cognome} (${a.categoria_corrente}): sbloccato livello *${progOra.livelloAttuale.nome}* (${punti.toLocaleString('it-IT')} pt)`
      )
    }

    const row: ClassificaRow = {
      nome: a.nome_cognome,
      punti,
      finisher: a.categoria_corrente === 'AMATORI' ? punti >= 9000 : punti >= 4000,
      eventi: regs.length,
      livelloNome: progOra.livelloAttuale?.nome ?? null,
      prossimoNome: progOra.prossimoLivello?.nome ?? null,
      puntiAlProssimo: progOra.puntiAlProssimo,
    }
    if (a.categoria_corrente === 'AMATORI') amatori.push(row)
    else if (a.categoria_corrente === 'CICLOTURISTI') cicloturisti.push(row)
  }

  amatori.sort((a, b) => b.punti - a.punti || a.nome.localeCompare(b.nome))
  cicloturisti.sort((a, b) => b.punti - a.punti || a.nome.localeCompare(b.nome))

  const amatoriConPunti = amatori.filter((a) => a.punti > 0)
  const cicloturistiConPunti = cicloturisti.filter((a) => a.punti > 0)

  const formatClassifica = (lista: ClassificaRow[]) => {
    if (lista.length === 0) return 'Nessun atleta ancora a punti in questa stagione.'
    return lista
      .slice(0, 10)
      .map((a, i) => {
        const badgeInfo = a.livelloNome ? ` — badge ${a.livelloNome}` : ''
        const nextInfo = a.prossimoNome
          ? `, mancano ${a.puntiAlProssimo.toLocaleString('it-IT')} pt a ${a.prossimoNome}`
          : ', livello massimo raggiunto!'
        return `${i + 1}. ${a.nome}: ${a.punti.toLocaleString('it-IT')} pt (${a.eventi} eventi${badgeInfo}${nextInfo})`
      })
      .join('\n')
  }

  const badgeEventoMese14gg: string[] = []
  const recentiTesto = (regsRecenti ?? []).length > 0
    ? (regsRecenti ?? [])
        .slice(0, 14)
        .map((r: any) => {
          const atleta = r.atleti?.nome_cognome ?? 'Atleta'
          const cat = r.atleti?.categoria_corrente ?? ''
          const ev = r.percorsi?.eventi
          const evNome = ev?.nome ?? 'Evento'
          const km = r.km_effettivi ?? r.percorsi?.km ?? 0
          const isMese = isEventoDelMese({
            nome: ev?.nome,
            data_evento: ev?.data_evento,
            url: ev?.url,
            percorsi: r.percorsi ? [{ tipologia_id: r.percorsi.tipologia_id }] : [],
          })
          if (isMese) {
            badgeEventoMese14gg.push(`- ${atleta} (${cat}) a "${evNome}"`)
          }
          return `- ${atleta} (${cat}) a "${evNome}"${isMese ? ' [EVENTO DEL MESE]' : ''} (${km} km, +${r.punti} pt)`
        })
        .join('\n')
    : 'Nessuna nuova registrazione negli ultimi 14 giorni.'

  const eventiNei14gg = (prossimiEventi ?? []).filter((e: any) => e.data_evento <= traQuattordiciGiorni)
  const eventiDaMostrare = eventiNei14gg.length > 0 ? eventiNei14gg : (prossimiEventi ?? []).slice(0, 4)

  const formatDataBreve = (iso: string) =>
    new Date(iso + 'T12:00:00').toLocaleDateString('it-IT', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })

  const prossimiTesto = eventiDaMostrare.length > 0
    ? eventiDaMostrare
        .map((e: any) => {
          const tagMese = isEventoDelMese(e) ? ' [EVENTO DEL MESE]' : ''
          return `- ${formatDataBreve(e.data_evento)}: ${e.nome}${e.luogo ? ` (${e.luogo})` : ''}${tagMese}`
        })
        .join('\n')
    : 'Nessun evento in calendario al momento.'

  const prossimoEventoDelMese = (prossimiEventi ?? []).find((e: any) => isEventoDelMese(e)) ?? null
  const prossimoEventoDelMeseTesto = prossimoEventoDelMese
    ? `${formatDataBreve(prossimoEventoDelMese.data_evento)} — ${prossimoEventoDelMese.nome}${prossimoEventoDelMese.luogo ? ` (${prossimoEventoDelMese.luogo})` : ''}`
    : 'Nessun altro Evento del Mese in calendario per questa stagione.'

  const dataOggiIt = oggi.toLocaleDateString('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  const prompt = `Sei il cronista ufficiale del team ciclistico *BrontoloBike*.
Oggi è ${dataOggiIt} (Campionato Sociale ${anno}).
Scrivi un BREVE resoconto simpatico, spiritoso e motivante da incollare direttamente nel gruppo WhatsApp di BrontoloBike.

DATI REALI DEL CAMPIONATO ${anno}:

CLASSIFICA AMATORI (soglia Finisher: 9.000 pt — atleti a punti: ${amatoriConPunti.length}):
${formatClassifica(amatoriConPunti)}

CLASSIFICA CICLOTURISTI (soglia Finisher: 4.000 pt — atleti a punti: ${cicloturistiConPunti.length}):
${formatClassifica(cicloturistiConPunti)}

NUOVI BADGE PROGRESSIVI SBLOCCATI NEGLI ULTIMI 14 GIORNI (scala: In Sella → Bronzo 25% → Argento 50% → Oro 75% → Finisher 100% → Master 150% → Leggenda 200% → Fuoriclasse 250%):
${nuoviLivelli14gg.length > 0 ? nuoviLivelli14gg.slice(0, 12).join('\n') : 'Nessun nuovo livello sbloccato negli ultimi 14 giorni.'}

BADGE EVENTO DEL MESE CONQUISTATI NEGLI ULTIMI 14 GIORNI:
${badgeEventoMese14gg.length > 0 ? badgeEventoMese14gg.slice(0, 12).join('\n') : 'Nessun badge Evento del Mese registrato negli ultimi 14 giorni.'}

ATTIVITÀ DEGLI ULTIMI 14 GIORNI:
${recentiTesto}

PROSSIMI EVENTI IN CALENDARIO (prossimi 14 giorni):
${prossimiTesto}

PROSSIMO EVENTO DEL MESE IN ARRIVO (vale il badge mensile del club):
${prossimoEventoDelMeseTesto}
${spunto?.trim() ? `\nSPUNTO EXTRA RICHIESTO DALL'ADMIN DA INTEGRARE:\n${spunto.trim()}\n` : ''}
REGOLE DI STILE E FORMATTAZIONE WHATSAPP:
1. Usa SOLO formattazione nativa di WhatsApp: *testo* per il grassetto (un solo asterisco!), _testo_ per il corsivo. NON usare **doppi asterischi**, NON usare ### o sintassi Markdown.
2. Usa emoji ciclistiche/sportive con buon gusto (🚴‍♂️🔥⛰️🏆💪🎉🏅) per rendere il messaggio vivace ma leggibile.
3. Tono: brillante, amichevole, leggero, leggermente goliardico da gruppo di amici ciclisti, sempre inclusivo e motivante sia per i primi sia per chi insegue.
4. Struttura compatta (massimo 200-250 parole totali, perfetto da leggere sullo smartphone):
   - Saluto e battuta di apertura sul martedì del Campionato BrontoloBike
   - Breve focus *Amatori* e *Cicloturisti* (cita i primi, eventuali distacchi o chi è vicino al prossimo badge; se è ancora tutto fermo a zero, carica il gruppo per sbloccare il primo badge *In Sella*!)
   - Celebra esplicitamente i *nuovi badge progressivi* o *badge Evento del Mese* sbloccati negli ultimi 14 giorni (se presenti)
   - Annuncia il *prossimo Evento del Mese* in arrivo (o altri 1-2 eventi vicini) per stimolare la partecipazione di squadra
   - Chiusura motivante con promemoria di registrare le uscite sull'app BrontoloBike (https://brontolobike-app.vercel.app)
5. Non inventare MAI nomi, punti, badge o eventi non presenti nei dati sopra.
6. Restituisci SOLO il testo pronto del messaggio WhatsApp, senza introduzioni o commenti esterni.`

  const testo = await geminiCall(googleKey, prompt)

  // ID ordinabile cronologicamente in ordine decrescente sul bucket
  const ts = oggi.toISOString().replace(/[:.]/g, '-')
  const id = `${ts}_${origine}`

  const resoconto: ResocontoWhatsApp = {
    id,
    created_at: oggi.toISOString(),
    stagione: anno,
    settimana_iso: getIsoWeekNumber(oggi),
    origine,
    spunto: spunto?.trim() || null,
    testo,
    stats: {
      amatori_con_punti: amatoriConPunti.length,
      cicloturisti_con_punti: cicloturistiConPunti.length,
      registrazioni_14gg: (regsRecenti ?? []).length,
      prossimi_eventi_14gg: eventiNei14gg.length,
    },
  }

  await salvaResoconto(resoconto)
  return resoconto
}
