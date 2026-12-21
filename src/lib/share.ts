/**
 * Shareable score cards and friend challenges, all made on the device.
 * - scoreCard() draws a PNG on a canvas (no server, works offline).
 * - shareCard() uses the system share sheet when it can share files, else downloads the PNG.
 * - challengeLink() builds a link that replays the same puzzle (same seed and level)
 *   and shows the sender's score to beat. Nothing is uploaded; the link carries it all.
 */

export interface CardData {
  title: string
  subtitle: string
  avatar: string
  name: string
  big: { value: string; label: string }
  bars: { label: string; value: number | null; color: string }[]
  footer: string
}

const W = 1080
const H = 1350

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export function drawCard(canvas: HTMLCanvasElement, d: CardData) {
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const g = ctx.createLinearGradient(0, 0, W, H)
  g.addColorStop(0, '#8B6CFF')
  g.addColorStop(1, '#3898FF')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  ctx.globalAlpha = 0.12
  ctx.font = '520px "BT Emoji", serif'
  ctx.fillText('🧠', 560, 1250)
  ctx.globalAlpha = 1

  const font = (w: number, s: number) => `${w} ${s}px Fredoka, Nunito, system-ui, sans-serif`
  ctx.fillStyle = '#fff'
  ctx.font = font(700, 54)
  ctx.fillText('Brain Gym', 80, 130)
  ctx.font = font(600, 34)
  ctx.globalAlpha = 0.85
  ctx.fillText(d.subtitle, 80, 185)
  ctx.globalAlpha = 1

  // Player
  ctx.font = '96px "BT Emoji", serif'
  ctx.fillText(d.avatar, 80, 330)
  ctx.font = font(700, 64)
  ctx.fillText(d.name, 210, 300)
  ctx.font = font(600, 36)
  ctx.globalAlpha = 0.9
  ctx.fillText(d.title, 210, 350)
  ctx.globalAlpha = 1

  // Panel
  ctx.fillStyle = '#ffffff'
  roundRect(ctx, 60, 420, W - 120, 760, 48)
  ctx.fill()
  ctx.fillStyle = '#20213A'
  ctx.font = font(700, 140)
  ctx.textAlign = 'center'
  ctx.fillText(d.big.value, W / 2, 590)
  ctx.font = font(700, 34)
  ctx.fillStyle = '#777A91'
  ctx.fillText(d.big.label.toUpperCase(), W / 2, 645)
  ctx.textAlign = 'left'

  const top = 710
  const rowH = Math.min(84, 420 / Math.max(1, d.bars.length))
  d.bars.forEach((b, i) => {
    const y = top + i * rowH
    ctx.fillStyle = '#20213A'
    ctx.font = font(700, 34)
    ctx.fillText(b.label, 120, y + 30)
    ctx.fillStyle = '#ECE8FF'
    roundRect(ctx, 400, y + 6, 460, 30, 15)
    ctx.fill()
    if (b.value !== null) {
      ctx.fillStyle = b.color
      roundRect(ctx, 400, y + 6, Math.max(30, (460 * Math.min(100, b.value)) / 100), 30, 15)
      ctx.fill()
    }
    ctx.fillStyle = '#20213A'
    ctx.textAlign = 'right'
    ctx.fillText(b.value === null ? '–' : String(b.value), 960, y + 32)
    ctx.textAlign = 'left'
  })

  ctx.fillStyle = '#fff'
  ctx.font = font(700, 40)
  ctx.textAlign = 'center'
  ctx.fillText(d.footer, W / 2, 1250)
  ctx.font = font(600, 26)
  ctx.globalAlpha = 0.8
  ctx.fillText('Game scores, not an IQ test.', W / 2, 1300)
  ctx.globalAlpha = 1
  ctx.textAlign = 'left'
}

export function cardBlob(d: CardData): Promise<Blob | null> {
  const c = document.createElement('canvas')
  drawCard(c, d)
  return new Promise((r) => c.toBlob((b) => r(b), 'image/png'))
}

export type ShareResult = 'shared' | 'downloaded' | 'copied' | 'cancelled' | 'failed'

/** Share a card image (system share sheet), falling back to a download. `text`/`url` go along when supported. */
export async function shareCard(d: CardData, text: string, url?: string): Promise<ShareResult> {
  const blob = await cardBlob(d)
  if (!blob) return 'failed'
  const file = new File([blob], 'brain-gym-card.png', { type: 'image/png' })
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  try {
    if (nav.share && nav.canShare?.({ files: [file] })) {
      await nav.share({ files: [file], text: url ? `${text} ${url}` : text })
      return 'shared'
    }
  } catch (e) {
    if ((e as DOMException)?.name === 'AbortError') return 'cancelled'
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'brain-gym-card.png'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  return 'downloaded'
}

/** Share a plain link (challenge), via the share sheet or the clipboard. */
export async function shareLink(text: string, url: string): Promise<ShareResult> {
  try {
    if (navigator.share) {
      await navigator.share({ text, url })
      return 'shared'
    }
  } catch (e) {
    if ((e as DOMException)?.name === 'AbortError') return 'cancelled'
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`)
    return 'copied'
  } catch {
    return 'failed'
  }
}

/** The public site, so a link made inside the phone apps or the games-site frame still opens for a friend. */
const PUBLIC_URL = 'https://brain-gym-six.vercel.app/'

export function appBase(): string {
  const { origin, pathname, protocol } = window.location
  return protocol.startsWith('http') && !origin.includes('localhost') ? `${origin}${pathname}` : PUBLIC_URL
}

export interface Challenge {
  seed: number
  level: number
  score: number
  by: string
}

/** Link that replays the same puzzle at the same level and shows the score to beat. */
export function challengeLink(gameId: string, c: Challenge): string {
  const q = new URLSearchParams({ level: String(c.level), seed: String(c.seed >>> 0), vs: String(Math.round(c.score)), by: c.by.slice(0, 20) })
  return `${appBase()}#/play/${gameId}?${q.toString()}`
}
