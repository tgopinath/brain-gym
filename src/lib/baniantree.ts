import type { Baseline, ProgressState } from '../types'
import { MAX_LEVEL } from './difficulty'
import { ACHIEVEMENTS } from './achievements'
import { gameById } from '../games/registry'

/**
 * Baniantree account (games.baniantreee.com). When Brain Gym runs inside the games site, the SDK
 * (loaded in index.html) gives the player trophies when they earn badges, posts their XP as the best
 * score, and keeps a small progress snapshot in their account (merged by max on load). On its own the
 * SDK keeps these in this browser. Everything is optional: no SDK, no change.
 */
interface BaniantreeSDK {
  ready(): Promise<{ embedded: boolean }>
  trophy(id: string, title: string, emoji: string): Promise<boolean>
  score(n: number): Promise<boolean>
  save(data: unknown): Promise<boolean>
  load(): Promise<unknown>
}
const sdk = () => (window as unknown as { Baniantree?: BaniantreeSDK }).Baniantree

export interface AccountSnapshot {
  v: 1
  xp: number
  coins: number
  targetsFound: number
  unlocked: Record<string, number>
  achievements: string[]
  /** Fit-test result, so the skill profile follows the player to other devices. */
  baseline?: Baseline
}

/** Badges that become account trophies, with kid-friendly titles. */
const TROPHIES: Record<string, string> = {
  'first-game': 'First game played',
  'memory-master': 'Memory master',
  'logic-legend': 'Logic legend',
  'perfect-brain': 'Perfect score',
  'puzzle-pro': 'Puzzle pro',
  'three-stars': 'Star collector',
  'all-rounder': 'Tried every kind of game',
  'streak-7': 'Seven days in a row',
  'level-5': 'Reached level 5',
  'games-50': '50 games played',
}

const awarded = new Set<string>()
let posted = 0

/** Award trophies for earned badges and post XP as the best score. Safe to call often. */
export function btCheck(p: ProgressState) {
  try {
    const bt = sdk()
    if (!bt) return
    for (const a of ACHIEVEMENTS) {
      const title = TROPHIES[a.id]
      if (title && p.achievements[a.id] && !awarded.has(a.id)) {
        awarded.add(a.id)
        void bt.trophy(a.id, title, a.icon)
      }
    }
    if (p.xp > posted) {
      posted = p.xp
      void bt.score(p.xp)
    }
  } catch {
    /* the account is optional */
  }
}

const snapshot = (p: ProgressState): AccountSnapshot => ({
  v: 1,
  xp: p.xp,
  coins: p.coins,
  targetsFound: p.targetsFound,
  unlocked: p.unlocked,
  achievements: Object.keys(p.achievements),
  ...(p.baseline ? { baseline: p.baseline } : {}),
})

let timer: number | undefined
/** Debounced cloud save; only call after btLoad() said embedded and its data was merged. */
export function btSave(p: ProgressState) {
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    try {
      void sdk()?.save(snapshot(p))
    } catch {
      /* ignore */
    }
  }, 1500)
}

/** Waits for the SDK script, then returns {embedded, data}; never rejects. */
export function btLoad(): Promise<{ embedded: boolean; data: AccountSnapshot | null }> {
  const none = { embedded: false, data: null }
  return new Promise<void>((resolve) => {
    if (sdk()) return resolve()
    const tag = document.getElementById('btsdk')
    if (!tag) return resolve()
    tag.addEventListener('load', () => resolve())
    tag.addEventListener('error', () => resolve())
  })
    .then(async () => {
      const bt = sdk()
      if (!bt) return none
      const r = await bt.ready()
      if (!r.embedded) return none
      const d = (await bt.load()) as AccountSnapshot | null
      return { embedded: true, data: d && d.v === 1 ? d : null }
    })
    .catch(() => none)
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

/** Merge an account snapshot into local progress, only ever raising it. Returns the same object if nothing changed. */
export function mergeSnapshot(p: ProgressState, d: AccountSnapshot): ProgressState {
  let changed = false
  const n: ProgressState = structuredClone(p)
  for (const k of ['xp', 'coins', 'targetsFound'] as const) {
    if (num(d[k]) > n[k]) {
      n[k] = num(d[k])
      changed = true
    }
  }
  for (const [id, lvl] of Object.entries(d.unlocked ?? {})) {
    const v = Math.min(MAX_LEVEL, Math.floor(num(lvl)))
    if (gameById(id) && v > (n.unlocked[id] ?? 0)) {
      n.unlocked[id] = v
      changed = true
    }
  }
  for (const id of Array.isArray(d.achievements) ? d.achievements : []) {
    if (ACHIEVEMENTS.some((a) => a.id === id) && !n.achievements[id]) {
      n.achievements[id] = Date.now()
      changed = true
    }
  }
  const b = d.baseline
  if (b && typeof b.at === 'number' && b.scores && b.levels && (!n.baseline || b.at > n.baseline.at)) {
    n.baseline = b
    changed = true
  }
  return changed ? n : p
}
