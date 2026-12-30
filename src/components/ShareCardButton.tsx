'use client'

import { useEffect, useState } from 'react'

type ShareCardProps = {
  atletaNome: string
  categoriaLabel: string
  anno: number
  puntiTotali: number
  posizione: number
  livelloNome: string | null
  prossimoLivelloNome: string | null
  puntiAlProssimo: number
  progressioneProssimo: number
  eventiMeseCompletati: number
  eventiMeseTotale: number
  kmTotali?: number | null
  dislivelloTotale?: number | null
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  initialSize: number,
  minSize: number,
  fontWeight: number,
  fontFamily: string
): number {
  let size = initialSize
  while (size > minSize) {
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`
    if (ctx.measureText(text).width <= maxWidth) break
    size -= 2
  }
  return size
}

async function renderShareCardBlob(props: ShareCardProps): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready
  }

  const rootStyle = getComputedStyle(document.documentElement)
  const token = (name: string, fallback: string) =>
    rootStyle.getPropertyValue(name).trim() || fallback

  const colors = {
    bg: token('--bg', '#F3EFE6'),
    surface: token('--surface', '#FBF9F4'),
    surface2: token('--surface-2', '#E7E1D3'),
    border: token('--border', '#D9D2C1'),
    borderStrong: token('--border-strong', '#B9B3A3'),
    primary: token('--primary', '#3F4A2E'),
    onPrimary: token('--on-primary', '#F3EFE6'),
    onPrimaryMuted: token('--on-primary-muted', '#D3D6C4'),
    text: token('--text', '#2B3220'),
    textMuted: token('--text-muted', '#5A6150'),
    accent: token('--accent', '#A9471F'),
    onAccent: token('--on-accent', '#FFFFFF'),
    jerseyGreen: token('--jersey-green', '#66CC19'),
    jerseyLime: token('--jersey-lime', '#D8EE00'),
    jerseyOrange: token('--jersey-orange', '#FF9E00'),
  }

  const displayFont = `"Bricolage Grotesque", system-ui, -apple-system, sans-serif`
  const sansFont = `"DM Sans", system-ui, -apple-system, sans-serif`

  const W = 1080
  const H = 1350
  const PAD = 72
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas non supportato')

  // 1. Sfondo sabbia Terra Gravel
  ctx.fillStyle = colors.bg
  ctx.fillRect(0, 0, W, H)

  // 2. Fascia superiore 14px ispirata alla Maglia 2027 (3 segmenti netti)
  const segW = W / 3
  ctx.fillStyle = colors.jerseyGreen
  ctx.fillRect(0, 0, Math.ceil(segW), 14)
  ctx.fillStyle = colors.jerseyLime
  ctx.fillRect(Math.floor(segW), 0, Math.ceil(segW) + 1, 14)
  ctx.fillStyle = colors.jerseyOrange
  ctx.fillRect(Math.floor(segW * 2), 0, Math.ceil(segW) + 1, 14)

  // 3. Header: club + pill Stagione
  ctx.fillStyle = colors.textMuted
  ctx.font = `500 26px ${sansFont}`
  ctx.textBaseline = 'middle'
  ctx.fillText('Brontolobike Cycling Club', PAD, 90)

  const seasonLabel = `Stagione ${props.anno}`
  ctx.font = `600 24px ${sansFont}`
  const pillW = ctx.measureText(seasonLabel).width + 52
  const pillX = W - PAD - pillW
  drawRoundedRect(ctx, pillX, 66, pillW, 48, 24)
  ctx.fillStyle = colors.surface
  ctx.fill()
  ctx.strokeStyle = colors.borderStrong
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.fillStyle = colors.text
  ctx.fillText(seasonLabel, pillX + 26, 90)

  // 4. Logo Brontolobike
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = colors.primary
  ctx.font = `800 84px ${displayFont}`
  const w1 = ctx.measureText('Brontolo').width
  ctx.fillText('Brontolo', PAD, 204)
  ctx.font = `400 84px ${displayFont}`
  ctx.fillText('bike', PAD + w1, 204)

  ctx.fillStyle = colors.textMuted
  ctx.font = `400 26px ${sansFont}`
  ctx.fillText('Campionato Sociale · Traguardo stagionale', PAD, 248)

  // 5. Hero Card verde oliva
  const heroX = PAD
  const heroY = 300
  const heroW = W - PAD * 2
  const heroH = 490
  drawRoundedRect(ctx, heroX, heroY, heroW, heroH, 36)
  ctx.fillStyle = colors.primary
  ctx.fill()

  // Pill categoria + badge attuale dentro la hero card
  let badgeCursorX = heroX + 52
  const badgeY = heroY + 52
  const drawHeroPill = (label: string, bg: string, fg: string, border?: string) => {
    ctx.font = `600 24px ${sansFont}`
    const tw = ctx.measureText(label).width
    const pw = tw + 44
    drawRoundedRect(ctx, badgeCursorX, badgeY, pw, 48, 24)
    ctx.fillStyle = bg
    ctx.fill()
    if (border) {
      ctx.strokeStyle = border
      ctx.lineWidth = 2
      ctx.stroke()
    }
    ctx.fillStyle = fg
    ctx.textBaseline = 'middle'
    ctx.fillText(label, badgeCursorX + 22, badgeY + 24)
    badgeCursorX += pw + 16
  }

  drawHeroPill(props.categoriaLabel, 'rgba(243,239,230,0.14)', colors.onPrimary, 'rgba(243,239,230,0.28)')
  if (props.livelloNome) {
    drawHeroPill(props.livelloNome.toUpperCase(), colors.accent, colors.onAccent)
  }

  // Nome atleta
  ctx.textBaseline = 'alphabetic'
  const nameSize = fitText(ctx, props.atletaNome, heroW - 104, 62, 36, 700, displayFont)
  ctx.font = `700 ${nameSize}px ${displayFont}`
  ctx.fillStyle = colors.onPrimary
  ctx.fillText(props.atletaNome, heroX + 52, heroY + 190)

  // Divisore sottile nella hero card
  ctx.fillStyle = 'rgba(243,239,230,0.18)'
  ctx.fillRect(heroX + 52, heroY + 230, heroW - 104, 2)

  // Punti grandi + Posizione
  const puntiStr = props.puntiTotali.toLocaleString('it-IT')
  ctx.fillStyle = colors.onPrimary
  ctx.font = `800 132px ${displayFont}`
  ctx.fillText(puntiStr, heroX + 52, heroY + 382)

  ctx.fillStyle = colors.onPrimaryMuted
  ctx.font = `500 28px ${sansFont}`
  ctx.fillText(`punti nel campionato ${props.anno}`, heroX + 52, heroY + 432)

  // Badge #Posizione in alto a destra nella zona bassa hero
  const posStr = `#${props.posizione}`
  ctx.font = `800 68px ${displayFont}`
  const posW = Math.max(170, ctx.measureText(posStr).width + 64)
  const posX = heroX + heroW - 52 - posW
  const posY = heroY + 276
  drawRoundedRect(ctx, posX, posY, posW, 152, 26)
  ctx.fillStyle = colors.bg
  ctx.fill()

  ctx.fillStyle = colors.accent
  ctx.font = `800 68px ${displayFont}`
  ctx.textAlign = 'center'
  ctx.fillText(posStr, posX + posW / 2, posY + 86)

  ctx.fillStyle = colors.textMuted
  ctx.font = `600 22px ${sansFont}`
  ctx.fillText('CLASSIFICA', posX + posW / 2, posY + 124)
  ctx.textAlign = 'left'

  // 6. Griglia statistiche (2 o 3 box)
  const hasKm = typeof props.kmTotali === 'number' && props.kmTotali > 0
  const statsY = heroY + heroH + 34
  const statsH = 196
  const gap = 24
  const statsCards: Array<{ val: string; label: string }> = [
    {
      val: props.livelloNome ?? 'Inizio',
      label: 'LIVELLO ATTUALE',
    },
    {
      val: `${props.eventiMeseCompletati} / ${props.eventiMeseTotale}`,
      label: 'EVENTI DEL MESE',
    },
  ]
  if (hasKm) {
    statsCards.push({
      val: `${props.kmTotali!.toLocaleString('it-IT')} km`,
      label:
        props.dislivelloTotale && props.dislivelloTotale > 0
          ? `+${props.dislivelloTotale.toLocaleString('it-IT')} M D+`
          : 'DISTANZA TOTALE',
    })
  }

  const cardW = (heroW - gap * (statsCards.length - 1)) / statsCards.length
  statsCards.forEach((sc, idx) => {
    const cx = heroX + idx * (cardW + gap)
    drawRoundedRect(ctx, cx, statsY, cardW, statsH, 28)
    ctx.fillStyle = colors.surface
    ctx.fill()
    ctx.strokeStyle = colors.border
    ctx.lineWidth = 2
    ctx.stroke()

    const valSize = fitText(ctx, sc.val, cardW - 56, 48, 30, 800, displayFont)
    ctx.font = `800 ${valSize}px ${displayFont}`
    ctx.fillStyle = colors.primary
    ctx.fillText(sc.val, cx + 32, statsY + 98)

    ctx.font = `600 21px ${sansFont}`
    ctx.fillStyle = colors.textMuted
    ctx.fillText(sc.label, cx + 32, statsY + 148)
  })

  // 7. Box progressione verso prossimo livello
  const progY = statsY + statsH + 34
  const progH = 166
  drawRoundedRect(ctx, heroX, progY, heroW, progH, 28)
  ctx.fillStyle = colors.surface2
  ctx.fill()

  if (props.prossimoLivelloNome) {
    ctx.fillStyle = colors.text
    ctx.font = `600 26px ${sansFont}`
    ctx.fillText(`Prossimo livello: ${props.prossimoLivelloNome}`, heroX + 40, progY + 56)

    ctx.textAlign = 'right'
    ctx.fillStyle = colors.accent
    ctx.font = `700 26px ${displayFont}`
    ctx.fillText(
      `-${props.puntiAlProssimo.toLocaleString('it-IT')} pt`,
      heroX + heroW - 40,
      progY + 56
    )
    ctx.textAlign = 'left'

    // Barra progresso
    const barX = heroX + 40
    const barY = progY + 86
    const barW = heroW - 80
    const barH = 26
    drawRoundedRect(ctx, barX, barY, barW, barH, 13)
    ctx.fillStyle = colors.surface
    ctx.fill()

    const fillW = Math.max(barH, Math.round((barW * Math.min(100, Math.max(0, props.progressioneProssimo))) / 100))
    if (props.progressioneProssimo > 0) {
      drawRoundedRect(ctx, barX, barY, fillW, barH, 13)
      ctx.fillStyle = colors.primary
      ctx.fill()
    }

    ctx.fillStyle = colors.textMuted
    ctx.font = `500 22px ${sansFont}`
    ctx.fillText(`${props.progressioneProssimo}% completato`, barX, progY + 144)
  } else {
    ctx.fillStyle = colors.primary
    ctx.font = `700 34px ${displayFont}`
    ctx.fillText('Livello massimo raggiunto: Fuoriclasse', heroX + 40, progY + 86)
    ctx.fillStyle = colors.textMuted
    ctx.font = `500 24px ${sansFont}`
    ctx.fillText(`Stagione ${props.anno} · Brontolobike Cycling Club`, heroX + 40, progY + 128)
  }

  // 8. Footer pulito con micro-accento Maglia 2027
  const footY = H - 62
  ctx.fillStyle = colors.jerseyGreen
  ctx.fillRect(PAD, footY - 26, 22, 6)
  ctx.fillStyle = colors.jerseyLime
  ctx.fillRect(PAD + 26, footY - 26, 22, 6)
  ctx.fillStyle = colors.jerseyOrange
  ctx.fillRect(PAD + 52, footY - 26, 22, 6)

  ctx.fillStyle = colors.textMuted
  ctx.font = `500 24px ${sansFont}`
  ctx.fillText('brontolobike-app.vercel.app', PAD + 92, footY - 14)

  ctx.textAlign = 'right'
  ctx.fillText(`#Brontolobike${props.anno}`, W - PAD, footY - 14)
  ctx.textAlign = 'left'

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Impossibile generare immagine'))
    }, 'image/png')
  })
}

export default function ShareCardButton(props: ShareCardProps) {
  const [aperto, setAperto] = useState(false)
  const [generando, setGenerando] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [stato, setStato] = useState<string | null>(null)
  const [canWebShareFiles, setCanWebShareFiles] = useState(false)

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  function getFileName() {
    const slug = props.atletaNome
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    return `brontolobike-${slug || 'traguardo'}-${props.anno}.png`
  }

  async function apriAnteprima() {
    setAperto(true)
    setGenerando(true)
    setStato(null)
    try {
      const b = await renderShareCardBlob(props)
      setBlob(b)
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      const url = URL.createObjectURL(b)
      setPreviewUrl(url)

      const file = new File([b], getFileName(), { type: 'image/png' })
      const shareSupported =
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      setCanWebShareFiles(shareSupported)
    } catch {
      setStato('Errore durante la creazione della card.')
    } finally {
      setGenerando(false)
    }
  }

  function chiudi() {
    setAperto(false)
    setStato(null)
  }

  function scaricaPng() {
    if (!previewUrl) return
    const a = document.createElement('a')
    a.href = previewUrl
    a.download = getFileName()
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setStato('Immagine salvata sul dispositivo.')
  }

  async function condividiNativo() {
    if (!blob) return
    try {
      const file = new File([blob], getFileName(), { type: 'image/png' })
      await navigator.share({
        title: `Brontolobike ${props.anno} — ${props.atletaNome}`,
        text: `${props.atletaNome}: ${props.puntiTotali.toLocaleString('it-IT')} pt (#${props.posizione}) nel Campionato Sociale Brontolobike ${props.anno}`,
        files: [file],
      })
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        scaricaPng()
      }
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={apriAnteprima}
        className="tg-btn-secondary w-full gap-2"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="text-accent shrink-0">
          <circle cx="3.8" cy="8" r="2.2" fill="currentColor" />
          <circle cx="12.2" cy="3.4" r="2.2" fill="currentColor" />
          <circle cx="12.2" cy="12.6" r="2.2" fill="currentColor" />
          <path d="M5.6 7L10.4 4.4M5.6 9L10.4 11.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <span>Condividi sui Social o WhatsApp</span>
      </button>

      {aperto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-card-title"
          className="fixed inset-0 bg-backdrop z-50 flex items-center justify-center p-4"
          onClick={chiudi}
        >
          <div
            className="w-full max-w-[440px] bg-surface rounded-card border border-border p-5 space-y-4 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 id="share-card-title" className="font-display text-[20px] font-semibold text-primary leading-tight">
                  Card condivisibile
                </h2>
                <p className="text-[12px] text-text-muted mt-0.5">
                  Formato 4:5 pronto per WhatsApp e Instagram
                </p>
              </div>
              <button
                type="button"
                onClick={chiudi}
                aria-label="Chiudi anteprima card"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-input text-text-muted hover:bg-surface-2 hover:text-primary cursor-pointer"
              >
                <svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            {generando ? (
              <div className="tg-skeleton w-full aspect-[4/5] flex items-center justify-center text-[13px] text-text-muted">
                Generazione immagine...
              </div>
            ) : previewUrl ? (
              <div className="rounded-event overflow-hidden border border-border bg-bg">
                <img
                  src={previewUrl}
                  alt={`Card traguardo ${props.atletaNome} stagione ${props.anno}`}
                  className="w-full h-auto block"
                />
              </div>
            ) : null}

            {stato && (
              <p className="text-[12px] text-center text-primary font-medium">{stato}</p>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              {canWebShareFiles && (
                <button
                  type="button"
                  onClick={condividiNativo}
                  disabled={!blob}
                  className="tg-btn-primary flex-1"
                >
                  Condividi ora
                </button>
              )}
              <button
                type="button"
                onClick={scaricaPng}
                disabled={!previewUrl}
                className={canWebShareFiles ? 'tg-btn-secondary flex-1' : 'tg-btn-primary flex-1'}
              >
                Scarica PNG
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
