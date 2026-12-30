import { ArrowLeft, Copy, LogOut, RefreshCw, Share2, UserPlus, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Empty } from '../components/ui'
import { GlobalBoards } from '../components/GlobalBoards'
import { METRICS, cleanName, inviteLink, loadMembership, ranked, saveMembership, statsOf, weekKey, type Membership, type Metric, type RankRow } from '../lib/ranks'
import { href } from '../lib/router'
import { shareLink } from '../lib/share'
import { useActive } from '../store/AppContext'

type Cloud = typeof import('../lib/ranksCloud')
type Scope = 'friends' | 'global'

const ADD_MSG: Record<string, string> = {
  added: 'Friend added.',
  already: 'Already on your friends board.',
  self: 'That’s your own code.',
  unknown: 'No player has that code.',
  full: 'Your friends board is full (100).',
  'bad-code': 'Codes are 6 letters and numbers.',
}

/**
 * Leaderboards. Everyone: the shared Baniantree boards (XP, brain score, reaction time; no sign-up,
 * src/components/GlobalBoards.tsx). Friends: the people you added by friend code, on Brain Gym's own
 * bg_players / bg_codes collections, which only work once that backend is switched on (see README).
 */
export function Ranks({ add }: { add?: string }) {
  const { profile, progress } = useActive()
  const [cloud, setCloud] = useState<Cloud | null>(null)
  const [mem, setMem] = useState<Membership | null>(() => loadMembership(profile.id))
  const [me, setMe] = useState<RankRow | null>(null)
  const [scope, setScope] = useState<Scope>(mem ? 'friends' : 'global')
  const [metric, setMetric] = useState<Metric>('weekXp')
  const [rows, setRows] = useState<RankRow[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'off' | 'error'>('loading')
  const [name, setName] = useState(() => cleanName(profile.name) || 'Player')
  const [code, setCode] = useState(add ?? '')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const stats = useMemo(() => statsOf(progress), [progress])
  const wk = weekKey()

  useEffect(() => {
    void import('../lib/ranksCloud').then((c) => {
      setCloud(c)
      if (!c.configured()) setState('off')
    })
  }, [])

  // Signed in to the board: refresh my row with the latest numbers.
  useEffect(() => {
    if (!cloud || !cloud.configured() || !mem) return
    let off = false
    cloud
      .push(mem, profile.avatar, stats)
      .then((r) => {
        if (off) return
        if (!r) {
          // My row was deleted (left on another device): forget the membership.
          saveMembership(profile.id, null)
          setMem(null)
          setScope('global')
        } else setMe(r)
      })
      .catch(() => !off && setState('error'))
    return () => {
      off = true
    }
  }, [cloud, mem, stats])

  const load = useCallback(async () => {
    if (!cloud || !cloud.configured()) return
    setState('loading')
    try {
      if (scope !== 'friends' || !me) return
      setRows([me, ...(await cloud.friendRows(me))])
      setState('ready')
    } catch {
      setState('error')
    }
  }, [cloud, scope, me])

  useEffect(() => {
    void load()
  }, [load])

  // Invite link (#/ranks?add=CODE): add the friend once I'm on the board.
  useEffect(() => {
    if (!cloud || !me || !add) return
    void cloud.addFriend(me, add).then((r) => {
      setMsg(ADD_MSG[r])
      if (r === 'added') {
        setMe({ ...me })
        setScope('friends')
      }
      history.replaceState(null, '', href({ name: 'ranks' }))
    })
  }, [cloud, me?.pid, add])

  const join = async () => {
    if (!cloud) return
    const n = cleanName(name)
    if (!n) return setMsg('Pick a nickname first.')
    setBusy(true)
    try {
      const m = await cloud.join(n, profile.avatar, stats)
      saveMembership(profile.id, m)
      setMe({ pid: m.pid, code: m.code, name: n, avatar: profile.avatar, friends: [], ...stats })
      setMem(m)
      setScope('friends')
      setMsg('You’re on the leaderboards.')
    } catch {
      setMsg('Couldn’t join right now. Check your connection.')
    } finally {
      setBusy(false)
    }
  }

  const addByCode = async () => {
    if (!cloud || !me) return
    setBusy(true)
    try {
      const r = await cloud.addFriend(me, code)
      setMsg(ADD_MSG[r])
      if (r === 'added') {
        setCode('')
        setMe({ ...me })
      }
    } catch {
      setMsg('Couldn’t add right now.')
    } finally {
      setBusy(false)
    }
  }

  const remove = async (pid: string) => {
    if (!cloud || !me) return
    await cloud.removeFriend(me, pid).catch(() => setMsg('Couldn’t remove right now.'))
    setMe({ ...me })
  }

  const leave = async () => {
    if (!cloud || !mem || !confirm('Leave the leaderboards? Your nickname and scores are deleted from the boards. Your progress on this device stays.')) return
    await cloud.leave(mem).catch(() => {})
    saveMembership(profile.id, null)
    setMem(null)
    setMe(null)
    setScope('global')
  }

  const invite = async () => {
    if (!me) return
    const r = await shareLink(`Add me on Brain Gym! My friend code is ${me.code}.`, inviteLink(me.code))
    if (r === 'copied') setMsg('Invite link copied.')
  }

  const list = ranked(rows, metric, wk)
  const unit = METRICS.find((m) => m.id === metric)!.unit

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-6 pb-8">
      <div className="flex items-center gap-2">
        <a href={href({ name: 'stats' })} className="grid size-10 place-items-center rounded-2xl bg-white shadow-soft" aria-label="Back to progress">
          <ArrowLeft size={20} />
        </a>
        <h1 className="text-3xl font-bold">Leaderboards</h1>
      </div>

      {msg && (
        <div role="status" className="flex items-center justify-between gap-3 rounded-2xl bg-primary-soft px-4 py-3 text-sm font-bold">
          {msg}
          <button className="text-muted" onClick={() => setMsg(null)} aria-label="Dismiss">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="flex gap-2" role="tablist" aria-label="Who">
        {(['friends', 'global'] as Scope[]).map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={scope === s}
            onClick={() => setScope(s)}
            className={`min-h-11 flex-1 rounded-2xl px-3 font-bold ${scope === s ? 'bg-primary text-white' : 'bg-white text-ink shadow-soft disabled:opacity-40'}`}
          >
            {s === 'friends' ? 'Friends' : 'Everyone'}
          </button>
        ))}
      </div>
      {scope === 'global' ? (
        <GlobalBoards progress={progress} avatar={profile.avatar} />
      ) : state === 'off' ? (
        <div className="card">
          <Empty
            icon="🤝"
            title="Friends boards aren’t switched on yet"
            body="Comparing with friends by code needs Brain Gym’s own leaderboard server, which isn’t set up for this copy. The Everyone boards work now, and you can still challenge friends from any result screen."
          />
        </div>
      ) : (
        <>
          {!mem ? (
            <section className="card flex flex-col gap-3 p-4" aria-label="Join the leaderboards">
              <p className="font-bold">Join to compare with friends</p>
              <p className="text-sm text-muted">
                Only your nickname, {profile.avatar} and three numbers are shown: XP this week, total XP and brain score. No email or real name needed. Grown-ups: help younger players pick a nickname
                that isn’t their real name.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <label className="sr-only" htmlFor="rank-name">
                  Nickname
                </label>
                <input
                  id="rank-name"
                  className="min-h-11 flex-1 rounded-2xl border border-line bg-white px-4"
                  maxLength={16}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nickname"
                />
                <button className="btn-primary min-h-11" disabled={busy || !cloud} onClick={join}>
                  Join leaderboards
                </button>
              </div>
            </section>
          ) : (
            me && (
              <section className="card flex flex-col gap-3 p-4" aria-label="Your friend code">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm text-muted">Your friend code</span>
                  <span className="font-display text-2xl font-semibold tracking-[0.2em]">{me.code}</span>
                  <button className="btn-ghost min-h-10 px-3" onClick={() => void navigator.clipboard?.writeText(me.code).then(() => setMsg('Code copied.'))} aria-label="Copy friend code">
                    <Copy size={16} />
                  </button>
                  <button className="btn-ghost min-h-10 px-3" onClick={invite}>
                    <Share2 size={16} /> Invite
                  </button>
                </div>
                <div className="flex gap-2">
                  <label className="sr-only" htmlFor="friend-code">
                    Friend’s code
                  </label>
                  <input
                    id="friend-code"
                    className="min-h-11 min-w-0 flex-1 rounded-2xl border border-line bg-white px-4 uppercase tracking-widest"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                    placeholder="Friend’s code"
                    autoCapitalize="characters"
                  />
                  <button className="btn-primary min-h-11" disabled={busy || code.length !== 6} onClick={addByCode}>
                    <UserPlus size={18} /> Add
                  </button>
                </div>
              </section>
            )
          )}

          {me && (
            <>
              <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="Score">
                {METRICS.map((m) => (
                  <button
                    key={m.id}
                    role="tab"
                    aria-selected={metric === m.id}
                    onClick={() => setMetric(m.id)}
                    className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-bold ${metric === m.id ? 'bg-ink text-white' : 'bg-white text-muted shadow-soft'}`}
                  >
                    {m.label}
                  </button>
                ))}
                <button className="ml-auto grid size-10 shrink-0 place-items-center rounded-full bg-white shadow-soft" onClick={() => void load()} aria-label="Refresh">
                  <RefreshCw size={16} />
                </button>
              </div>

              <section className="card p-2" aria-live="polite">
                {state === 'loading' ? (
                  <p className="p-6 text-center text-muted">Loading…</p>
                ) : state === 'error' ? (
                  <p className="p-6 text-center text-muted">Couldn’t reach the leaderboards. Check your connection and refresh.</p>
                ) : list.length === 0 ? (
                  <p className="p-6 text-center text-muted">Nobody here yet.</p>
                ) : (
                  <ol>
                    {list.map(({ row, rank, value }) => {
                      const mine = row.pid === me?.pid
                      return (
                        <li key={row.pid} className={`flex items-center gap-3 rounded-2xl px-3 py-2 ${mine ? 'bg-primary-soft' : ''}`}>
                          <span className={`w-8 text-center font-display text-lg font-semibold ${rank <= 3 ? 'text-primary' : 'text-muted'}`}>{rank <= 3 ? ['🥇', '🥈', '🥉'][rank - 1] : rank}</span>
                          <span className="text-2xl" aria-hidden>
                            {row.avatar}
                          </span>
                          <span className="min-w-0 flex-1 truncate font-bold">
                            {row.name}
                            {mine && <span className="ml-1 text-sm font-normal text-muted">(you)</span>}
                          </span>
                          <span className="font-display font-semibold tabular-nums">
                            {value.toLocaleString()} <span className="text-xs text-muted">{unit}</span>
                          </span>
                          {scope === 'friends' && !mine && (
                            <button className="grid size-9 place-items-center rounded-full text-muted hover:bg-line/40" onClick={() => void remove(row.pid)} aria-label={`Remove ${row.name}`}>
                              <X size={16} />
                            </button>
                          )}
                        </li>
                      )
                    })}
                  </ol>
                )}
                {scope === 'friends' && state === 'ready' && list.length === 1 && (
                  <p className="px-3 pt-2 pb-1 text-sm text-muted">Add a friend’s code or send them your invite link to start comparing.</p>
                )}
              </section>
            </>
          )}

          <p className="text-xs text-muted">
            The friends board shows the people you added. Weekly XP resets every Monday. Brain score is a game-performance number, not an IQ or clinical test. Scores are checked for range on the
            server but come from each player’s device.
          </p>
          {mem && (
            <button className="btn-ghost self-start text-sm" onClick={leave}>
              <LogOut size={16} /> Leave the leaderboards
            </button>
          )}
        </>
      )}
    </div>
  )
}
