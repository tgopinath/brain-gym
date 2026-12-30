// Logic self-test, run with `npm test` (bundled by Vite in SSR mode, then run by Node).
// Covers the game registry, the bundled word lists and every word-game generator
// (thousands of seeded questions: exactly one right answer each), adaptive levels,
// the fit test, the coach, the weekly report, challenge links and the router.
import assert from 'node:assert/strict'

// Minimal browser globals for modules that read window/location.
const g = globalThis as unknown as Record<string, unknown>
g.window = { location: { origin: 'https://brain-gym-six.vercel.app', pathname: '/', protocol: 'https:', hash: '' } }

const { GAMES, CATEGORIES, SKILLS, gameById } = await import('../src/games/registry')
const W = await import('../src/games/language/words')
const { gen: oddGen } = await import('../src/games/language/OddWordOut')
const { gen: synGen } = await import('../src/games/language/SynonymMatch')
const { gen: oppGen } = await import('../src/games/language/Opposites')
const { gen: rhymeGen } = await import('../src/games/language/RhymeTime')
const { gen: chainGen } = await import('../src/games/language/WordChain')
const { gen: spellGen } = await import('../src/games/language/SpellingBee')
const { getDifficulty, passAccuracy } = await import('../src/lib/difficulty')
const { mulberry32 } = await import('../src/lib/random')
const { advise, startLevel } = await import('../src/lib/adaptive')
const B = await import('../src/lib/baseline')
const { coachPlan } = await import('../src/lib/coach')
const { summarise } = await import('../src/lib/report')
const { challengeLink } = await import('../src/lib/share')
const { parse, href } = await import('../src/lib/router')
const { mergeSnapshot } = await import('../src/lib/baniantree')
const R = await import('../src/lib/ranks')
const GB = await import('../src/lib/globalBoards')
type GameResult = import('../src/types').GameResult
type ProgressState = import('../src/types').ProgressState
type AgeGroup = import('../src/types').AgeGroup

let checks = 0
const ok = (cond: unknown, msg: string) => {
  checks++
  assert.ok(cond, msg)
}

// ---- Registry ----
ok(GAMES.length >= 40, `40+ games (have ${GAMES.length})`)
ok(new Set(GAMES.map((x) => x.id)).size === GAMES.length, 'game ids unique')
for (const game of GAMES) {
  ok(CATEGORIES.some((c) => c.id === game.category), `${game.id}: known category`)
  ok(SKILLS.some((s) => s.id === game.skill), `${game.id}: known skill`)
}
ok(CATEGORIES.length === 9, '9 zones')
const lang = GAMES.filter((x) => x.category === 'language')
ok(lang.length >= 4 && lang.length <= 6, `4–6 word games (have ${lang.length})`)
for (const s of B.BASELINE_STEPS) ok(gameById(s.gameId), `fit-test game ${s.gameId} exists`)

// ---- Word lists ----
const seen = new Map<string, string>()
for (const grp of W.GROUPS) {
  ok(grp.words.length >= 6, `${grp.name}: enough words`)
  for (const w of grp.words) {
    ok(!seen.has(w), `"${w}" in both ${seen.get(w)} and ${grp.name}`)
    seen.set(w, grp.name)
  }
}
for (const [a, b] of [...W.RELATED, ...W.CONFLICTS]) ok(W.GROUPS.some((x) => x.name === a) && W.GROUPS.some((x) => x.name === b), `pair ${a}/${b} names exist`)
for (const [a, b] of W.RELATED) ok(W.canMix(a, b), `related pair ${a}/${b} is mixable`)
for (const t of [0, 1, 2] as const) {
  for (const list of [W.SYNONYMS[t], W.ANTONYMS[t]]) {
    const words = list.flat()
    ok(new Set(words).size === words.length, `tier ${t}: pair words unique`)
  }
  const rh = W.RHYMES[t].flat()
  ok(new Set(rh).size === rh.length, `tier ${t}: rhyme families disjoint`)
}
for (const [i, traps] of Object.entries(W.RHYME_TRAPS)) for (const tr of traps) ok(!W.RHYMES[2][Number(i)].includes(tr), `trap ${tr} not in its family`)

// ---- Word-game generators: exactly one right answer, every time ----
const AGES: AgeGroup[] = ['kids57', 'kids810', 'kids1112', 'teen', 'adult']
const synAll = ([0, 1, 2] as const).flatMap((t) => W.SYNONYMS[t])
const antAll = ([0, 1, 2] as const).flatMap((t) => W.ANTONYMS[t])
const pairsWith = (list: [string, string][], w: string) => new Set(list.filter((p) => p.includes(w)).flat().filter((x) => x !== w))
const label = (o: { aria: string }) => o.aria
let questions = 0
for (const age of AGES) {
  for (let level = 1; level <= 10; level++) {
    const diff = getDifficulty(level, age, 'normal')
    for (let seed = 1; seed <= 60; seed++) {
      const rng = mulberry32(seed * 7919 + level * 31 + age.length)
      for (const [name, gen] of [
        ['odd', oddGen],
        ['syn', synGen],
        ['opp', oppGen],
        ['rhyme', rhymeGen],
        ['chain', chainGen],
        ['spell', spellGen],
      ] as const) {
        const q = gen(diff, rng)
        questions++
        const ids = q.options.map((o) => o.id)
        const labels = q.options.map((o) => o.aria)
        ok(q.options.length >= 3, `${name}: ≥3 options`)
        ok(new Set(ids).size === ids.length && new Set(labels).size === labels.length, `${name}: options unique`)
        ok(ids.includes(q.answerId), `${name}: answer among options`)
        const ans = q.options.find((o) => o.id === q.answerId)!
        const wrong = q.options.filter((o) => o.id !== q.answerId)
        const prompt = (q.promptAria ?? '').match(/(?:same as|opposite of|rhymes with) (\w+)\?/)?.[1]
        if (name === 'syn') {
          ok(prompt && pairsWith(synAll, prompt).has(label(ans)), `syn: ${label(ans)} is a synonym of ${prompt}`)
          for (const o of wrong) ok(!pairsWith(synAll, prompt!).has(label(o)), `syn: ${label(o)} must not be a synonym of ${prompt}`)
        }
        if (name === 'opp') {
          ok(prompt && pairsWith(antAll, prompt).has(label(ans)), `opp: ${label(ans)} is the opposite of ${prompt}`)
          for (const o of wrong) ok(!pairsWith(antAll, prompt!).has(label(o)), `opp: ${label(o)} must not be an opposite of ${prompt}`)
        }
        if (name === 'rhyme') {
          const fam = ([0, 1, 2] as const).flatMap((t) => W.RHYMES[t]).find((f) => f.includes(prompt!))!
          ok(fam.includes(label(ans)), `rhyme: ${label(ans)} rhymes with ${prompt}`)
          for (const o of wrong) ok(!fam.includes(label(o)), `rhyme: ${label(o)} must not rhyme with ${prompt}`)
        }
        if (name === 'chain') {
          const need = q.promptAria!.match(/letter (\w)\./)![1]
          ok(label(ans).startsWith(need), `chain: answer starts with ${need}`)
          for (const o of wrong) ok(!label(o).startsWith(need), `chain: ${label(o)} must not start with ${need}`)
        }
        if (name === 'spell') {
          const word = label(ans).replace(/ /g, '')
          ok(W.GROUPS.some((x) => x.words.includes(word)), `spell: ${word} is a real word`)
          for (const o of wrong) ok(!W.isKnownWord(label(o).replace(/ /g, '')), `spell: ${label(o)} must be a misspelling`)
        }
        if (name === 'odd') {
          const groupOf = (w: string) => W.GROUPS.find((x) => x.words.includes(w))!.name
          const main = new Set(wrong.map((o) => groupOf(label(o))))
          ok(main.size === 1, 'odd: the others share one group')
          const m = [...main][0]
          ok(groupOf(label(ans)) !== m && W.canMix(groupOf(label(ans)), m), `odd: ${label(ans)} is from a different, mixable group`)
        }
      }
    }
  }
}

// ---- Adaptive difficulty ----
let t0 = 1_700_000_000_000
const res = (gameId: string, level: number, accuracy: number, extra: Partial<GameResult> = {}): GameResult => ({
  id: String(t0),
  gameId,
  category: 'memory',
  level,
  score: 100,
  correct: Math.round(accuracy * 10),
  wrong: 10 - Math.round(accuracy * 10),
  accuracy,
  durationMs: 60_000,
  stars: accuracy >= passAccuracy(level) ? 2 : 0,
  passed: accuracy >= passAccuracy(level),
  xp: 10,
  coins: 1,
  hintsUsed: 0,
  at: (t0 += 60_000),
  ...extra,
})
ok(advise([res('card-match', 3, 1)], 'card-match', 3, 4).dir === 'up', 'aced → up')
ok(advise([res('card-match', 3, 1)], 'card-match', 3, 4).level === 4, 'aced → level 4')
ok(advise([res('card-match', 3, 1)], 'card-match', 3, 3).dir === 'same', 'cannot go above unlocked')
ok(advise([res('card-match', 3, 0.3), res('card-match', 3, 0.2)], 'card-match', 3, 3).dir === 'down', 'two fails → down')
ok(advise([res('card-match', 1, 0.3), res('card-match', 1, 0.2)], 'card-match', 1, 1).level === 1, 'never below 1')
ok(advise([res('card-match', 3, 0.3)], 'card-match', 3, 3).dir === 'same', 'one fail → same')
ok(advise([res('card-match', 3, 0.8), res('card-match', 3, 0.85)], 'card-match', 3, 4).dir === 'up', 'two comfortable passes → up')
ok(advise([res('card-match', 3, 1, { hintsUsed: 3 })], 'card-match', 3, 4).dir === 'same', 'aced with many hints → same')
ok(advise([res('card-match', 3, 1, { daily: true })], 'card-match', 3, 4).dir === 'same', 'daily rounds ignored')
ok(startLevel([], 'card-match', 5).level === 5, 'start at highest open level')
ok(startLevel([res('card-match', 5, 0.2), res('card-match', 5, 0.3)], 'card-match', 5).level === 4, 'start one lower after two fails')

// ---- Fit test ----
ok(B.levelForScore(95) === 4 && B.levelForScore(80) === 3 && B.levelForScore(60) === 2 && B.levelForScore(10) === 1, 'score → starting level')
ok(B.stepScore(res('reaction-test', 3, 1, { avgReactionMs: 280 }), 1) === 100, 'fast + accurate reaction = 100')
ok(B.stepScore(res('reaction-test', 3, 1, { avgReactionMs: 500 }), 1.8) > B.stepScore(res('reaction-test', 3, 1, { avgReactionMs: 500 }), 1), 'young players get a time allowance')
const empty = (): ProgressState => ({ xp: 0, coins: 0, unlocked: { 'card-match': 6 }, bests: {}, history: [], achievements: {}, playedDays: [], dailyDone: {}, dailyRewarded: [], claimedMissions: [], notifications: [], targetsFound: 0 })
const base = B.makeBaseline({ memory: 92, focus: 40, logic: 76, speed: 60, language: 88 })
const applied = B.applyBaseline(empty(), base, (s) => GAMES.filter((x) => x.skill === s).map((x) => x.id))
ok(applied.unlocked['card-match'] === 6, 'fit test never lowers a level')
ok(applied.unlocked['sequence-recall'] === 4, 'memory games start at 4')
ok((applied.unlocked['find-different'] ?? 1) === 1, 'focus games start at 1')
ok(applied.unlocked['shape-rotation'] === 3, 'logic level also applies to spatial games')
ok(applied.unlocked['synonym-match'] === 3 && applied.unlocked['word-scramble'] === 3, 'language level applies to word games')
ok(applied.baseline === base, 'baseline stored')

// ---- Coach ----
const p1 = empty()
const plan = coachPlan('p1', p1, '2026-12-15')
ok(plan.items.length === 3, 'coach: 3 games')
ok(new Set(plan.items.map((i) => i.skill.id)).size === 3, 'coach: 3 different skills')
ok(plan.tip.body.length > 10, 'coach: has a tip')
ok(JSON.stringify(coachPlan('p1', p1, '2026-12-15').items.map((i) => i.game.id)) === JSON.stringify(plan.items.map((i) => i.game.id)), 'coach: stable for the day')
const strong = empty()
for (const game of GAMES.filter((x) => x.skill !== 'speed')) strong.history.push(res(game.id, 5, 1))
strong.history.push(res('reaction-test', 5, 0.3))
ok(coachPlan('p1', strong, '2026-12-15').items[0].skill.id === 'speed', 'coach: weakest skill comes first')
ok(!/iq|scientif|clinical|proven/i.test(JSON.stringify(coachPlan('p1', strong).tip)), 'coach: no scientific claims')

// ---- Weekly report ----
const now = new Date(2026, 11, 16, 12) // Wednesday
const hist: GameResult[] = [
  res('card-match', 2, 0.9, { at: new Date(2026, 11, 14, 9).getTime(), durationMs: 120_000 }), // Mon this week
  res('card-match', 2, 0.7, { at: new Date(2026, 11, 16, 9).getTime(), durationMs: 180_000 }), // Wed
  res('card-match', 2, 0.5, { at: new Date(2026, 11, 9, 9).getTime(), durationMs: 60_000 }), // last week
]
const wk = summarise(hist, 0, now)
ok(wk.games === 2 && wk.minutes === 5 && wk.activeDays === 2, 'report: this week totals')
ok(wk.perDay[0].minutes === 2 && wk.perDay[2].minutes === 3, 'report: minutes per day, Monday first')
ok(summarise(hist, 1, now).games === 1, 'report: last week')
ok(wk.skills.memory !== null && wk.skills.speed === null, 'report: per-skill averages')

// ---- Challenge links + router ----
const link = challengeLink('quick-math', { seed: 12345, level: 4, score: 640, by: 'Asha' })
ok(link.startsWith('https://brain-gym-six.vercel.app/#/play/quick-math?'), 'challenge link base')
const route = parse(link.split('#')[1])
ok(route.name === 'play' && route.id === 'quick-math' && route.level === 4 && route.challenge?.seed === 12345 && route.challenge.vs === 640 && route.challenge.by === 'Asha', 'challenge link parses')
ok(href(route) === '#' + link.split('#')[1], 'router round-trip')
ok(parse('#/report').name === 'report' && parse('#/baseline').name === 'baseline', 'new routes parse')
ok(parse('#/play/x?seed=abc').name === 'play' && !(parse('#/play/x?seed=abc') as { challenge?: unknown }).challenge, 'bad seed ignored')

// ---- Cloud save keeps the fit test ----
const merged = mergeSnapshot(empty(), { v: 1, xp: 0, coins: 0, targetsFound: 0, unlocked: {}, achievements: [], baseline: base })
ok(merged.baseline?.at === base.at, 'cloud snapshot restores the fit test')

// ---- Leaderboards (pure logic; rules are tested in the emulator by `npm run test:rules`) ----
{
  const now = new Date('2026-12-16T10:00:00') // a Wednesday
  ok(R.weekKey(now) === '2026-12-14', 'week key is Monday')
  ok(R.weekKey(new Date('2026-12-20T23:00:00')) === '2026-12-14' && R.weekKey(new Date('2026-12-21T00:30:00')) === '2026-12-21', 'week key rolls over Monday 00:00')
  const p = empty()
  p.xp = 500
  p.history = [res('card-match', 3, 0.9, { at: new Date('2026-12-13T10:00').getTime(), xp: 40 }), res('card-match', 3, 0.9, { at: new Date('2026-12-15T10:00').getTime(), xp: 25 }), res('quick-math', 2, 0.8, { at: new Date('2026-12-16T09:00').getTime(), xp: 15 })]
  const st = R.statsOf(p, now)
  ok(st.xp === 500 && st.weekXp === 40 && st.weekKey === '2026-12-14', 'stats: total XP and this week only')
  ok(Number.isInteger(st.brain) && st.brain >= 0 && st.brain <= 100, 'brain score is an int 0..100')
  ok(R.statsOf({ ...empty(), xp: 99_999_999 }, now).xp === R.LIMITS.xp, 'XP clamped to the rules limit')
  ok(R.cleanName('  Asha   K  ') === 'Asha K' && R.cleanName('me@mail.com') === 'memail.com' && R.cleanName('x'.repeat(30)).length === 16 && R.cleanName('<b>') === 'b', 'nickname cleaned')
  ok([...Array(200)].every(() => R.isCode(R.newCode())), 'generated codes valid')
  ok(!R.isCode('ABCDE1') && !R.isCode('abcdef') && !R.isCode('ABCDE') && R.isCode('XYZ234'), 'code validation matches the rules alphabet')
  const row = (pid: string, name: string, xp: number, weekXp: number, wk: string, brain: number) => ({ pid, name, avatar: '🦊', code: 'AAAAAA', friends: [], xp, weekXp, weekKey: wk, brain })
  const rows = [row('a', 'Asha', 300, 50, '2026-12-14', 70), row('b', 'Ben', 500, 90, '2026-12-07', 60), row('c', 'Cleo', 300, 50, '2026-12-14', 80)]
  const byWeek = R.ranked(rows, 'weekXp', '2026-12-14')
  ok(byWeek[0].row.pid === 'a' && byWeek[0].rank === 1 && byWeek[1].rank === 1 && byWeek[2].row.pid === 'b' && byWeek[2].value === 0 && byWeek[2].rank === 3, 'weekly ranks: ties share a rank, old weeks count 0')
  ok(R.ranked(rows, 'xp')[0].row.pid === 'b' && R.ranked(rows, 'brain')[0].row.pid === 'c', 'all-time and brain ranks')
  ok(R.inviteLink('XYZ234') === 'https://brain-gym-six.vercel.app/#/ranks?add=XYZ234', 'invite link')
  const r2 = parse(R.inviteLink('xyz234').split('#')[1])
  ok(r2.name === 'ranks' && r2.add === 'XYZ234', 'invite link parses (upper-cased)')
  ok(parse('#/ranks').name === 'ranks' && !(parse('#/ranks') as { add?: string }).add, 'ranks route')
}

// ---- Everyone boards (shared Baniantree leaderboards; caps must match boards.json on the games site) ----
{
  const now = new Date('2026-12-16T10:00:00') // a Wednesday
  ok(GB.BOARDS.map((b) => b.id).join() === 'brain-xp,brain-score,brain-reaction', 'global boards: ids')
  ok(GB.BOARD_BY_ID['brain-xp'].max === 10_000_000 && GB.BOARD_BY_ID['brain-score'].max === 100 && GB.BOARD_BY_ID['brain-reaction'].min === 100, 'global boards: caps')
  const p = empty()
  p.xp = 500
  p.history = [
    res('card-match', 3, 0.9, { at: new Date('2026-12-13T10:00').getTime(), xp: 40 }), // last week
    res('card-match', 3, 0.9, { at: new Date('2026-12-15T10:00').getTime(), xp: 25 }), // Tuesday
    res('quick-math', 2, 0.8, { at: new Date('2026-12-16T09:00').getTime(), xp: 15 }), // today
  ]
  const posts = GB.progressPosts(p, now)
  const find = (board: string, period?: string) => posts.find((x) => x.board === board && (period ? x.opts?.periods?.[0] === period : true))
  ok(find('brain-xp', 'all')?.value === 500, 'global boards: total XP posts to all time only')
  ok(find('brain-xp', 'week')?.value === 40, 'global boards: this week’s XP posts to the week')
  ok(find('brain-xp', 'day')?.value === 15 && GB.dayXp(p, now) === 15, 'global boards: today’s XP posts to the day')
  const brain = R.statsOf(p, now).brain
  ok(brain >= 1 ? find('brain-score')?.value === brain && !find('brain-score')?.opts : !find('brain-score'), 'global boards: brain score posts when 1..100')
  ok(GB.progressPosts(empty(), now).length === 0, 'global boards: a new profile posts nothing')
  ok(GB.progressPosts({ ...empty(), xp: 99_999_999 }, now).find((x) => x.opts?.periods?.[0] === 'all')?.value === 10_000_000, 'global boards: XP clamped to the cap')
  ok(GB.roundPosts({ gameId: 'reaction-test', bestReactionMs: 231.4 })[0]?.value === 231 && GB.roundPosts({ gameId: 'reaction-test', bestReactionMs: 231 })[0].board === 'brain-reaction', 'global boards: Reaction Test posts its fastest tap')
  ok(GB.roundPosts({ gameId: 'reaction-test', bestReactionMs: 80 }).length === 0 && GB.roundPosts({ gameId: 'reaction-test', bestReactionMs: 9000 }).length === 0, 'global boards: reaction outside 100–5,000 ms is not posted')
  ok(GB.roundPosts({ gameId: 'reaction-test' }).length === 0 && GB.roundPosts({ gameId: 'quick-math', bestReactionMs: 300 }).length === 0, 'global boards: other games post no reaction time')
  ok(gameById(GB.REACTION_GAME)?.id === 'reaction-test', 'global boards: the reaction game exists')
  ok(GB.formatValue('brain-reaction', 231) === '231 ms' && GB.formatValue('brain-xp', 1500) === `${(1500).toLocaleString()} XP`, 'global boards: values formatted')
}

console.log(`selftest: ${checks} checks passed (${questions} generated word questions, ${GAMES.length} games, ${CATEGORIES.length} zones)`)
