// Firestore rules test for the BRAIN GYM block. Run with `npm run test:rules`
// (starts the Firestore emulator on port 8181; needs Java 21+).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, collection, query, orderBy, limit, getDocs, where, serverTimestamp, arrayUnion } from 'firebase/firestore'

const env = await initializeTestEnvironment({
  projectId: 'demo-brain-gym',
  firestore: { host: '127.0.0.1', port: 8181, rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
})

let n = 0
const t = async (name, fn) => {
  await fn()
  n++
  console.log('  ok', name)
}

const row = (owner, code, extra = {}) => ({ owner, name: 'Asha', avatar: '🦊', code, friends: [], xp: 120, weekXp: 40, weekKey: '2026-12-14', brain: 61, updatedAt: serverTimestamp(), ...extra })
const join = (db, uid, pid, code, extra) => {
  const b = writeBatch(db)
  b.set(doc(db, 'bg_codes', code), { pid, owner: uid })
  b.set(doc(db, 'bg_players', pid), row(uid, code, extra))
  return b.commit()
}

const alice = env.authenticatedContext('alice').firestore()
const bob = env.authenticatedContext('bob').firestore()
const anon = env.unauthenticatedContext().firestore()

await t('signed-in player can join (code + row in one batch)', () => assertSucceeds(join(alice, 'alice', 'pA', 'ABCDEF')))
await t('nobody can take an existing code', () => assertFails(join(bob, 'bob', 'pB', 'ABCDEF')))
await t('signed-out user cannot join', () => assertFails(join(anon, 'x', 'pX', 'XYZ234')))
await t('row must point at its own code', async () => {
  await assertSucceeds(setDoc(doc(bob, 'bg_codes', 'BBBBBB'), { pid: 'pB', owner: 'bob' }))
  await assertFails(setDoc(doc(bob, 'bg_players', 'pOther'), row('bob', 'BBBBBB')))
  await assertSucceeds(setDoc(doc(bob, 'bg_players', 'pB'), row('bob', 'BBBBBB', { name: 'Ben' })))
})
await t('cannot create a row owned by someone else', async () => {
  await assertSucceeds(setDoc(doc(bob, 'bg_codes', 'CCCCCC'), { pid: 'pC', owner: 'bob' }))
  await assertFails(setDoc(doc(bob, 'bg_players', 'pC'), row('alice', 'CCCCCC')))
})
await t('bad codes, names, extra fields and out-of-range scores are refused', async () => {
  await assertFails(setDoc(doc(bob, 'bg_codes', 'abc'), { pid: 'p', owner: 'bob' }))
  await assertFails(setDoc(doc(bob, 'bg_codes', 'DDDDD1'), { pid: 'p', owner: 'bob' })) // 1 is not in the alphabet
  for (const extra of [{ name: '' }, { name: 'a@b.com' }, { name: 'x'.repeat(17) }, { xp: -1 }, { xp: 1.5 }, { brain: 101 }, { weekXp: 2000000 }, { weekKey: 'monday' }, { email: 'a@b.c' }, { friends: Array(101).fill('p') }]) {
    await assertFails(setDoc(doc(bob, 'bg_players', 'pC'), row('bob', 'CCCCCC', extra)))
  }
})
await t('anyone (even signed out) can read the boards and look up a code', async () => {
  await assertSucceeds(getDocs(query(collection(anon, 'bg_players'), orderBy('xp', 'desc'), limit(50))))
  await assertSucceeds(getDocs(query(collection(anon, 'bg_players'), where('weekKey', '==', '2026-12-14'), orderBy('weekXp', 'desc'))))
  const c = await assertSucceeds(getDoc(doc(anon, 'bg_codes', 'ABCDEF')))
  assert.equal(c.data().pid, 'pA')
})
await t('codes cannot be listed', () => assertFails(getDocs(collection(anon, 'bg_codes'))))
await t('owner can raise scores, rename and add friends', () =>
  assertSucceeds(updateDoc(doc(alice, 'bg_players', 'pA'), { xp: 300, weekXp: 90, brain: 55, name: 'Asha K', friends: arrayUnion('pB'), updatedAt: serverTimestamp() })),
)
await t('total XP can never go down', () => assertFails(updateDoc(doc(alice, 'bg_players', 'pA'), { xp: 10, updatedAt: serverTimestamp() })))
await t('weekly XP only goes down when the week changes', async () => {
  await assertFails(updateDoc(doc(alice, 'bg_players', 'pA'), { weekXp: 5, updatedAt: serverTimestamp() }))
  await assertSucceeds(updateDoc(doc(alice, 'bg_players', 'pA'), { weekXp: 5, weekKey: '2026-12-21', updatedAt: serverTimestamp() }))
})
await t('code and owner are fixed', async () => {
  await assertFails(updateDoc(doc(alice, 'bg_players', 'pA'), { code: 'ZZZZZZ', updatedAt: serverTimestamp() }))
  await assertFails(updateDoc(doc(alice, 'bg_players', 'pA'), { owner: 'bob', updatedAt: serverTimestamp() }))
})
await t('updatedAt must be the server time', () => assertFails(updateDoc(doc(alice, 'bg_players', 'pA'), { xp: 400, updatedAt: new Date(0) })))
await t("others cannot touch my row or my code", async () => {
  await assertFails(updateDoc(doc(bob, 'bg_players', 'pA'), { xp: 999999, updatedAt: serverTimestamp() }))
  await assertFails(deleteDoc(doc(bob, 'bg_players', 'pA')))
  await assertFails(deleteDoc(doc(bob, 'bg_codes', 'ABCDEF')))
  await assertFails(setDoc(doc(bob, 'bg_codes', 'ABCDEF'), { pid: 'pB', owner: 'bob' }))
})
await t('owner can leave (delete row and code)', async () => {
  const b = writeBatch(alice)
  b.delete(doc(alice, 'bg_players', 'pA'))
  b.delete(doc(alice, 'bg_codes', 'ABCDEF'))
  await assertSucceeds(b.commit())
})
await t('other collections stay closed to Brain Gym users', () => assertFails(setDoc(doc(alice, 'players', 'x'), { a: 1 })))

await env.cleanup()
console.log(`rules: ${n} tests passed`)
