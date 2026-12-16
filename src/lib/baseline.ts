import type { Baseline, GameResult, ProfileSkill, ProgressState, SkillId } from '../types'
import { MAX_LEVEL } from './difficulty'

/**
 * The first-run fit test: five short games, one per profile skill, played at a
 * fixed calibration level (scaled for age as usual). It sets a starting level
 * for each skill's games and draws a skill profile. It measures how you did in
 * these games today; it is not an IQ test or a clinical assessment.
 */
export const CALIBRATION_LEVEL = 3

export const PROFILE_SKILLS: { id: ProfileSkill; label: string; emoji: string; color: string; blurb: string }[] = [
  { id: 'memory', label: 'Memory', emoji: '🧠', color: '#7557F6', blurb: 'Holding things in mind' },
  { id: 'focus', label: 'Focus', emoji: '🎯', color: '#F0506E', blurb: 'Spotting details, ignoring noise' },
  { id: 'logic', label: 'Logic', emoji: '🧪', color: '#19B5B0', blurb: 'Rules, patterns and reasoning' },
  { id: 'speed', label: 'Speed', emoji: '⚡', color: '#F5A623', blurb: 'Reacting quickly and accurately' },
  { id: 'language', label: 'Language', emoji: '📚', color: '#23A88A', blurb: 'Words and their meanings' },
]

/** The five fit-test games, in play order. */
export const BASELINE_STEPS: { skill: ProfileSkill; gameId: string }[] = [
  { skill: 'memory', gameId: 'sequence-recall' },
  { skill: 'focus', gameId: 'find-different' },
  { skill: 'logic', gameId: 'sequence-puzzle' },
  { skill: 'speed', gameId: 'reaction-test' },
  { skill: 'language', gameId: 'odd-word-out' },
]

/** Game skills that each profile skill's starting level applies to. */
export const PROFILE_TO_SKILLS: Record<ProfileSkill, SkillId[]> = {
  memory: ['memory'],
  focus: ['attention'],
  logic: ['logic', 'pattern', 'spatial'],
  speed: ['speed'],
  language: ['language'],
}

/**
 * 0–100 for one fit-test game. Accuracy for most games; for speed, reaction
 * time counts too (relative to the age group's time allowance).
 */
export function stepScore(r: GameResult, timeFactor: number): number {
  const acc = r.accuracy
  if (r.avgReactionMs) {
    const rt = r.avgReactionMs / timeFactor
    const rtScore = Math.max(0, Math.min(1, (900 - rt) / (900 - 280)))
    return Math.round(100 * (0.5 * acc + 0.5 * rtScore))
  }
  return Math.round(100 * acc)
}

/** Starting level from a calibration score. */
export function levelForScore(score: number): number {
  if (score >= 90) return 4
  if (score >= 75) return 3
  if (score >= 55) return 2
  return 1
}

export function makeBaseline(scores: Record<ProfileSkill, number>): Baseline {
  const levels = Object.fromEntries(PROFILE_SKILLS.map((s) => [s.id, levelForScore(scores[s.id])])) as Record<ProfileSkill, number>
  return { at: Date.now(), scores, levels }
}

/**
 * Apply a fit test to progress: store it and raise (never lower) the open level
 * of every game in each skill to that skill's starting level.
 */
export function applyBaseline(p: ProgressState, b: Baseline, gamesBySkill: (s: SkillId) => string[]): ProgressState {
  const n: ProgressState = { ...p, unlocked: { ...p.unlocked }, baseline: b, baselineSkipped: false }
  for (const s of PROFILE_SKILLS) {
    const lv = Math.min(MAX_LEVEL, b.levels[s.id])
    for (const skill of PROFILE_TO_SKILLS[s.id]) for (const id of gamesBySkill(skill)) if ((n.unlocked[id] ?? 1) < lv) n.unlocked[id] = lv
  }
  return n
}

/** Current profile-skill scores from game-skill scores (logic averages logic, pattern and spatial). */
export function profileScores(skill: Record<SkillId, number | null>): Record<ProfileSkill, number | null> {
  const avg = (ids: SkillId[]) => {
    const v = ids.map((i) => skill[i]).filter((x): x is number => x !== null)
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null
  }
  return {
    memory: avg(PROFILE_TO_SKILLS.memory),
    focus: avg(PROFILE_TO_SKILLS.focus),
    logic: avg(PROFILE_TO_SKILLS.logic),
    speed: avg(PROFILE_TO_SKILLS.speed),
    language: avg(PROFILE_TO_SKILLS.language),
  }
}
