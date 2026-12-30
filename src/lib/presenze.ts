import { createSupabaseAdminClient } from '@/lib/supabase-admin'

const BUCKET_NAME = 'presenze-eventi'

export type PresenzaPartecipante = {
  atleta_id: string
  nome: string
  updated_at: string
}

export type MappaPresenze = Record<string, PresenzaPartecipante[]>

export function normalizzaEventoId(raw: string | number): string {
  return String(raw).trim().replace(/^ev-/i, '')
}

function filePathPerAnno(anno: number): string {
  return `stagione-${anno}.json`
}

async function ensureBucket() {
  const admin = createSupabaseAdminClient()
  const { data: buckets } = await admin.storage.listBuckets()
  const exists = (buckets ?? []).some((b) => b.name === BUCKET_NAME)
  if (!exists) {
    await admin.storage.createBucket(BUCKET_NAME, {
      public: false,
      fileSizeLimit: 1024 * 1024,
      allowedMimeTypes: ['application/json'],
    })
  }
  return admin
}

export async function leggiPresenze(anno: number): Promise<MappaPresenze> {
  const admin = await ensureBucket()
  const { data: blob, error } = await admin.storage
    .from(BUCKET_NAME)
    .download(filePathPerAnno(anno))

  if (error || !blob) return {}

  try {
    const text = await blob.text()
    const parsed = JSON.parse(text)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return parsed as MappaPresenze
  } catch {
    return {}
  }
}

export async function togglePresenzaEvento(
  anno: number,
  eventoIdRaw: string | number,
  atleta: { id: string; nome: string }
): Promise<{
  eventoId: string
  presente: boolean
  partecipanti: PresenzaPartecipante[]
}> {
  const eventoId = normalizzaEventoId(eventoIdRaw)
  const admin = await ensureBucket()
  const mappa = await leggiPresenze(anno)
  const listaAttuale = Array.isArray(mappa[eventoId]) ? [...mappa[eventoId]] : []

  const idx = listaAttuale.findIndex((p) => p.atleta_id === atleta.id)
  let presente: boolean
  if (idx >= 0) {
    listaAttuale.splice(idx, 1)
    presente = false
  } else {
    listaAttuale.push({
      atleta_id: atleta.id,
      nome: atleta.nome,
      updated_at: new Date().toISOString(),
    })
    listaAttuale.sort((a, b) => a.nome.localeCompare(b.nome, 'it'))
    presente = true
  }

  if (listaAttuale.length === 0) {
    delete mappa[eventoId]
  } else {
    mappa[eventoId] = listaAttuale
  }

  const { error } = await admin.storage
    .from(BUCKET_NAME)
    .upload(filePathPerAnno(anno), JSON.stringify(mappa, null, 2), {
      contentType: 'application/json',
      upsert: true,
    })

  if (error) {
    throw new Error(`Errore salvataggio presenza: ${error.message}`)
  }

  return {
    eventoId,
    presente,
    partecipanti: listaAttuale,
  }
}
