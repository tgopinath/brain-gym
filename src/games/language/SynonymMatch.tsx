import type { Difficulty } from '../../lib/difficulty'
import type { Rng } from '../../lib/random'
import { textOptions } from '../logic/quizUtil'
import { createQuizGame, type QuizQuestion } from '../shared/QuizEngine'
import type { GameDef } from '../types'
import { antonymOf, pairQuestion } from './pairs'
import { SYNONYMS, tierFor } from './words'

export function gen(diff: Difficulty, rng: Rng): QuizQuestion {
  const tier = tierFor(diff.d, diff.young)
  const count = diff.d >= 7 ? 5 : 4
  // From level ~6 the opposite word sneaks in as a tempting wrong answer.
  const q = pairQuestion(SYNONYMS[tier], rng, { count, trap: diff.d >= 6 ? antonymOf : undefined })
  const { options, answerId } = textOptions(q.answer, q.wrongs, rng, count)
  return {
    key: `${q.prompt}`,
    prompt: (
      <span>
        Which word means the same as <span translate="no" className="text-primary uppercase">{q.prompt}</span>?
      </span>
    ),
    promptAria: `Which word means the same as ${q.prompt}?`,
    options,
    answerId,
    explanation: `“${q.prompt}” and “${q.answer}” mean nearly the same thing.`,
    hint: q.trap ? `Careful: “${q.trap}” is the opposite.` : `It starts with “${q.answer[0].toUpperCase()}”.`,
  }
}

export const synonymMatch: GameDef = {
  id: 'synonym-match',
  category: 'language',
  skill: 'language',
  title: 'Synonym Match',
  emoji: '🤝',
  blurb: 'Find the word that means the same.',
  instructions: ['A word appears at the top.', 'Tap the word that means the same (a synonym).', 'Watch out: higher levels slip in the opposite word as a trap.'],
  kidInstructions: ['Read the big word.', 'Find a word that means the same.', 'Tap it!'],
  timeLimit: (d) => Math.round(70 * d.time),
  component: createQuizGame('synonym-match', { words: true, rounds: (d) => 8 + Math.min(4, Math.floor(d.d / 3)), generate: gen }),
}
