import type { GameResult } from '../types'
import { MAX_LEVEL, passAccuracy } from './difficulty'

/**
 * Adaptive difficulty. Each game keeps a rolling performance from its last few
 * results (how far accuracy landed above or below that level's pass mark).
 * After every round the next round's level moves up, down or stays, so a
 * session settles where the player is challenged but not swamped.
 */
export const WINDOW = 4

export interface Form {
  /** Results in the window, oldest first. */
  recent: GameResult[]
  /** Mean of (accuracy − pass mark) over the window, −1..1. Null with no plays. */
  margin: number | null
  /** Mean accuracy over the window, 0..1. */
  accuracy: number | null
}

export function formFor(history: GameResult[], gameId: string, n = WINDOW): Form {
  const recent = history.filter((r) => r.gameId === gameId && !r.daily).slice(-n)
  if (!recent.length) return { recent, margin: null, accuracy: null }
  const margin = recent.reduce((a, r) => a + (r.accuracy - passAccuracy(r.level)), 0) / recent.length
  const accuracy = recent.reduce((a, r) => a + r.accuracy, 0) / recent.length
  return { recent, margin, accuracy }
}

export type Direction = 'up' | 'down' | 'same'

export interface Advice {
  level: number
  dir: Direction
  reason: string
}

/**
 * Level for the next round after playing `played`. `unlocked` is the highest
 * open level after the round was recorded.
 *  - Up: the last round was passed with ≥ 90% accuracy and at most one hint,
 *    or the last two rounds at this level were both passed comfortably.
 *  - Down: the last two rounds at this level both failed, or the rolling
 *    margin is well below the pass mark.
 */
export function advise(history: GameResult[], gameId: string, played: number, unlocked: number): Advice {
  const form = formFor(history, gameId)
  const last = form.recent[form.recent.length - 1]
  if (!last) return { level: Math.min(played, unlocked), dir: 'same', reason: 'Start here.' }
  const atLevel = form.recent.filter((r) => r.level === played)
  const lastTwo = atLevel.slice(-2)
  const cap = Math.min(MAX_LEVEL, unlocked)
  const aced = last.passed && last.accuracy >= 0.9 && last.hintsUsed <= 1
  const steady = lastTwo.length === 2 && lastTwo.every((r) => r.passed && r.accuracy - passAccuracy(r.level) >= 0.1)
  if ((aced || steady) && played < cap) return { level: played + 1, dir: 'up', reason: aced ? 'You aced that round, so the next one is a level harder.' : 'Two strong rounds in a row: time for a step up.' }
  const struggling = (lastTwo.length === 2 && lastTwo.every((r) => !r.passed)) || (form.recent.length >= 3 && (form.margin ?? 0) < -0.15)
  if (struggling && played > 1) return { level: played - 1, dir: 'down', reason: 'A level easier to lock in the basics, then back up.' }
  return { level: Math.min(played, cap), dir: 'same', reason: last.passed ? 'Right in your zone. Same level again.' : last.accuracy >= passAccuracy(last.level) - 0.15 ? 'Close! Same level, one more try.' : 'Same level: take your time and read every option.' }
}

/** Level to offer when a game is opened: the highest open level, unless recent rounds there were a struggle. */
export function startLevel(history: GameResult[], gameId: string, unlocked: number): Advice {
  const form = formFor(history, gameId)
  const last = form.recent[form.recent.length - 1]
  if (!last) return { level: unlocked, dir: 'same', reason: '' }
  const a = advise(history, gameId, last.level, unlocked)
  if (a.dir === 'down') return a
  return { level: unlocked, dir: 'same', reason: '' }
}
