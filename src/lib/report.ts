import { SKILLS } from '../games/registry'
import type { GameResult, SkillId } from '../types'
import { dateKey, weekStart } from './dates'
import { perf, skillOf } from './stats'

const DAY = 864e5

export interface WeekSummary {
  start: number
  end: number
  games: number
  minutes: number
  passed: number
  accuracy: number | null
  activeDays: number
  /** Minutes per day, Monday first. */
  perDay: { label: string; key: string; minutes: number; games: number }[]
  /** Average game-performance score per skill (null = not played). */
  skills: Record<SkillId, number | null>
}

const inRange = (h: GameResult[], a: number, b: number) => h.filter((r) => r.at >= a && r.at < b)

/** Monday 00:00 of the week `offset` weeks before this one. */
export function weekStartAt(offset: number, now = new Date()): number {
  const s = new Date(weekStart(now))
  s.setDate(s.getDate() - 7 * offset)
  return s.getTime()
}

export function summarise(history: GameResult[], offset: number, now = new Date()): WeekSummary {
  const start = weekStartAt(offset, now)
  const endD = new Date(start)
  endD.setDate(endD.getDate() + 7)
  const end = endD.getTime()
  const rs = inRange(history, start, end)
  const perDay = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start)
    d.setDate(d.getDate() + i)
    const key = dateKey(d)
    const day = rs.filter((r) => dateKey(r.at) === key)
    return {
      label: d.toLocaleDateString([], { weekday: 'short' }),
      key,
      minutes: Math.round(day.reduce((a, r) => a + r.durationMs, 0) / 6e4),
      games: day.length,
    }
  })
  const skills = Object.fromEntries(
    SKILLS.map((s) => {
      const x = rs.filter((r) => skillOf(r) === s.id)
      return [s.id, x.length ? Math.round(x.reduce((a, r) => a + perf(r), 0) / x.length) : null]
    }),
  ) as Record<SkillId, number | null>
  return {
    start,
    end,
    games: rs.length,
    minutes: Math.round(rs.reduce((a, r) => a + r.durationMs, 0) / 6e4),
    passed: rs.filter((r) => r.passed).length,
    accuracy: rs.length ? rs.reduce((a, r) => a + r.accuracy, 0) / rs.length : null,
    activeDays: new Set(rs.map((r) => dateKey(r.at))).size,
    perDay,
    skills,
  }
}

/** Weekly average score per skill for the last `weeks` weeks (oldest first), for trend charts. */
export function skillTrend(history: GameResult[], weeks = 6, now = new Date()) {
  return Array.from({ length: weeks }, (_, i) => {
    const offset = weeks - 1 - i
    const s = summarise(history, offset, now)
    const d = new Date(s.start)
    return { label: offset === 0 ? 'This wk' : `${d.getDate()}/${d.getMonth() + 1}`, ...s.skills }
  })
}

export function weekLabel(start: number): string {
  const a = new Date(start)
  const b = new Date(start + 6 * DAY)
  const f = (d: Date) => d.toLocaleDateString([], { day: 'numeric', month: 'short' })
  return `${f(a)} – ${f(b)}`
}

export function delta(now: number | null, before: number | null): number | null {
  if (now === null || before === null) return null
  return Math.round(now - before)
}
