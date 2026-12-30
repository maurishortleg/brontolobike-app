export type EventoPerIcs = {
  id: string
  nome: string
  data: string | null
  data_fine?: string | null
  luogo?: string | null
  url?: string | null
  percorsi?: Array<{
    nome?: string | null
    km?: number | null
    dislivello?: number | null
    tipologia?: string | null
  }>
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\n|\r/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
}

function toIcsDate(isoDate: string): string {
  return isoDate.replace(/-/g, '')
}

function addOneDayIso(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + 1))
  const yy = dt.getUTCFullYear()
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(dt.getUTCDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

function formatUtcStamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  )
}

function foldIcsLine(line: string): string {
  // RFC 5545 consiglia massimo 75 ottetti per riga
  if (line.length <= 72) return line
  const chunks: string[] = []
  let idx = 0
  chunks.push(line.slice(0, 72))
  idx = 72
  while (idx < line.length) {
    chunks.push(' ' + line.slice(idx, idx + 71))
    idx += 71
  }
  return chunks.join('\r\n')
}

export function generaIcsEvento(evento: EventoPerIcs): string | null {
  if (!evento.data || !/^\d{4}-\d{2}-\d{2}$/.test(evento.data)) return null

  const startIso = evento.data
  const endInclusiveIso =
    evento.data_fine && /^\d{4}-\d{2}-\d{2}$/.test(evento.data_fine) && evento.data_fine >= startIso
      ? evento.data_fine
      : startIso
  const endExclusiveIso = addOneDayIso(endInclusiveIso)

  const safeId = String(evento.id).replace(/[^a-zA-Z0-9_-]/g, '') || 'evento'

  const descParts: string[] = ['Campionato Sociale Brontolobike']
  if (evento.percorsi && evento.percorsi.length > 0) {
    const listaPercorsi = evento.percorsi
      .map((p) => {
        const pezzi = [
          p.nome && p.nome !== 'Unico' ? p.nome : 'Percorso unico',
          p.km != null && Number(p.km) > 0 ? `${p.km} km` : null,
          p.dislivello != null && Number(p.dislivello) > 0 ? `+${p.dislivello} m` : null,
        ].filter(Boolean)
        return `- ${pezzi.join(' · ')}`
      })
      .join('\n')
    descParts.push(`Percorsi:\n${listaPercorsi}`)
  }
  if (evento.url) {
    descParts.push(`Info: ${evento.url}`)
  }

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Brontolobike//Campionato Sociale//IT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:brontolobike-${safeId}-${toIcsDate(startIso)}@brontolobike-app.vercel.app`,
    `DTSTAMP:${formatUtcStamp()}`,
    `DTSTART;VALUE=DATE:${toIcsDate(startIso)}`,
    `DTEND;VALUE=DATE:${toIcsDate(endExclusiveIso)}`,
    `SUMMARY:${escapeIcsText(evento.nome)}`,
  ]

  if (evento.luogo) {
    lines.push(`LOCATION:${escapeIcsText(evento.luogo)}`)
  }
  lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n\n'))}`)
  if (evento.url && /^https?:\/\//i.test(evento.url)) {
    lines.push(`URL:${evento.url}`)
  }

  lines.push('END:VEVENT', 'END:VCALENDAR')

  return lines.map(foldIcsLine).join('\r\n') + '\r\n'
}

export function generaUrlGoogleCalendar(evento: EventoPerIcs): string | null {
  if (!evento.data || !/^\d{4}-\d{2}-\d{2}$/.test(evento.data)) return null

  const startIso = evento.data
  const endInclusiveIso =
    evento.data_fine && /^\d{4}-\d{2}-\d{2}$/.test(evento.data_fine) && evento.data_fine >= startIso
      ? evento.data_fine
      : startIso
  const endExclusiveIso = addOneDayIso(endInclusiveIso)

  const descParts: string[] = ['Campionato Sociale Brontolobike']
  if (evento.percorsi && evento.percorsi.length > 0) {
    const listaPercorsi = evento.percorsi
      .map((p) => {
        const pezzi = [
          p.nome && p.nome !== 'Unico' ? p.nome : 'Percorso unico',
          p.km != null && Number(p.km) > 0 ? `${p.km} km` : null,
          p.dislivello != null && Number(p.dislivello) > 0 ? `+${p.dislivello} m` : null,
        ].filter(Boolean)
        return `- ${pezzi.join(' · ')}`
      })
      .join('\n')
    descParts.push(`Percorsi:\n${listaPercorsi}`)
  }
  if (evento.url) {
    descParts.push(`Info: ${evento.url}`)
  }

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: evento.nome,
    dates: `${toIcsDate(startIso)}/${toIcsDate(endExclusiveIso)}`,
    details: descParts.join('\n\n'),
  })
  if (evento.luogo) {
    params.set('location', evento.luogo)
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

export function scaricaIcsEvento(evento: EventoPerIcs): void {
  const contenuto = generaIcsEvento(evento)
  if (!contenuto) return

  const slug = evento.nome
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)

  const filename = `${slug || 'evento-brontolobike'}-${evento.data}.ics`
  const blob = new Blob([contenuto], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
