import type { Difficulty } from '../../lib/difficulty'
import { pick, sample, shuffle, type Rng } from '../../lib/random'
import { textOptions } from '../logic/quizUtil'
import { createQuizGame, type QuizQuestion } from '../shared/QuizEngine'
import type { GameDef } from '../types'
import { RHYMES, RHYME_TRAPS, tierFor } from './words'

const last = (w: string) => w[w.length - 1]

export function gen(diff: Difficulty, rng: Rng): QuizQuestion {
  const tier = tierFor(diff.d, diff.young)
  const families = RHYMES[tier]
  const fi = Math.floor(rng() * families.length)
  const [prompt, answer] = sample(families[fi], 2, rng)
  const count = diff.d >= 7 ? 5 : 4
  const others = shuffle(
    families.filter((_, i) => i !== fi).flat(),
    rng,
  )
  // Harder: wrong answers that end in the same letter (cat / boat) or look alike but don't rhyme (bear / near).
  const lookAlike = diff.d >= 5 ? others.filter((w) => last(w) === last(prompt)) : []
  const traps = tier === 2 ? (RHYME_TRAPS[fi] ?? []) : []
  // textOptions shuffles, so trim to the wanted wrong answers first: at most one trap and one look-alike.
  const wrongs = [...new Set([...shuffle(traps, rng).slice(0, 1), ...lookAlike.slice(0, 1), ...others])].filter((w) => w !== prompt && w !== answer).slice(0, count - 1)
  const { options, answerId } = textOptions(answer, wrongs, rng, count)
  return {
    key: prompt,
    prompt: (
      <span>
        Which word rhymes with <span translate="no" className="text-primary uppercase">{prompt}</span>?
      </span>
    ),
    promptAria: `Which word rhymes with ${prompt}?`,
    options,
    answerId,
    explanation: `“${prompt}” and “${answer}” rhyme: they end with the same sound.`,
    hint: tier === 2 ? 'Say the words out loud: listen to the sound, not the spelling.' : `Another rhyme is “${pick(families[fi].filter((w) => w !== prompt && w !== answer), rng)}”.`,
  }
}

export const rhymeTime: GameDef = {
  id: 'rhyme-time',
  category: 'language',
  skill: 'language',
  title: 'Rhyme Time',
  emoji: '🎵',
  blurb: 'Cat, hat, bat… find the word that rhymes.',
  instructions: ['A word appears at the top.', 'Tap the word that rhymes with it.', 'Top levels mix spellings (blue / through) and add look-alike traps (bear / near).'],
  kidInstructions: ['Say the word out loud.', 'Find a word that sounds the same at the end.', 'Tap it!'],
  timeLimit: (d) => Math.round(70 * d.time),
  component: createQuizGame('rhyme-time', { words: true, rounds: (d) => 8 + Math.min(4, Math.floor(d.d / 3)), generate: gen }),
}
