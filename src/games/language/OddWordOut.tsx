import type { Difficulty } from '../../lib/difficulty'
import { pick, sample, shuffle, type Rng } from '../../lib/random'
import { createQuizGame, type QuizQuestion } from '../shared/QuizEngine'
import type { GameDef } from '../types'
import { GROUPS, RELATED, canMix, groupsUpTo, tierFor, type WordGroup } from './words'

/** Three (or four) words share a category; one does not. */
export function gen(diff: Difficulty, rng: Rng): QuizQuestion {
  const tier = tierFor(diff.d, diff.young)
  const pool = groupsUpTo(tier)
  const main = pick(pool, rng)
  const size = diff.d >= 8 ? 5 : 4
  // High levels pick the odd word from a closely related group (fruit vs vegetable, bird vs insect…).
  const related = RELATED.filter((p) => p.includes(main.name))
    .map((p) => GROUPS.find((g) => g.name === (p[0] === main.name ? p[1] : p[0]))!)
    .filter((g): g is WordGroup => !!g && g.tier <= Math.max(tier, 1))
  const other = diff.d >= 6 && related.length ? pick(related, rng) : pick(pool.filter((g) => canMix(g.name, main.name)), rng)
  const same = sample(main.words, size - 1, rng)
  const odd = pick(other.words, rng)
  const words = shuffle([...same, odd], rng)
  return {
    key: `${main.name}-${odd}`,
    prompt: <span>Which word does not belong?</span>,
    options: words.map((w) => ({ id: w, label: <span className="font-display">{w}</span>, aria: w })),
    answerId: odd,
    explanation: `“${odd}” is ${other.label}; the others are ${main.name}.`,
    hint: `${size - 1} of them are ${main.name} ${main.emoji}`,
  }
}

export const oddWordOut: GameDef = {
  id: 'odd-word-out',
  category: 'language',
  skill: 'language',
  title: 'Odd Word Out',
  emoji: '🧺',
  blurb: 'Spot the word that doesn’t fit the group.',
  instructions: ['Read every word first.', 'Most of them belong to one group.', 'Tap the one that doesn’t belong.', 'Higher levels use groups that are close cousins, like fruit and vegetables.'],
  kidInstructions: ['Read the words.', 'One word is not like the others.', 'Tap it!'],
  timeLimit: (d) => Math.round(75 * d.time),
  component: createQuizGame('odd-word-out', { words: true, rounds: (d) => 8 + Math.min(4, Math.floor(d.d / 3)), generate: gen }),
}
