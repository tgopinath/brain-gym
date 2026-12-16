import { pick, shuffle, type Rng } from '../../lib/random'
import { ANTONYMS, SYNONYMS, type Tier } from './words'

/** The word paired with `w` in a list of pairs (either side), across all tiers. */
export function partner(lists: Record<Tier, [string, string][]>, w: string): string | undefined {
  for (const t of [0, 1, 2] as Tier[]) {
    const p = lists[t].find((x) => x.includes(w))
    if (p) return p[0] === w ? p[1] : p[0]
  }
  return undefined
}

export const synonymOf = (w: string) => partner(SYNONYMS, w)
export const antonymOf = (w: string) => partner(ANTONYMS, w)

/**
 * Pick a prompt pair from `pairs` and build distractors from the other pairs in the tier.
 * `trap` (when given and allowed) is a tempting wrong answer, such as the opposite in a synonym quiz.
 */
export function pairQuestion(pairs: [string, string][], rng: Rng, opts: { count: number; trap?: (prompt: string) => string | undefined }) {
  const pair = pick(pairs, rng)
  const flip = rng() < 0.5
  const prompt = flip ? pair[1] : pair[0]
  const answer = flip ? pair[0] : pair[1]
  const others = shuffle(
    pairs.filter((p) => p !== pair).map((p) => p[rng() < 0.5 ? 0 : 1]),
    rng,
  )
  const t = opts.trap?.(prompt)
  const wrongs = [...(t && t !== answer ? [t] : []), ...others].filter((w) => w !== prompt && w !== answer)
  return { prompt, answer, wrongs: [...new Set(wrongs)].slice(0, opts.count - 1), trap: t }
}
