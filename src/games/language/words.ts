/**
 * Bundled offline word lists for the Word Wizard games. Everything ships in the
 * app bundle: no network, no dictionary API. Lists are tiered: 0 = young kids,
 * 1 = older kids / teens, 2 = adults. `tools/check-words.mjs` checks that no word
 * sits in two groups (so every question has exactly one right answer).
 */

export type Tier = 0 | 1 | 2

/** Which tier a game should draw from: young players stay on tier 0, others climb with d. */
export function tierFor(d: number, young: boolean): Tier {
  if (young) return d <= 5 ? 0 : 1
  if (d <= 3) return 0
  if (d <= 7) return 1
  return 2
}

export interface WordGroup {
  name: string
  /** Singular label used in explanations ("an animal"). */
  label: string
  emoji: string
  tier: Tier
  words: string[]
}

/** Category groups for Odd Word Out, Missing Letter and Word Chain. A word appears in one group only. */
export const GROUPS: WordGroup[] = [
  { name: 'animals', label: 'an animal', emoji: '🐾', tier: 0, words: ['cat', 'dog', 'cow', 'pig', 'camel', 'wolf', 'lion', 'bear', 'horse', 'sheep', 'goat', 'mouse', 'tiger', 'zebra', 'rabbit', 'monkey'] },
  { name: 'fruits', label: 'a fruit', emoji: '🍎', tier: 0, words: ['apple', 'banana', 'grape', 'pear', 'mango', 'papaya', 'guava', 'fig', 'coconut', 'melon', 'kiwi', 'pineapple'] },
  { name: 'colours', label: 'a colour', emoji: '🎨', tier: 0, words: ['red', 'blue', 'green', 'pink', 'black', 'white', 'brown', 'yellow', 'purple', 'grey'] },
  { name: 'vehicles', label: 'a vehicle', emoji: '🚗', tier: 0, words: ['car', 'bus', 'train', 'bike', 'boat', 'plane', 'truck', 'van', 'ship', 'taxi', 'tram', 'jet'] },
  { name: 'body parts', label: 'a body part', emoji: '✋', tier: 0, words: ['hand', 'foot', 'nose', 'ear', 'eye', 'leg', 'arm', 'knee', 'head', 'toe', 'chin', 'neck'] },
  { name: 'clothes', label: 'something to wear', emoji: '👕', tier: 0, words: ['shirt', 'sock', 'hat', 'coat', 'shoe', 'dress', 'scarf', 'glove', 'boot', 'skirt', 'jumper', 'cap'] },
  { name: 'numbers', label: 'a number', emoji: '🔢', tier: 0, words: ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'] },
  { name: 'vegetables', label: 'a vegetable', emoji: '🥕', tier: 1, words: ['carrot', 'potato', 'onion', 'pea', 'cabbage', 'spinach', 'lettuce', 'broccoli', 'celery', 'turnip', 'radish', 'garlic'] },
  { name: 'birds', label: 'a bird', emoji: '🐦', tier: 1, words: ['eagle', 'robin', 'owl', 'parrot', 'sparrow', 'crow', 'pigeon', 'swan', 'penguin', 'hawk', 'ostrich', 'flamingo'] },
  { name: 'instruments', label: 'a musical instrument', emoji: '🎻', tier: 1, words: ['piano', 'guitar', 'violin', 'drum', 'flute', 'trumpet', 'harp', 'cello', 'banjo', 'tuba', 'oboe', 'sitar'] },
  { name: 'furniture', label: 'furniture', emoji: '🛋️', tier: 1, words: ['chair', 'table', 'sofa', 'bed', 'desk', 'shelf', 'stool', 'wardrobe', 'bench', 'cupboard', 'dresser'] },
  { name: 'sports', label: 'a sport', emoji: '⚽', tier: 1, words: ['tennis', 'football', 'cricket', 'hockey', 'golf', 'rugby', 'boxing', 'netball', 'rowing', 'archery', 'karate', 'judo'] },
  { name: 'jobs', label: 'a job', emoji: '👩‍⚕️', tier: 1, words: ['doctor', 'teacher', 'pilot', 'farmer', 'chef', 'nurse', 'baker', 'dentist', 'judge', 'plumber', 'artist', 'author'] },
  { name: 'weather', label: 'weather', emoji: '🌦️', tier: 1, words: ['rain', 'snow', 'wind', 'fog', 'hail', 'storm', 'thunder', 'drizzle', 'frost', 'sleet', 'breeze'] },
  { name: 'insects', label: 'an insect', emoji: '🐞', tier: 1, words: ['ant', 'bee', 'wasp', 'beetle', 'moth', 'flea', 'ladybird', 'termite', 'locust', 'mosquito', 'dragonfly'] },
  { name: 'planets', label: 'a planet', emoji: '🪐', tier: 2, words: ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'] },
  { name: 'tools', label: 'a tool', emoji: '🔧', tier: 2, words: ['hammer', 'saw', 'drill', 'wrench', 'chisel', 'spanner', 'pliers', 'screwdriver', 'trowel', 'mallet'] },
  { name: 'feelings', label: 'a feeling', emoji: '💭', tier: 2, words: ['happy', 'sad', 'angry', 'calm', 'proud', 'afraid', 'jealous', 'excited', 'nervous', 'lonely', 'curious', 'grateful'] },
  { name: 'metals', label: 'a metal', emoji: '⚙️', tier: 2, words: ['iron', 'copper', 'tungsten', 'chromium', 'tin', 'zinc', 'nickel', 'aluminium', 'platinum', 'titanium'] },
  { name: 'countries', label: 'a country', emoji: '🌍', tier: 2, words: ['india', 'japan', 'brazil', 'kenya', 'france', 'canada', 'egypt', 'mexico', 'spain', 'norway', 'peru', 'nepal'] },
  { name: 'trees', label: 'a tree', emoji: '🌳', tier: 2, words: ['oak', 'pine', 'maple', 'birch', 'willow', 'cedar', 'elm', 'ash', 'beech', 'banyan', 'teak', 'yew'] },
  { name: 'shapes', label: 'a shape', emoji: '🔷', tier: 2, words: ['circle', 'square', 'triangle', 'oval', 'hexagon', 'pentagon', 'rectangle', 'diamond', 'octagon', 'cube', 'sphere', 'cone'] },
]

/** Pairs of close-but-different groups used to make Odd Word Out harder at high levels. */
export const RELATED: [string, string][] = [
  ['fruits', 'vegetables'],
  ['birds', 'insects'],
  ['instruments', 'tools'],
  ['planets', 'countries'],
  ['metals', 'tools'],
  ['sports', 'jobs'],
  ['furniture', 'tools'],
  ['trees', 'vegetables'],
  ['weather', 'feelings'],
]

/** Groups that must never be mixed in one question (birds and insects are animals too). */
export const CONFLICTS: [string, string][] = [
  ['animals', 'birds'],
  ['animals', 'insects'],
]
export const canMix = (a: string, b: string) => a !== b && !CONFLICTS.some(([x, y]) => (x === a && y === b) || (x === b && y === a))

/** Synonym pairs per tier. Pairs within a tier never share a meaning. */
export const SYNONYMS: Record<Tier, [string, string][]> = {
  0: [
    ['big', 'large'], ['small', 'little'], ['happy', 'glad'], ['fast', 'quick'], ['begin', 'start'], ['shut', 'close'], ['scared', 'afraid'],
    ['smart', 'clever'], ['mad', 'angry'], ['tired', 'sleepy'], ['shout', 'yell'], ['gift', 'present'], ['sick', 'ill'], ['rock', 'stone'], ['kind', 'nice'],
  ],
  1: [
    ['brave', 'bold'], ['rich', 'wealthy'], ['rude', 'impolite'], ['buy', 'purchase'], ['select', 'choose'], ['hurry', 'rush'], ['middle', 'centre'],
    ['correct', 'right'], ['error', 'mistake'], ['gather', 'collect'], ['below', 'under'], ['journey', 'trip'], ['answer', 'reply'], ['easy', 'simple'], ['quiet', 'silent'],
  ],
  2: [
    ['abundant', 'plentiful'], ['brief', 'short'], ['candid', 'frank'], ['diligent', 'hardworking'], ['elated', 'joyful'], ['fragile', 'delicate'], ['hostile', 'unfriendly'],
    ['immense', 'enormous'], ['novice', 'beginner'], ['obstinate', 'stubborn'], ['reluctant', 'unwilling'], ['serene', 'tranquil'], ['vacant', 'empty'], ['conceal', 'hide'], ['eager', 'keen'],
  ],
}

/** Antonym pairs per tier. Distractors come from the same tier, so no two pairs here are near-opposites of each other. */
export const ANTONYMS: Record<Tier, [string, string][]> = {
  0: [
    ['hot', 'cold'], ['big', 'small'], ['up', 'down'], ['happy', 'sad'], ['fast', 'slow'], ['day', 'night'], ['open', 'shut'], ['wet', 'dry'], ['full', 'empty'],
    ['old', 'new'], ['clean', 'dirty'], ['first', 'last'], ['loud', 'quiet'], ['early', 'late'], ['win', 'lose'], ['push', 'pull'], ['yes', 'no'], ['buy', 'sell'],
  ],
  1: [
    ['arrive', 'leave'], ['accept', 'refuse'], ['ancient', 'modern'], ['brave', 'cowardly'], ['cheap', 'expensive'], ['deep', 'shallow'], ['float', 'sink'],
    ['inside', 'outside'], ['laugh', 'cry'], ['often', 'rarely'], ['polite', 'rude'], ['remember', 'forget'], ['rough', 'smooth'], ['strong', 'weak'],
    ['success', 'failure'], ['tidy', 'messy'], ['wide', 'narrow'], ['heavy', 'light'],
  ],
  2: [
    ['abundant', 'scarce'], ['ally', 'enemy'], ['artificial', 'natural'], ['benevolent', 'malevolent'], ['cautious', 'reckless'], ['conceal', 'reveal'],
    ['generous', 'stingy'], ['humble', 'arrogant'], ['increase', 'decrease'], ['maximum', 'minimum'], ['optimist', 'pessimist'], ['permanent', 'temporary'],
    ['praise', 'criticise'], ['rigid', 'flexible'], ['transparent', 'opaque'], ['victory', 'defeat'], ['vague', 'precise'], ['ascend', 'descend'],
  ],
}

/** Rhyme families. Tier 0–1 share spelling; tier 2 mixes spellings and has eye-rhyme traps. */
export const RHYMES: Record<Tier, string[][]> = {
  0: [
    ['cat', 'hat', 'bat', 'mat', 'rat'], ['dog', 'log', 'frog', 'fog'], ['sun', 'run', 'fun', 'bun'], ['pig', 'big', 'dig', 'wig'], ['cake', 'lake', 'make', 'bake', 'snake'],
    ['king', 'ring', 'sing', 'wing'], ['bed', 'red', 'fed', 'sled'], ['hop', 'top', 'mop', 'shop'], ['bug', 'rug', 'mug', 'hug', 'jug'], ['hen', 'ten', 'pen', 'men'],
  ],
  1: [
    ['light', 'night', 'bright', 'fight', 'sight'], ['clock', 'sock', 'rock', 'block', 'lock'], ['rain', 'train', 'brain', 'chain', 'plain'], ['sound', 'round', 'ground', 'found'],
    ['bell', 'shell', 'well', 'smell', 'spell'], ['pink', 'think', 'drink', 'sink', 'wink'], ['boat', 'coat', 'goat', 'float'], ['game', 'name', 'flame', 'frame'],
    ['snail', 'mail', 'tail', 'nail', 'sail'], ['slide', 'ride', 'hide', 'wide', 'side'],
  ],
  2: [
    ['blue', 'shoe', 'through', 'true', 'flew'], ['weight', 'late', 'great', 'eight', 'plate'], ['bear', 'chair', 'where', 'hair', 'care'], ['phone', 'loan', 'bone', 'alone', 'groan'],
    ['bought', 'caught', 'taught', 'fought', 'brought'], ['laugh', 'half', 'staff', 'giraffe'], ['tough', 'stuff', 'rough', 'enough', 'puff'], ['height', 'kite', 'bite', 'white', 'quite'],
    ['bread', 'said', 'head', 'shed', 'fled'], ['cough', 'off', 'scoff', 'trough'],
  ],
}

/** Look-alike endings that do NOT rhyme with the family (tier 2 traps), by family index. */
export const RHYME_TRAPS: Record<number, string[]> = {
  0: ['glow', 'sew'],
  1: ['treat', 'meat'],
  2: ['near', 'fear'],
  3: ['gone', 'none'],
  4: ['drought', 'bough'],
  6: ['though', 'cough'],
  7: ['weight', 'freight'],
  8: ['bead', 'plead'],
}

/** Every word in the bundle, for word-chain options and "is this a real word" checks. */
export const ALL_WORDS: string[] = [
  ...new Set([
    ...GROUPS.flatMap((g) => g.words),
    ...Object.values(SYNONYMS).flatMap((ps) => ps.flat()),
    ...Object.values(ANTONYMS).flatMap((ps) => ps.flat()),
    ...Object.values(RHYMES).flatMap((fs) => fs.flat()),
  ]),
]
/** Accepted spelling variants (US/UK) that must never be shown as a misspelling. */
export const VARIANTS = ['aluminum', 'gray', 'center', 'criticize', 'ladybug']
export const WORD_SET = new Set(ALL_WORDS)
const KNOWN = new Set([...ALL_WORDS, ...VARIANTS])
/** True for any bundled word or accepted variant. */
export const isKnownWord = (w: string) => KNOWN.has(w)

/** Tier for any bundled word: the group/list tier it first appears in (falls back by length). */
export function wordTier(w: string): Tier {
  const g = GROUPS.find((x) => x.words.includes(w))
  if (g) return g.tier
  for (const t of [0, 1, 2] as Tier[]) {
    if (SYNONYMS[t].some((p) => p.includes(w)) || ANTONYMS[t].some((p) => p.includes(w)) || RHYMES[t].some((f) => f.includes(w))) return t
  }
  return w.length <= 4 ? 0 : w.length <= 6 ? 1 : 2
}

export const groupsUpTo = (t: Tier) => GROUPS.filter((g) => g.tier <= t)
export const groupOf = (w: string) => GROUPS.find((g) => g.words.includes(w))
