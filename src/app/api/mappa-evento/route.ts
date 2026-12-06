import { NextRequest } from 'next/server'

type GeoResult = {
  lat: number
  lng: number
  citta: string
  dettaglio: string | null
  bbox: [number, number, number, number] // [south, north, west, east]
}

type NominatimAddress = {
  city?: string
  town?: string
  village?: string
  municipality?: string
  hamlet?: string
  county?: string
  state?: string
  country?: string
  'ISO3166-2-lvl6'?: string
}

type NominatimItem = {
  lat: string
  lon: string
  display_name: string
  addresstype?: string
  type?: string
  boundingbox?: [string, string, string, string]
  address?: NominatimAddress
}

const GEO_CACHE = new Map<string, { value: GeoResult | null; expiresAt: number }>()
const GEO_TTL_MS = 24 * 60 * 60 * 1000
const GEO_MAX_ENTRIES = 500

const SETTLEMENT_TYPES = new Set([
  'city',
  'town',
  'village',
  'municipality',
  'hamlet',
  'administrative',
  'borough',
  'suburb',
])

const USER_AGENT = 'BrontoloBikeApp/1.0 (campionato-sociale-ciclistico)'

function pulisciQueryLuogo(raw: string): string {
  return raw
    .trim()
    .replace(/\(([A-Za-z]{2})\)/g, ', $1')
    .replace(/\s+/g, ' ')
    .replace(/\s+,/g, ',')
    .replace(/,+/g, ',')
    .trim()
}

function costruisciEtichettaCitta(item: NominatimItem, fallback: string): { citta: string; dettaglio: string | null } {
  const addr = item.address ?? {}
  const base =
    addr.city ||
    addr.town ||
    addr.village ||
    addr.municipality ||
    addr.hamlet ||
    item.display_name.split(',')[0]?.trim() ||
    fallback

  // Estrai sigla provincia italiana se presente (es. "IT-MI" -> "MI")
  const isoProv = addr['ISO3166-2-lvl6']
  const siglaProv = isoProv && /^[A-Z]{2}-[A-Z]{2}$/.test(isoProv) ? isoProv.split('-')[1] : null

  const citta = siglaProv && !base.includes(`(${siglaProv})`) ? `${base} (${siglaProv})` : base

  const dettagliParts: string[] = []
  if (addr.state && addr.state !== base) dettagliParts.push(addr.state)
  if (addr.country && addr.country !== 'Italia') dettagliParts.push(addr.country)

  return {
    citta,
    dettaglio: dettagliParts.length > 0 ? dettagliParts.join(', ') : null,
  }
}

function normalizzaBbox(lat: number, lng: number, raw?: [string, string, string, string]): [number, number, number, number] {
  const MIN_SPAN = 0.045
  const MAX_SPAN = 0.18
  if (raw && raw.length === 4) {
    const s = parseFloat(raw[0])
    const n = parseFloat(raw[1])
    const w = parseFloat(raw[2])
    const e = parseFloat(raw[3])
    if ([s, n, w, e].every(Number.isFinite)) {
      const latSpan = Math.min(Math.max(n - s, MIN_SPAN), MAX_SPAN)
      const lngSpan = Math.min(Math.max(e - w, MIN_SPAN * 1.4), MAX_SPAN * 1.4)
      return [
        lat - latSpan / 2,
        lat + latSpan / 2,
        lng - lngSpan / 2,
        lng + lngSpan / 2,
      ]
    }
  }
  return [lat - 0.035, lat + 0.035, lng - 0.05, lng + 0.05]
}

async function queryNominatim(q: string, countryCodes?: string): Promise<NominatimItem[]> {
  const params = new URLSearchParams({
    q,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '5',
    'accept-language': 'it',
  })
  if (countryCodes) params.set('countrycodes', countryCodes)

  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(7000),
  })
  if (!res.ok) return []
  const data = await res.json()
  return Array.isArray(data) ? (data as NominatimItem[]) : []
}

async function geocodificaCitta(luogoRaw: string): Promise<GeoResult | null> {
  const key = luogoRaw.trim().toLowerCase()
  const now = Date.now()
  const cached = GEO_CACHE.get(key)
  if (cached && cached.expiresAt > now) {
    return cached.value
  }

  const cleaned = pulisciQueryLuogo(luogoRaw)
  const primoSegmento = luogoRaw.split(/[-–,/]/)[0]?.replace(/\([^)]*\)/g, '').trim() ?? ''

  const tentativi: Array<{ q: string; cc?: string }> = [
    { q: cleaned, cc: 'it,ch,fr,at,si,sm' },
  ]
  if (primoSegmento && primoSegmento.toLowerCase() !== cleaned.toLowerCase()) {
    tentativi.push({ q: primoSegmento, cc: 'it,ch,fr,at,si,sm' })
  }
  tentativi.push({ q: cleaned })

  let scelto: NominatimItem | null = null
  for (const t of tentativi) {
    try {
      const items = await queryNominatim(t.q, t.cc)
      if (items.length > 0) {
        scelto =
          items.find((it) => SETTLEMENT_TYPES.has(it.addresstype ?? '') || SETTLEMENT_TYPES.has(it.type ?? '')) ??
          items[0]
        break
      }
    } catch {
      // Prova il tentativo successivo
    }
  }

  let result: GeoResult | null = null
  if (scelto) {
    const lat = parseFloat(scelto.lat)
    const lng = parseFloat(scelto.lon)
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const { citta, dettaglio } = costruisciEtichettaCitta(scelto, luogoRaw.trim())
      result = {
        lat,
        lng,
        citta,
        dettaglio,
        bbox: normalizzaBbox(lat, lng, scelto.boundingbox),
      }
    }
  }

  if (GEO_CACHE.size >= GEO_MAX_ENTRIES) {
    const firstKey = GEO_CACHE.keys().next().value
    if (firstKey) GEO_CACHE.delete(firstKey)
  }
  GEO_CACHE.set(key, { value: result, expiresAt: now + GEO_TTL_MS })
  return result
}

async function calcolaPercorsoAuto(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
): Promise<{ distanzaKm: number; durataMinuti: number } | null> {
  const coords = `${fromLng},${fromLat};${toLng},${toLat}`
  const endpoints = [
    `https://router.project-osrm.org/route/v1/driving/${coords}?overview=false`,
    `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coords}?overview=false`,
  ]

  for (const url of endpoints) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(6500),
      })
      if (!res.ok) continue
      const data = await res.json()
      const route = data?.routes?.[0]
      if (route && typeof route.distance === 'number' && typeof route.duration === 'number') {
        const kmRaw = route.distance / 1000
        const distanzaKm = kmRaw < 100 ? Math.round(kmRaw * 10) / 10 : Math.round(kmRaw)
        const durataMinuti = Math.max(1, Math.round(route.duration / 60))
        return { distanzaKm, durataMinuti }
      }
    } catch {
      // Passa al server di backup
    }
  }
  return null
}

// GET /api/mappa-evento?luogo=...&fromLat=...&fromLng=...
export async function GET(req: NextRequest) {
  const luogo = req.nextUrl.searchParams.get('luogo')?.trim() ?? ''
  if (!luogo) {
    return Response.json({ error: 'Città evento non indicata' }, { status: 400 })
  }

  const geo = await geocodificaCitta(luogo)
  if (!geo) {
    return Response.json(
      { error: 'Impossibile localizzare la città indicata sulla mappa', luogo },
      { status: 404 },
    )
  }

  const fromLatParam = req.nextUrl.searchParams.get('fromLat')
  const fromLngParam = req.nextUrl.searchParams.get('fromLng')

  let percorsoAuto: { distanzaKm: number; durataMinuti: number } | null = null
  let errorePercorso = false

  if (fromLatParam !== null && fromLngParam !== null) {
    const fromLat = parseFloat(fromLatParam)
    const fromLng = parseFloat(fromLngParam)
    if (
      Number.isFinite(fromLat) &&
      Number.isFinite(fromLng) &&
      fromLat >= -90 &&
      fromLat <= 90 &&
      fromLng >= -180 &&
      fromLng <= 180
    ) {
      percorsoAuto = await calcolaPercorsoAuto(fromLat, fromLng, geo.lat, geo.lng)
      if (!percorsoAuto) errorePercorso = true
    }
  }

  return Response.json({
    citta: geo.citta,
    dettaglio: geo.dettaglio,
    luogoOriginale: luogo,
    lat: geo.lat,
    lng: geo.lng,
    bbox: geo.bbox,
    percorsoAuto,
    errorePercorso,
  })
}
