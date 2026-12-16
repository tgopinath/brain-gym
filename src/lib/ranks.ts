import type { ProgressState } from '../types'
import { dateKey } from './dates'
import { weekStartAt } from './report'
import { brainScore, skillScores } from './stats'
import { appBase } from './share'

/**
 * Leaderboards (pure logic). The cloud part lives in ranksCloud.ts and is only loaded when the
 * player opens the Ranks screen. Each local profile joins separately (opt-in) with a nickname,
 * gets a 6-character friend code, and posts three numbers: total XP, XP this week and brain score.
 */

export type Metric = 'weekXp' | 'xp' | 'brain'
export const METRICS: { id: Metric; label: string; unit: string }[] = [
  { id: 'weekXp', label: 'This week', unit: 'XP' },
  { id: 'xp', label: 'All time', unit: 'XP' },
  { id: 'brain', label: 'Brain score', unit: 'pts' },
]

/** Public row as stored in Firestore (bg_players/{pid}); see firestore.rules. */
export interface RankRow {
  pid: string
  name: string
  avatar: string
  code: string
  friends: string[]
  xp: number
  weekXp: number
  weekKey: string
  brain: number
}

export interface RankStats {
  xp: number
  weekXp: number
  weekKey: string
  brain: number
}

export const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const MAX_FRIENDS = 100
export const LIMITS = { xp: 10_000_000, weekXp: 1_000_000, brain: 100 }

/** Monday of this week as YYYY-MM-DD (the key that resets weekly XP). */
export const weekKey = (now = new Date()) => dateKey(weekStartAt(0, now))

/** What this profile posts. Week XP counts only rounds played since Monday 00:00. */
export function statsOf(p: ProgressState, now = new Date()): RankStats {
  const start = weekStartAt(0, now)
  const weekXp = p.history.filter((r) => r.at >= start).reduce((a, r) => a + (r.xp | 0), 0)
  const clamp = (v: number, hi: number) => Math.max(0, Math.min(hi, Math.round(v) || 0))
  return {
    xp: clamp(p.xp, LIMITS.xp),
    weekXp: clamp(weekXp, LIMITS.weekXp),
    weekKey: weekKey(now),
    brain: clamp(brainScore(skillScores(p.history)) ?? 0, LIMITS.brain),
  }
}

/** Public nickname: 1–16 characters, no control characters, no @ (so no emails), trimmed. */
export function cleanName(s: string): string {
  const n = s
    .replace(/[\u0000-\u001f\u007f@<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return [...n].slice(0, 16).join('')
}

export const isCode = (s: string) => s.length === 6 && [...s].every((c) => CODE_CHARS.includes(c))

export function newCode(rand: () => number = Math.random): string {
  let s = ''
  for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(rand() * CODE_CHARS.length)]
  return s
}

export function newPid(rand: () => number = Math.random): string {
  let s = ''
  const a = 'abcdefghijklmnopqrstuvwxyz0123456789'
  for (let i = 0; i < 20; i++) s += a[Math.floor(rand() * a.length)]
  return s
}

/** A row's value for a metric. Weekly XP from an earlier week counts as 0. */
export function valueOf(r: RankRow, m: Metric, wk = weekKey()): number {
  if (m === 'weekXp') return r.weekKey === wk ? r.weekXp : 0
  return r[m]
}

/** Sort rows for a metric (ties: name), with standard competition ranks (1, 2, 2, 4). */
export function ranked(rows: RankRow[], m: Metric, wk = weekKey()): { row: RankRow; rank: number; value: number }[] {
  const sorted = [...rows].sort((a, b) => valueOf(b, m, wk) - valueOf(a, m, wk) || a.name.localeCompare(b.name))
  const out: { row: RankRow; rank: number; value: number }[] = []
  sorted.forEach((row, i) => {
    const value = valueOf(row, m, wk)
    const rank = i > 0 && value === out[i - 1].value ? out[i - 1].rank : i + 1
    out.push({ row, rank, value })
  })
  return out
}

/** Local record of this profile's leaderboard membership (kept per profile in LocalStorage). */
export interface Membership {
  pid: string
  code: string
  /** Nickname shown on the boards (chosen when joining). */
  name: string
}
const KEY = (profileId: string) => `braingym.ranks.${profileId}`
export function loadMembership(profileId: string): Membership | null {
  try {
    const m = JSON.parse(localStorage.getItem(KEY(profileId)) ?? 'null') as Membership | null
    return m && typeof m.pid === 'string' && isCode(m.code) ? { ...m, name: cleanName(String(m.name ?? '')) || 'Player' } : null
  } catch {
    return null
  }
}
export function saveMembership(profileId: string, m: Membership | null) {
  try {
    if (m) localStorage.setItem(KEY(profileId), JSON.stringify(m))
    else localStorage.removeItem(KEY(profileId))
  } catch {
    /* private mode */
  }
}

/** Invite link: opening it adds the sender as a friend (after the friend joins). */
export const inviteLink = (code: string) => `${appBase()}#/ranks?add=${code}`
