import type { GameResult, ProgressState } from '../types'
import { dateKey } from './dates'
import { statsOf } from './ranks'

/**
 * "Everyone" leaderboards on the shared Baniantree boards (games.baniantreee.com; boards are defined
 * in that site's src/data/boards.json, data in Firestore bt_scores/{board}/{period}/{uid}):
 *   brain-xp        XP earned today, this week (Monday start) and in all (cap 10,000,000)
 *   brain-score     best brain score, 1–100 (all time)
 *   brain-reaction  fastest tap in Reaction Test, 100–5,000 ms, lower is better (today, week, all time)
 * Scores go through the Baniantree SDK (index.html loads it async as #btsdk): inside the games site
 * they post to the player's Baniantree account; on Brain Gym's own site the SDK signs in a guest for
 * this browser (so every local profile on this browser shares that guest's entries, best kept).
 * Offline the SDK keeps this device's bests and the screen says so. Nothing here ever blocks a game.
 */

export type Period = 'day' | 'week' | 'all'
export interface BoardInfo {
  id: string
  label: string
  sub: string
  unit: string
  dir: 'asc' | 'desc'
  min: number
  max: number
  periods: Period[]
}

/** Same ids and caps as boards.json on the games site. */
export const BOARDS: BoardInfo[] = [
  { id: 'brain-xp', label: 'XP', sub: 'XP earned from games. Weeks start on Monday.', unit: 'XP', dir: 'desc', min: 1, max: 10_000_000, periods: ['day', 'week', 'all'] },
  {
    id: 'brain-score',
    label: 'Brain score',
    sub: 'Best brain score (out of 100): your average across the skills. A game-performance number, not an IQ test.',
    unit: 'pts',
    dir: 'desc',
    min: 1,
    max: 100,
    periods: ['all'],
  },
  { id: 'brain-reaction', label: 'Reaction time', sub: 'Fastest tap in Reaction Test. Lower is better.', unit: 'ms', dir: 'asc', min: 100, max: 5000, periods: ['day', 'week', 'all'] },
]
export const BOARD_BY_ID: Record<string, BoardInfo> = Object.fromEntries(BOARDS.map((b) => [b.id, b]))
export const PERIOD_LABEL: Record<Period, string> = { day: 'Today', week: 'This week', all: 'All time' }
export const REACTION_GAME = 'reaction-test'

export interface Post {
  board: string
  value: number
  opts?: { periods?: Period[] }
}

const fits = (b: BoardInfo, v: number) => Number.isInteger(v) && v >= b.min && v <= b.max

/** XP earned on a local calendar day (from the round history). */
export function dayXp(p: ProgressState, now = new Date()): number {
  const k = dateKey(now)
  return p.history.filter((r) => dateKey(r.at) === k).reduce((a, r) => a + (r.xp | 0), 0)
}

/** What a profile's numbers post: total XP to all time, this week's XP to the week, today's to the day, and brain score. */
export function progressPosts(p: ProgressState, now = new Date()): Post[] {
  const s = statsOf(p, now)
  const xp = BOARD_BY_ID['brain-xp'],
    score = BOARD_BY_ID['brain-score']
  const out: Post[] = []
  if (fits(xp, s.xp)) out.push({ board: 'brain-xp', value: s.xp, opts: { periods: ['all'] } })
  if (fits(xp, s.weekXp)) out.push({ board: 'brain-xp', value: s.weekXp, opts: { periods: ['week'] } })
  const today = dayXp(p, now)
  if (fits(xp, today)) out.push({ board: 'brain-xp', value: today, opts: { periods: ['day'] } })
  if (fits(score, s.brain)) out.push({ board: 'brain-score', value: s.brain })
  return out
}

/** A finished round: only Reaction Test posts its fastest tap (the fit test never comes through here). */
export function roundPosts(r: Pick<GameResult, 'gameId' | 'bestReactionMs'>): Post[] {
  const b = BOARD_BY_ID['brain-reaction']
  const v = Math.round(r.bestReactionMs ?? NaN)
  return r.gameId === REACTION_GAME && fits(b, v) ? [{ board: b.id, value: v }] : []
}

export function formatValue(board: string, v: number): string {
  const b = BOARD_BY_ID[board]
  return `${v.toLocaleString()} ${b ? b.unit : ''}`.trim()
}

// ---- the SDK ----
export interface TopEntry {
  rank: number
  uid: string
  name: string
  photo: string | null
  value: number
  mine: boolean
}
export interface TopResult {
  online: boolean
  board: string
  period: Period
  entries: TopEntry[]
  me: { rank: number; value: number } | null
  local: number | null
  note: string | null
}
export interface Account {
  embedded: boolean
  player?: { name?: string | null; guest?: boolean } | null
}
interface Sdk {
  ready(): Promise<Account>
  submitScore(board: string, value: number, opts?: Post['opts']): Promise<{ ok: boolean }>
  topScores(board: string, opts: { period: Period; limit?: number }): Promise<TopResult>
  localBest(board: string, opts: { period: Period }): number | null
}
const sdk = (): Sdk | null => (typeof window !== 'undefined' ? ((window as unknown as { Baniantree?: Sdk }).Baniantree ?? null) : null)

let sdkP: Promise<Sdk | null> | null = null
/** The SDK script is async; resolves with it, or null if it can't load (offline, blocked). */
export function sdkReady(): Promise<Sdk | null> {
  if (sdkP) return sdkP
  sdkP = new Promise((resolve) => {
    if (sdk()) return resolve(sdk())
    const tag = typeof document !== 'undefined' ? document.getElementById('btsdk') : null
    if (!tag) return resolve(null)
    tag.addEventListener('load', () => resolve(sdk()))
    tag.addEventListener('error', () => resolve(null))
    setTimeout(() => resolve(sdk()), 8000)
  })
  return sdkP
}

type Listener = (board: string) => void
const listeners = new Set<Listener>()
export const onPosted = (fn: Listener) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

/** Post scores; never throws. Skips a post identical to the last one sent this session. */
const sent = new Map<string, number>()
export async function post(posts: Post[]): Promise<void> {
  const fresh = posts.filter((p) => sent.get(`${p.board}:${p.opts?.periods?.join(',') ?? '*'}`) !== p.value)
  if (!fresh.length) return
  try {
    const bt = await sdkReady()
    if (!bt?.submitScore) return
    for (const p of fresh) {
      sent.set(`${p.board}:${p.opts?.periods?.join(',') ?? '*'}`, p.value)
      try {
        await bt.submitScore(p.board, p.value, p.opts)
        listeners.forEach((f) => f(p.board))
      } catch {
        /* optional */
      }
    }
  } catch {
    /* optional */
  }
}

let timer: number | undefined
/** Called whenever the active profile's progress changes; posts its numbers a moment later. */
export function lbProgress(p: ProgressState) {
  if (typeof window === 'undefined') return
  window.clearTimeout(timer)
  timer = window.setTimeout(() => void post(progressPosts(p)), 1200)
}
/** Called after a round in a real game (GameShell). */
export const lbRound = (r: GameResult) => void post(roundPosts(r))

export async function account(): Promise<Account | null> {
  try {
    const bt = await sdkReady()
    return bt ? await bt.ready() : null
  } catch {
    return null
  }
}

export async function top(board: string, period: Period): Promise<TopResult> {
  const offline: TopResult = { online: false, board, period, entries: [], me: null, local: null, note: null }
  try {
    const bt = await sdkReady()
    if (!bt?.topScores) return offline
    return await bt.topScores(board, { period, limit: 50 })
  } catch {
    return offline
  }
}

export function deviceBest(board: string, period: Period): number | null {
  try {
    return sdk()?.localBest?.(board, { period }) ?? null
  } catch {
    return null
  }
}
