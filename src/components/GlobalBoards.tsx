import { RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { account, BOARDS, BOARD_BY_ID, deviceBest, formatValue, onPosted, PERIOD_LABEL, top, type Account, type Period, type TopEntry, type TopResult } from '../lib/globalBoards'
import { statsOf } from '../lib/ranks'
import type { ProgressState } from '../types'

/** "Everyone" boards: the shared Baniantree leaderboards (no sign-up; see src/lib/globalBoards.ts). */
export function GlobalBoards({ progress, avatar }: { progress: ProgressState; avatar: string }) {
  const [board, setBoard] = useState('brain-xp')
  const [period, setPeriod] = useState<Period>('week')
  const [res, setRes] = useState<TopResult | null>(null)
  const [who, setWho] = useState<Account | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'offline'>('loading')
  const seq = useRef(0)
  const b = BOARD_BY_ID[board]
  const per: Period = b.periods.includes(period) ? period : b.periods[b.periods.length - 1]

  const load = useCallback(async () => {
    const my = ++seq.current
    setStatus('loading')
    const [r, a] = await Promise.all([top(board, per), account()])
    if (my !== seq.current) return
    setWho(a)
    setRes(r)
    setStatus(r.online ? 'ready' : 'offline')
  }, [board, per])
  useEffect(() => void load(), [load])
  useEffect(() => onPosted((id) => id === board && void load()), [board, load])
  useEffect(() => {
    const on = () => void load()
    window.addEventListener('online', on)
    return () => window.removeEventListener('online', on)
  }, [load])

  /** This device's best: the SDK's copy, else worked out from the profile. */
  const localBest = (): number | null => {
    const s = deviceBest(board, per)
    if (typeof s === 'number') return s
    const st = statsOf(progress)
    if (board === 'brain-xp') return per === 'all' ? st.xp || null : per === 'week' ? st.weekXp || null : null
    if (board === 'brain-score') return st.brain || null
    return per === 'all' ? (progress.bestReactionMs ?? null) : null
  }

  const row = (r: TopEntry) => (
    <li key={`${r.uid}-${r.rank}`} className={`flex items-center gap-3 rounded-2xl px-3 py-2 ${r.mine ? 'bg-primary-soft ring-2 ring-primary' : ''}`}>
      <span className={`w-8 text-center font-display text-lg font-semibold ${r.rank <= 3 ? 'text-primary' : 'text-muted'}`}>{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</span>
      {r.photo ? (
        <img src={r.photo} alt="" referrerPolicy="no-referrer" width={32} height={32} className="size-8 rounded-full object-cover" />
      ) : (
        <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold ${r.mine ? 'bg-primary text-white' : 'bg-line/60 text-ink'}`} aria-hidden>
          {r.mine ? avatar : (r.name.replace(/^Player /, '')[0] ?? '?').toUpperCase()}
        </span>
      )}
      <span className="min-w-0 flex-1 truncate font-bold">
        {r.name}
        {r.mine && <span className="ml-1 text-sm font-normal text-muted">(you)</span>}
      </span>
      <span className="font-display font-semibold tabular-nums">{formatValue(board, r.value)}</span>
    </li>
  )

  let list
  if (status === 'loading') list = <p className="p-6 text-center text-muted">Loading…</p>
  else if (status === 'offline' || !res) {
    const best = localBest()
    list = (
      <div className="flex flex-col items-center gap-2 p-6 text-center">
        <p className="font-bold">You’re offline</p>
        <p className="text-sm text-muted">
          {best != null && (
            <>
              Your best on this device{per === 'all' ? '' : ` ${PERIOD_LABEL[per].toLowerCase()}`}: <strong>{formatValue(board, best)}</strong>.{' '}
            </>
          )}
          Your scores are kept here and post to the board when you’re back online.
        </p>
        <button className="btn-ghost min-h-10 px-4" onClick={() => void load()}>
          Try again
        </button>
      </div>
    )
  } else if (!res.entries.length) list = <p className="p-6 text-center text-muted">No scores {per === 'all' ? 'yet' : PERIOD_LABEL[per].toLowerCase()}. Be the first!</p>
  else {
    const mine = res.entries.some((e) => e.mine)
    list = (
      <ol>
        {res.entries.map(row)}
        {!mine && res.me && (
          <>
            <li className="px-3 text-center text-muted" aria-hidden>
              ⋯
            </li>
            {row({ rank: res.me.rank, uid: 'me', name: who?.player?.name || 'You', photo: null, value: res.me.value, mine: true })}
          </>
        )}
      </ol>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">
        {who?.embedded ? (
          <>
            Your scores post to your Baniantree account{who.player?.name ? ` as ${who.player.name}` : ''} and show on games.baniantreee.com.
            {who.player?.guest !== false ? ' Sign in there with Google to show your name.' : ''}
          </>
        ) : (
          <>
            Everyone’s scores, no sign-up needed: yours post as a guest from this browser (shown as “Player” and four letters).{' '}
            <a className="font-bold text-primary" href="https://games.baniantreee.com/games/brain-gym" target="_blank" rel="noopener">
              Play on games.baniantreee.com
            </a>{' '}
            and sign in to show your name.
          </>
        )}
      </p>
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto" role="tablist" aria-label="Board">
          {BOARDS.map((x) => (
            <button
              key={x.id}
              role="tab"
              aria-selected={board === x.id}
              onClick={() => setBoard(x.id)}
              className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-bold ${board === x.id ? 'bg-ink text-white' : 'bg-white text-muted shadow-soft'}`}
            >
              {x.label}
            </button>
          ))}
        </div>
        <button className="grid size-10 shrink-0 place-items-center rounded-full bg-white shadow-soft" onClick={() => void load()} aria-label="Refresh">
          <RefreshCw size={16} />
        </button>
      </div>
      {b.periods.length > 1 && (
        <div className="grid gap-1 rounded-2xl bg-white p-1 shadow-soft" style={{ gridTemplateColumns: `repeat(${b.periods.length}, 1fr)` }} role="tablist" aria-label="Period">
          {b.periods.map((x) => (
            <button key={x} role="tab" aria-selected={per === x} onClick={() => setPeriod(x)} className={`min-h-10 rounded-xl text-sm font-bold ${per === x ? 'bg-primary text-white' : 'text-muted'}`}>
              {PERIOD_LABEL[x]}
            </button>
          ))}
        </div>
      )}
      <p className="text-xs text-muted">
        {b.sub}
        {per === 'day' ? ' Resets at midnight your time.' : ''}
      </p>
      <section className="card p-2" aria-live="polite">
        {list}
      </section>
    </div>
  )
}
