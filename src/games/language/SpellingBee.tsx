import type { Difficulty } from '../../lib/difficulty'
import { pick, shuffle, type Rng } from '../../lib/random'
import { textOptions } from '../logic/quizUtil'
import { createQuizGame, type QuizQuestion } from '../shared/QuizEngine'
import type { GameDef } from '../types'
import { groupsUpTo, isKnownWord, tierFor } from './words'

const VOWELS = 'aeiou'
const isVowel = (c: string) => VOWELS.includes(c)

/** Plausible misspellings of `w`: swapped, dropped, doubled/undoubled letters, vowel swaps and sound-alikes. */
export function misspellings(w: string, rng: Rng, subtle: boolean): string[] {
  const out = new Set<string>()
  const n = w.length
  for (let i = 0; i < n - 1; i++) if (w[i] !== w[i + 1]) out.add(w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2))
  if (n >= 4) for (let i = 1; i < n; i++) out.add(w.slice(0, i) + w.slice(i + 1))
  for (let i = 1; i < n; i++) {
    if (w[i] === w[i - 1]) out.add(w.slice(0, i) + w.slice(i + 1)) // undouble
    else if (!isVowel(w[i]) && subtle) out.add(w.slice(0, i) + w[i] + w.slice(i)) // double a consonant
  }
  for (let i = 0; i < n; i++) if (isVowel(w[i])) for (const v of VOWELS) if (v !== w[i]) out.add(w.slice(0, i) + v + w.slice(i + 1))
  const sounds: [RegExp, string][] = [
    [/ph/, 'f'], [/f/, 'ph'], [/c(?=[aou])/, 'k'], [/k/, 'c'], [/ee/, 'ea'], [/ea/, 'ee'], [/ie/, 'ei'], [/ei/, 'ie'], [/y$/, 'ey'], [/le$/, 'el'], [/er$/, 're'], [/tion$/, 'shun'],
  ]
  for (const [re, rep] of sounds) if (re.test(w)) out.add(w.replace(re, rep))
  out.delete(w)
  return shuffle([...out].filter((m) => m.length >= 2 && !isKnownWord(m)), rng)
}

export function gen(diff: Difficulty, rng: Rng): QuizQuestion {
  const tier = tierFor(diff.d, diff.young)
  const groups = groupsUpTo(tier)
  const group = pick(groups, rng)
  const minLen = diff.d >= 8 ? 6 : diff.d >= 4 ? 4 : 3
  const maxLen = diff.young && diff.d <= 4 ? 5 : 99
  const candidates = group.words.filter((w) => w.length >= minLen && w.length <= maxLen && /^[a-z]+$/.test(w))
  const word = pick(candidates.length ? candidates : group.words, rng)
  const count = diff.d >= 7 ? 5 : diff.young && diff.d <= 2 ? 3 : 4
  const wrongs = misspellings(word, rng, diff.d >= 5).slice(0, count - 1)
  const { options, answerId } = textOptions(word, wrongs, rng, count)
  return {
    key: word,
    prompt: (
      <span className="flex flex-col items-center gap-1">
        <span>Which spelling is right?</span>
        <span className="text-base text-muted">
          <span aria-hidden>{group.emoji}</span> It’s {group.label}
        </span>
      </span>
    ),
    promptAria: `Which spelling is right? The word is ${group.label}.`,
    options: options.map((o) => ({ ...o, aria: (o.aria as string).split('').join(' ') })),
    answerId,
    explanation: `It’s spelled ${word.toUpperCase()}.`,
    hint: `It starts with “${word.slice(0, 2).toUpperCase()}” and has ${word.length} letters.`,
  }
}

export const spellingBee: GameDef = {
  id: 'spelling-bee',
  category: 'language',
  skill: 'language',
  title: 'Spelling Bee',
  emoji: '🐝',
  blurb: 'Spot the correct spelling among look-alikes.',
  instructions: ['Read the clue: it tells you what kind of word it is.', 'Tap the one spelled correctly.', 'Higher levels use longer words and sneakier mistakes.'],
  kidInstructions: ['Read the clue.', 'Find the word spelled the right way.', 'Tap it!'],
  timeLimit: (d) => Math.round(70 * d.time),
  component: createQuizGame('spelling-bee', { words: true, rounds: (d) => 8 + Math.min(4, Math.floor(d.d / 3)), generate: gen }),
}
