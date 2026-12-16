import type { Firestore } from 'firebase/firestore'
import type { Auth } from 'firebase/auth'
import { MAX_FRIENDS, isCode, newCode, newPid, weekKey, type Membership, type Metric, type RankRow, type RankStats } from './ranks'

/**
 * Leaderboards in the cloud: Firebase project gopinath-apps, Firestore collections bg_players and
 * bg_codes only (rules: the "BRAIN GYM" block in firestore.rules), anonymous sign-in. The web config
 * comes from the VITE_FIREBASE_CONFIG build variable (JSON). Without it the Ranks screen says
 * "not connected" and the rest of the app is unchanged. This file is code-split: it loads only
 * when the Ranks screen opens.
 */

const PLAYERS = 'bg_players'
const CODES = 'bg_codes'

function readConfig(): Record<string, string> | null {
  try {
    const raw = import.meta.env.VITE_FIREBASE_CONFIG as string | undefined
    const c = raw ? (JSON.parse(raw) as Record<string, string>) : null
    return c && c.apiKey && c.projectId ? c : null
  } catch {
    return null
  }
}

export const configured = () => readConfig() !== null

type FS = typeof import('firebase/firestore')
let ready: Promise<{ db: Firestore; auth: Auth; F: FS; uid: string }> | null = null

function conn() {
  if (!ready) {
    ready = (async () => {
      const cfg = readConfig()
      if (!cfg) throw new Error('not-configured')
      const [{ initializeApp, getApps }, A, F] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')])
      const app = getApps().find((a) => a.name === 'braingym') ?? initializeApp(cfg, 'braingym')
      const auth = A.getAuth(app)
      const db = F.getFirestore(app)
      const emu = import.meta.env.VITE_FIREBASE_EMULATOR as string | undefined // e.g. "127.0.0.1" for local tests
      if (emu) {
        A.connectAuthEmulator(auth, `http://${emu}:9199`, { disableWarnings: true })
        F.connectFirestoreEmulator(db, emu, 8181)
      }
      await auth.authStateReady()
      const user = auth.currentUser ?? (await A.signInAnonymously(auth)).user
      return { db, auth, F, uid: user.uid }
    })()
    ready.catch(() => {
      ready = null
    })
  }
  return ready
}

const toRow = (pid: string, d: Record<string, unknown>): RankRow => ({
  pid,
  name: String(d.name ?? 'Player'),
  avatar: String(d.avatar ?? '🙂'),
  code: String(d.code ?? ''),
  friends: Array.isArray(d.friends) ? (d.friends as string[]) : [],
  xp: Number(d.xp) || 0,
  weekXp: Number(d.weekXp) || 0,
  weekKey: String(d.weekKey ?? ''),
  brain: Number(d.brain) || 0,
})

export async function getRow(pid: string): Promise<RankRow | null> {
  const { db, F } = await conn()
  const s = await F.getDoc(F.doc(db, PLAYERS, pid))
  return s.exists() ? toRow(pid, s.data()) : null
}

/** Join: claim a free friend code, then create the public row. */
export async function join(name: string, avatar: string, stats: RankStats): Promise<Membership> {
  const { db, F, uid } = await conn()
  const pid = newPid()
  for (let i = 0; i < 8; i++) {
    const code = newCode()
    const batch = F.writeBatch(db)
    // Rules allow creating a code only if it doesn't exist yet, so a clash fails the whole batch.
    batch.set(F.doc(db, CODES, code), { pid, owner: uid })
    batch.set(F.doc(db, PLAYERS, pid), { owner: uid, name, avatar, code, friends: [], ...stats, updatedAt: F.serverTimestamp() })
    try {
      await batch.commit()
      return { pid, code, name }
    } catch (e) {
      if ((e as { code?: string }).code !== 'permission-denied') throw e
    }
  }
  throw new Error('Could not get a friend code. Try again.')
}

/** Post the latest numbers. XP never goes down on the board (rules enforce it), so a local reset keeps the old best. */
export async function push(m: Membership, avatar: string, s: RankStats): Promise<RankRow | null> {
  const { db, F } = await conn()
  const ref = F.doc(db, PLAYERS, m.pid)
  const cur = await F.getDoc(ref)
  if (!cur.exists()) return null
  const old = toRow(m.pid, cur.data())
  const next = {
    name: m.name,
    avatar,
    xp: Math.max(old.xp, s.xp),
    weekKey: s.weekKey,
    weekXp: old.weekKey === s.weekKey ? Math.max(old.weekXp, s.weekXp) : s.weekXp,
    brain: s.brain,
    updatedAt: F.serverTimestamp(),
  }
  await F.updateDoc(ref, next)
  return { ...old, ...next }
}

/** Top players worldwide for a metric, plus my rank (counted on the server) when I'm not in the list. */
export async function top(metric: Metric, me: RankRow | null, n = 50): Promise<{ rows: RankRow[]; myRank: number | null }> {
  const { db, F } = await conn()
  const col = F.collection(db, PLAYERS)
  const wk = weekKey()
  const q = metric === 'weekXp' ? F.query(col, F.where('weekKey', '==', wk), F.orderBy('weekXp', 'desc'), F.limit(n)) : F.query(col, F.orderBy(metric, 'desc'), F.limit(n))
  const rows = (await F.getDocs(q)).docs.map((d) => toRow(d.id, d.data()))
  let myRank: number | null = null
  if (me && !rows.some((r) => r.pid === me.pid)) {
    const mine = metric === 'weekXp' ? (me.weekKey === wk ? me.weekXp : 0) : me[metric]
    const above = metric === 'weekXp' ? F.query(col, F.where('weekKey', '==', wk), F.where('weekXp', '>', mine)) : F.query(col, F.where(metric, '>', mine))
    myRank = (await F.getCountFromServer(above)).data().count + 1
  }
  return { rows, myRank }
}

/** My friends' rows (the people I added), fetched 30 at a time. */
export async function friendRows(me: RankRow): Promise<RankRow[]> {
  const { db, F } = await conn()
  const ids = me.friends.filter((x) => x !== me.pid)
  const out: RankRow[] = []
  for (let i = 0; i < ids.length; i += 30) {
    const q = F.query(F.collection(db, PLAYERS), F.where(F.documentId(), 'in', ids.slice(i, i + 30)))
    for (const d of (await F.getDocs(q)).docs) out.push(toRow(d.id, d.data()))
  }
  return out
}

export type AddResult = 'added' | 'already' | 'self' | 'unknown' | 'full' | 'bad-code'

export async function addFriend(me: RankRow, code: string): Promise<AddResult> {
  const c = code.toUpperCase().trim()
  if (!isCode(c)) return 'bad-code'
  if (c === me.code) return 'self'
  const { db, F } = await conn()
  const s = await F.getDoc(F.doc(db, CODES, c))
  if (!s.exists()) return 'unknown'
  const pid = String(s.data().pid)
  if (me.friends.includes(pid)) return 'already'
  if (me.friends.length >= MAX_FRIENDS) return 'full'
  await F.updateDoc(F.doc(db, PLAYERS, me.pid), { friends: F.arrayUnion(pid), updatedAt: F.serverTimestamp() })
  me.friends = [...me.friends, pid]
  return 'added'
}

export async function removeFriend(me: RankRow, pid: string) {
  const { db, F } = await conn()
  await F.updateDoc(F.doc(db, PLAYERS, me.pid), { friends: F.arrayRemove(pid), updatedAt: F.serverTimestamp() })
  me.friends = me.friends.filter((x) => x !== pid)
}

/** Leave the leaderboards: deletes my public row and my friend code. */
export async function leave(m: Membership) {
  const { db, F } = await conn()
  const batch = F.writeBatch(db)
  batch.delete(F.doc(db, PLAYERS, m.pid))
  batch.delete(F.doc(db, CODES, m.code))
  await batch.commit()
}
