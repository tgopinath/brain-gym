import type { Difficulty } from '../../lib/difficulty'
import { pick, shuffle, type Rng } from '../../lib/random'
import { textOptions } from '../logic/quizUtil'
import { createQuizGame, type QuizQuestion } from '../shared/QuizEngine'
import type { GameDef } from '../types'
import { ALL_WORDS, tierFor, wordTier, type Tier } from './words'

const poolCache = new Map<Tier, string[]>()
function poolFor(t: Tier) {
  if (!poolCache.has(t)) poolCache.set(t, ALL_WORDS.filter((w) => wordTier(w) <= t && /^[a-z]+$/.test(w)))
  return poolCache.get(t)!
}
const lastOf = (w: string) => w[w.length - 1]

/** A chain where each word starts with the last letter of the one before; the player picks the next link. */
export function buildChain(pool: string[], links: number, rng: Rng): { chain: string[]; answer: string } | null {
  for (let attempt = 0; attempt < 60; attempt++) {
    const chain = [pick(pool, rng)]
    let ok = true
    while (chain.length < links + 1) {
      const need = lastOf(chain[chain.length - 1])
      const next = pool.filter((w) => w[0] === need && !chain.includes(w))
      if (!next.length) {
        ok = false
        break
      }
      chain.push(pick(next, rng))
    }
    if (ok) return { chain: chain.slice(0, links), answer: chain[links] }
  }
  return null
}

export function gen(diff: Difficulty, rng: Rng): QuizQuestion {
  const tier = tierFor(diff.d, diff.young)
  const pool = poolFor(tier)
  const links = diff.d <= 3 ? 1 : diff.d <= 7 ? 2 : 3
  const count = diff.d >= 7 ? 5 : 4
  const built = buildChain(pool, links, rng) ?? { chain: ['cat'], answer: 'tiger' }
  const { chain, answer } = built
  const need = lastOf(chain[chain.length - 1])
  const notNeed = shuffle(
    pool.filter((w) => w[0] !== need && !chain.includes(w)),
    rng,
  )
  // Harder: words that END with the needed letter, or start with the first letter of the last word.
  const traps = diff.d >= 5 ? notNeed.filter((w) => lastOf(w) === need || w[0] === chain[chain.length - 1][0]).slice(0, 2) : []
  const wrongs = [...new Set([...traps, ...notNeed])].slice(0, count - 1)
  const { options, answerId } = textOptions(answer, wrongs, rng, count)
  const lastWord = chain[chain.length - 1]
  return {
    key: chain.join('>'),
    prompt: (
      <span className="flex flex-col items-center gap-3">
        <span className="flex flex-wrap items-center justify-center gap-2">
          {chain.map((w, i) => (
            <span key={w} className="flex items-center gap-2">
              <span translate="no" className="rounded-xl bg-primary-soft px-3 py-1">
                {i === chain.length - 1 ? (
                  <>
                    {w.slice(0, -1)}
                    <span translate="no" className="text-primary underline decoration-4 underline-offset-4">{lastOf(w)}</span>
                  </>
                ) : (
                  w
                )}
              </span>
              <span aria-hidden className="text-muted">
                →
              </span>
            </span>
          ))}
          <span className="rounded-xl border-2 border-dashed border-primary px-3 py-1 text-primary">?</span>
        </span>
        <span className="text-base text-muted">Next word starts with the last letter</span>
      </span>
    ),
    promptAria: `Word chain: ${chain.join(', then ')}. Which word comes next? It must start with the letter ${need}.`,
    options,
    answerId,
    explanation: `“${lastWord}” ends in “${need}”, so the next link is “${answer}”.`,
    hint: `Look for a word starting with “${need.toUpperCase()}”.`,
  }
}

export const wordChain: GameDef = {
  id: 'word-chain',
  category: 'language',
  skill: 'language',
  title: 'Word Chain',
  emoji: '🔗',
  blurb: 'Each word starts with the last letter of the one before.',
  instructions: ['Read the chain of words.', 'The next word must start with the last letter of the final word.', 'Tap the word that keeps the chain going.', 'Higher levels show longer chains and sneaky look-alikes.'],
  kidInstructions: ['Look at the last letter.', 'Find a word that starts with it.', 'Tap it!'],
  timeLimit: (d) => Math.round(75 * d.time),
  component: createQuizGame('word-chain', { words: true, rounds: (d) => 8 + Math.min(4, Math.floor(d.d / 3)), generate: gen }),
}
