import { GAMES, SKILLS } from '../games/registry'
import type { GameDef } from '../games/types'
import type { GameResult, ProgressState, SkillId } from '../types'
import { startLevel } from './adaptive'
import { PROFILE_TO_SKILLS } from './baseline'
import { computeStreak, dateKey, daysAgoKey } from './dates'
import { hashString, mulberry32, shuffle } from './random'
import { skillScores } from './stats'

/**
 * Personal coach: a simple, rule-based daily plan. It looks at the rolling
 * skill scores (and the fit test for skills not played yet), picks the three
 * weakest skills and one game for each, and adds one short tip. It is the same
 * all day (seeded by date + profile) and needs no network.
 */
export interface CoachPlan {
  items: { skill: (typeof SKILLS)[number]; game: GameDef; level: number; done: boolean }[]
  tip: { title: string; body: string }
  /** Weakest-first skill order with the score used (null = not trained yet). */
  ranking: { id: SkillId; score: number | null }[]
}

const SKILL_TIPS: Record<SkillId, string> = {
  memory: 'Group things into chunks of three while you memorise: “red-blue-green, star-moon-sun” is easier than six separate items.',
  attention: 'Scan in a fixed path (left to right, top to bottom) so nothing slips past you.',
  logic: 'Say the rule out loud before you answer. If you can’t say it, look for what changes from one step to the next.',
  pattern: 'Check one thing at a time: colour, then size, then count, then angle.',
  spatial: 'Picture turning the shape with your hand before you pick an answer.',
  speed: 'Accuracy first, then speed. Relax your hand and keep your eyes on the centre of the screen.',
  language: 'Read every option before you tap. The trap answer is usually the first one that looks close.',
}

function scoreFor(id: SkillId, scores: Record<SkillId, number | null>, p: ProgressState): number | null {
  if (scores[id] !== null) return scores[id]
  const b = p.baseline
  if (!b) return null
  const prof = (Object.keys(PROFILE_TO_SKILLS) as (keyof typeof PROFILE_TO_SKILLS)[]).find((k) => PROFILE_TO_SKILLS[k].includes(id))
  return prof ? b.scores[prof] : null
}

/** Last time each game was played (ms), for variety. */
function lastPlayed(history: GameResult[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const r of history) m.set(r.gameId, r.at)
  return m
}

export function coachPlan(profileId: string, p: ProgressState, day = dateKey()): CoachPlan {
  const rng = mulberry32(hashString(`coach|${day}|${profileId}`))
  const scores = skillScores(p.history)
  // Weakest first; untrained skills count as weakest (we don't know them yet). Ties broken by the day's seed.
  const ranking = shuffle(
    SKILLS.map((s) => ({ id: s.id, score: scoreFor(s.id, scores, p) })),
    rng,
  ).sort((a, b) => (a.score ?? -1) - (b.score ?? -1))
  const seen = lastPlayed(p.history.filter((r) => dateKey(r.at) !== day))
  const todays = new Set(p.history.filter((r) => dateKey(r.at) === day).map((r) => r.gameId))
  const items = ranking.slice(0, 3).map(({ id }) => {
    const skill = SKILLS.find((s) => s.id === id)!
    // Prefer the game of this skill played least recently (never played first).
    const pool = shuffle(
      GAMES.filter((g) => g.skill === id),
      rng,
    ).sort((a, b) => (seen.get(a.id) ?? 0) - (seen.get(b.id) ?? 0))
    const game = pool[0]
    const level = startLevel(p.history, game.id, p.unlocked[game.id] ?? 1).level
    return { skill, game, level, done: todays.has(game.id) }
  })
  return { items, tip: pickTip(p, ranking), ranking }
}

/** One short tip, chosen by simple rules in priority order. */
export function pickTip(p: ProgressState, ranking: { id: SkillId; score: number | null }[]): { title: string; body: string } {
  const h = p.history
  const streak = computeStreak(p.playedDays)
  if (!h.length) return { title: 'Start small', body: 'Three short games a day is plenty. Your plan targets the skills we know least about yet.' }
  const lastDay = p.playedDays[p.playedDays.length - 1]
  if (streak === 0 && lastDay && lastDay < daysAgoKey(3)) return { title: 'Welcome back!', body: 'Short, regular sessions beat long, rare ones. Ten minutes today restarts your streak.' }
  const recent = h.slice(-6)
  const recentAcc = recent.reduce((a, r) => a + r.accuracy, 0) / recent.length
  if (recent.length >= 5 && recentAcc >= 0.92) return { title: 'You’re cruising', body: 'Your last games were near-perfect. Adaptive levels will push you up; try the next level when it’s offered.' }
  const hintHeavy = recent.filter((r) => r.hintsUsed >= 2).length >= 3
  if (hintHeavy) return { title: 'Try one round without hints', body: 'Hints are great for learning, but a hint-free round shows what you’ve really got and earns more stars.' }
  if (recent.length >= 5 && recentAcc < 0.55) return { title: 'Slow down to speed up', body: 'Lots of misses lately. Take a breath before each answer; adaptive levels will ease off until you’re back on track.' }
  const weakest = ranking[0]
  const label = SKILLS.find((s) => s.id === weakest.id)!.label
  return { title: `${label} tip`, body: SKILL_TIPS[weakest.id] }
}
