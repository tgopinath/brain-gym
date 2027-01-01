import type { Difficulty } from '../../lib/difficulty'
import type { Rng } from '../../lib/random'
import { textOptions } from '../logic/quizUtil'
import { createQuizGame, type QuizQuestion } from '../shared/QuizEngine'
import type { GameDef } from '../types'
import { pairQuestion, synonymOf } from './pairs'
import { ANTONYMS, tierFor } from './words'

export function gen(diff: Difficulty, rng: Rng): QuizQuestion {
  const tier = tierFor(diff.d, diff.young)
  const count = diff.d >= 7 ? 5 : 4
  // From level ~6 a word that means the SAME sneaks in as a trap.
  const q = pairQuestion(ANTONYMS[tier], rng, { count, trap: diff.d >= 6 ? synonymOf : undefined })
  const { options, answerId } = textOptions(q.answer, q.wrongs, rng, count)
  return {
    key: q.prompt,
    prompt: (
      <span>
        What is the opposite of <span translate="no" className="text-primary uppercase">{q.prompt}</span>?
      </span>
    ),
    promptAria: `What is the opposite of ${q.prompt}?`,
    options,
    answerId,
    explanation: `The opposite of “${q.prompt}” is “${q.answer}”.`,
    hint: q.trap ? `Careful: “${q.trap}” means the same, not the opposite.` : `It starts with “${q.answer[0].toUpperCase()}”.`,
  }
}

export const opposites: GameDef = {
  id: 'opposites',
  category: 'language',
  skill: 'language',
  title: 'Opposites',
  emoji: '↔️',
  blurb: 'Hot or cold? Pick the opposite word.',
  instructions: ['A word appears at the top.', 'Tap its opposite (antonym).', 'Higher levels add harder words and a same-meaning trap.'],
  kidInstructions: ['Read the word.', 'Find the opposite. Hot → cold!', 'Tap it!'],
  timeLimit: (d) => Math.round(70 * d.time),
  component: createQuizGame('opposites', { words: true, rounds: (d) => 8 + Math.min(4, Math.floor(d.d / 3)), generate: gen }),
}
