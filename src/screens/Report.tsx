import { ArrowLeft, ChevronLeft, ChevronRight, Share2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Bar as RBar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Empty } from '../components/ui'
import { SKILLS } from '../games/registry'
import { coachPlan } from '../lib/coach'
import { delta, skillTrend, summarise, weekLabel } from '../lib/report'
import { href } from '../lib/router'
import { shareCard } from '../lib/share'
import { useActive } from '../store/AppContext'

const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`)

function Delta({ v, unit = '' }: { v: number | null; unit?: string }) {
  if (v === null || v === 0) return <span className="text-xs font-bold text-muted">{v === 0 ? 'same as last week' : 'no data last week'}</span>
  return (
    <span className={`text-xs font-bold ${v > 0 ? 'text-[#1d8a5c]' : 'text-danger'}`}>
      {v > 0 ? '▲' : '▼'} {Math.abs(v)}
      {unit} vs last week
    </span>
  )
}

/** Weekly report: time played, per-skill trends and highlights for a Monday–Sunday week. */
export function Report() {
  const { profile, progress } = useActive()
  const [offset, setOffset] = useState(0)
  const h = progress.history
  const week = useMemo(() => summarise(h, offset), [h, offset])
  const prev = useMemo(() => summarise(h, offset + 1), [h, offset])
  const trend = useMemo(() => skillTrend(h, 6), [h])
  const plan = coachPlan(profile.id, progress)
  const [msg, setMsg] = useState<string | null>(null)

  const daily = week.perDay.map((d, i) => ({ label: d.label, 'This week': d.minutes, 'Week before': prev.perDay[i].minutes }))
  const played = SKILLS.filter((s) => week.skills[s.id] !== null)
  const best = [...played].sort((a, b) => (week.skills[b.id] ?? 0) - (week.skills[a.id] ?? 0))[0]
  const improved = SKILLS.map((s) => ({ s, d: delta(week.skills[s.id], prev.skills[s.id]) }))
    .filter((x) => x.d !== null && x.d > 0)
    .sort((a, b) => b.d! - a.d!)[0]
  const oldest = h.length ? Math.min(...h.map((r) => r.at)) : week.start

  const share = async () => {
    const res = await shareCard(
      {
        title: `Week of ${weekLabel(week.start)}`,
        subtitle: 'My weekly brain workout',
        avatar: profile.avatar,
        name: profile.name,
        big: { value: fmtMin(week.minutes), label: `${week.games} games · ${week.activeDays} active days` },
        bars: SKILLS.map((s) => ({ label: s.label, value: week.skills[s.id], color: s.color })),
        footer: 'Train with me on Brain Gym',
      },
      `My Brain Gym week: ${week.games} games, ${fmtMin(week.minutes)} of training.`,
    )
    setMsg(res === 'downloaded' ? 'Report card saved as an image.' : res === 'failed' ? 'Sharing isn’t available here.' : null)
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 pt-6">
      <a href={href({ name: 'stats' })} className="btn-ghost self-start !px-3 !py-2 text-sm">
        <ArrowLeft size={18} /> Progress
      </a>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Weekly report</h1>
          <p className="text-muted">{weekLabel(week.start)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="grid size-10 place-items-center rounded-2xl bg-white shadow-soft disabled:opacity-40" onClick={() => setOffset((o) => o + 1)} disabled={week.start <= oldest} aria-label="Previous week">
            <ChevronLeft size={20} />
          </button>
          <span className="min-w-24 text-center text-sm font-bold">{offset === 0 ? 'This week' : offset === 1 ? 'Last week' : `${offset} weeks ago`}</span>
          <button type="button" className="grid size-10 place-items-center rounded-2xl bg-white shadow-soft disabled:opacity-40" onClick={() => setOffset((o) => Math.max(0, o - 1))} disabled={offset === 0} aria-label="Next week">
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Week totals">
        <Tile icon="⏱️" value={fmtMin(week.minutes)} label="Time played" extra={<Delta v={delta(week.minutes, prev.minutes)} unit=" min" />} />
        <Tile icon="🎮" value={week.games} label="Games played" extra={<Delta v={delta(week.games, prev.games)} />} />
        <Tile icon="🎯" value={week.accuracy === null ? '–' : `${Math.round(week.accuracy * 100)}%`} label="Average accuracy" extra={<Delta v={delta(week.accuracy === null ? null : Math.round(week.accuracy * 100), prev.accuracy === null ? null : Math.round(prev.accuracy * 100))} unit="%" />} />
        <Tile icon="📅" value={`${week.activeDays}/7`} label="Active days" extra={<Delta v={delta(week.activeDays, prev.activeDays)} />} />
      </ul>

      {week.games === 0 && prev.games === 0 ? (
        <div className="card">
          <Empty icon="🗓️" title="Nothing played this week yet" body="Play a few games and your weekly report fills in: time played, skill trends and highlights." action={<a className="btn-primary" href={href({ name: 'home' })}>Open today’s plan</a>} />
        </div>
      ) : (
        <>
          <section className="card p-5">
            <h2 className="mb-1 text-lg font-semibold">Time played</h2>
            <p className="mb-3 text-sm text-muted">Minutes per day, this week next to the week before.</p>
            <div className="h-56" role="img" aria-label={`Minutes played per day: ${week.perDay.map((d) => `${d.label} ${d.minutes}`).join(', ')}`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={daily} margin={{ left: -24, right: 6, top: 6 }}>
                  <CartesianGrid stroke="#F0EDFA" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#777A91' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#777A91' }} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E7E4F5' }} formatter={(v) => `${v} min`} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <RBar dataKey="Week before" fill="#D9D3FF" radius={[6, 6, 0, 0]} />
                  <RBar dataKey="This week" fill="#7557F6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="grid gap-3 sm:grid-cols-3" aria-label="Highlights">
            <Highlight icon="🏆" title="Strongest skill" body={best ? `${best.emoji} ${best.label} · ${week.skills[best.id]}` : 'Play a game to find out'} />
            <Highlight icon="📈" title="Most improved" body={improved ? `${improved.s.emoji} ${improved.s.label} · up ${improved.d}` : 'Keep playing to see changes'} />
            <Highlight icon="🧭" title="Coach’s focus next" body={plan.items.map((i) => i.skill.label).join(', ')} href={href({ name: 'home' })} />
          </section>

          <section>
            <h2 className="mb-1 text-xl font-semibold sm:text-2xl">Skill trends</h2>
            <p className="mb-3 text-sm text-muted">Average game score per week, last six weeks.</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {SKILLS.map((s) => {
                const has = trend.some((t) => t[s.id] !== null)
                return (
                  <div key={s.id} className="card p-4">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h3 className="font-semibold">
                        <span aria-hidden>{s.emoji}</span> {s.label}
                      </h3>
                      <span className="text-sm font-bold" style={{ color: s.color }}>
                        {week.skills[s.id] ?? '–'}
                      </span>
                    </div>
                    {has ? (
                      <div className="h-32" role="img" aria-label={`${s.label} weekly scores: ${trend.map((t) => `${t.label} ${t[s.id] ?? 'none'}`).join(', ')}`}>
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={trend} margin={{ left: -28, right: 8, top: 6 }}>
                            <CartesianGrid stroke="#F0EDFA" vertical={false} />
                            <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#777A91' }} interval="preserveStartEnd" />
                            <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#777A91' }} />
                            <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E7E4F5' }} />
                            <Line type="monotone" dataKey={s.id} name="Score" stroke={s.color} strokeWidth={2.5} connectNulls dot={{ r: 3 }} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <p className="grid h-32 place-items-center text-center text-sm text-muted">No {s.label.toLowerCase()} games in the last six weeks.</p>
                    )}
                    <Delta v={delta(week.skills[s.id], prev.skills[s.id])} />
                  </div>
                )
              })}
            </div>
          </section>
        </>
      )}

      <div className="flex flex-col items-center gap-2">
        <button type="button" className="btn-primary" onClick={() => void share()}>
          <Share2 size={18} /> Share my week
        </button>
        {msg && (
          <p className="text-sm font-bold text-muted" role="status">
            {msg}
          </p>
        )}
        <p className="max-w-lg text-center text-xs text-muted">Scores are game-performance measures (accuracy weighted by level), not an IQ or clinical assessment.</p>
      </div>
    </div>
  )
}

function Tile({ icon, value, label, extra }: { icon: string; value: string | number; label: string; extra: React.ReactNode }) {
  return (
    <li className="card flex flex-col gap-0.5 p-4">
      <span className="text-2xl" aria-hidden>
        {icon}
      </span>
      <span className="font-display text-2xl font-semibold">{value}</span>
      <span className="text-sm text-muted">{label}</span>
      {extra}
    </li>
  )
}

function Highlight({ icon, title, body, href: link }: { icon: string; title: string; body: string; href?: string }) {
  const inner = (
    <>
      <span className="text-3xl" aria-hidden>
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-bold text-muted">{title}</span>
        <span className="block font-bold">{body}</span>
      </span>
    </>
  )
  return link ? (
    <a href={link} className="card flex items-center gap-3 p-4 hover:bg-primary-soft/40">
      {inner}
    </a>
  ) : (
    <div className="card flex items-center gap-3 p-4">{inner}</div>
  )
}
