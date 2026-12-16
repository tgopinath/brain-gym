import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Check, ClipboardList, Info, Play, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Bar } from '../components/ui'
import { Confetti } from '../components/Confetti'
import { gameById } from '../games/registry'
import { BASELINE_STEPS, CALIBRATION_LEVEL, PROFILE_SKILLS, makeBaseline, stepScore } from '../lib/baseline'
import { getDifficulty, levelName } from '../lib/difficulty'
import { go } from '../lib/router'
import { play } from '../lib/sound'
import { useActive, useApp } from '../store/AppContext'
import type { Baseline as BaselineT, ProfileSkill } from '../types'
import { Countdown, PlayArea } from './GameShell'

type Phase = 'intro' | 'countdown' | 'playing' | 'between' | 'done'

/** First-run 5-game fit test: sets starting levels per skill and shows a skill profile. */
export function Baseline() {
  const { profile, progress } = useActive()
  const { recordResult, completeBaseline, skipBaseline } = useApp()
  const [phase, setPhase] = useState<Phase>('intro')
  const [step, setStep] = useState(0)
  const [scores, setScores] = useState<Partial<Record<ProfileSkill, number>>>({})
  const [session, setSession] = useState(0)
  const [result, setResult] = useState<BaselineT | null>(null)
  const [seed, setSeed] = useState(1)
  const current = BASELINE_STEPS[step]
  const game = gameById(current.gameId)!
  const diff = useMemo(() => getDifficulty(CALIBRATION_LEVEL, profile.ageGroup, profile.difficulty), [profile.ageGroup, profile.difficulty])
  const retake = !!progress.baseline

  const begin = () => {
    setSeed(Math.floor(Math.random() * 2 ** 31))
    setSession((s) => s + 1)
    setPhase('countdown')
  }

  const skip = () => {
    if (!retake) skipBaseline()
    go({ name: 'home' })
  }

  if (phase === 'countdown') return <Shell><Countdown onDone={() => setPhase('playing')} /></Shell>

  if (phase === 'playing')
    return (
      <Shell>
        <p className="mb-2 text-center text-sm font-bold text-muted">
          Fit test · game {step + 1} of {BASELINE_STEPS.length}
        </p>
        <PlayArea
          key={`fit-${session}`}
          game={game}
          level={CALIBRATION_LEVEL}
          diff={diff}
          seed={seed}
          onExit={() => setPhase('intro')}
          onRestart={begin}
          onFinish={(o) => {
            const res = recordResult({ ...o, gameId: game.id, level: CALIBRATION_LEVEL, daily: false })
            const next = { ...scores, [current.skill]: stepScore(res.result, diff.time) }
            setScores(next)
            play('correct')
            if (step + 1 >= BASELINE_STEPS.length) {
              const b = makeBaseline(next as Record<ProfileSkill, number>)
              completeBaseline(b)
              setResult(b)
              play('win')
              setPhase('done')
            } else setPhase('between')
          }}
        />
      </Shell>
    )

  if (phase === 'done' && result)
    return (
      <Shell>
        <Confetti count={30} />
        <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mx-auto flex w-full max-w-xl flex-col gap-4">
          <div className="card p-6 text-center">
            <div className="text-6xl" aria-hidden>
              📋
            </div>
            <h1 className="mt-2 text-3xl font-bold">Your skill profile</h1>
            <p className="text-muted">Starting levels are set. Every game keeps adjusting as you play.</p>
          </div>
          <SkillProfile baseline={result} />
          <Disclaimer />
          <button type="button" className="btn-primary text-lg" onClick={() => go({ name: 'home' })} autoFocus>
            See today’s coach plan <ArrowRight size={18} />
          </button>
        </motion.section>
      </Shell>
    )

  return (
    <Shell>
      <AnimatePresence mode="wait">
        <motion.section key={phase + step} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mx-auto flex w-full max-w-xl flex-col gap-4">
          <div className="gloss relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-primary via-[#6a5cff] to-secondary p-6 text-white shadow-pop">
            <div className="pointer-events-none absolute -right-4 -bottom-8 text-[8rem] leading-none opacity-20 select-none" aria-hidden>
              📋
            </div>
            <p className="font-bold text-white/80">{phase === 'between' ? `Game ${step + 1} of ${BASELINE_STEPS.length} done` : retake ? 'Retake any time' : `Welcome, ${profile.name}!`}</p>
            <h1 className="mt-1 text-3xl font-bold">{phase === 'between' ? 'Nice! Next one…' : 'Your 5-game fit test'}</h1>
            {phase === 'intro' && <p className="mt-2 max-w-md text-white/90">Five short games, about five minutes. We use them to pick your starting level in each skill and draw your skill profile.</p>}
          </div>

          <ol className="card flex flex-col gap-2 p-4" aria-label="Fit test games">
            {BASELINE_STEPS.map((s, i) => {
              const g = gameById(s.gameId)!
              const meta = PROFILE_SKILLS.find((x) => x.id === s.skill)!
              const done = scores[s.skill] !== undefined
              const now = !done && i === (phase === 'between' ? step + 1 : step)
              return (
                <li key={s.gameId} className={`flex items-center gap-3 rounded-2xl p-2.5 ${now ? 'bg-primary-soft' : ''}`}>
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-bg text-2xl" aria-hidden>
                    {g.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">
                      {meta.emoji} {meta.label}
                    </span>
                    <span className="block truncate text-sm text-muted">{g.title}</span>
                  </span>
                  {done ? (
                    <span className="chip bg-success text-white">
                      <Check size={14} /> Done
                    </span>
                  ) : now ? (
                    <span className="chip bg-primary text-white">Next</span>
                  ) : null}
                </li>
              )
            })}
          </ol>

          {phase === 'intro' && <Disclaimer />}

          <button
            type="button"
            className="btn-primary text-lg"
            onClick={() => {
              if (phase === 'between') setStep((s) => s + 1)
              begin()
            }}
            autoFocus
          >
            <Play size={20} className="fill-white" /> {phase === 'between' ? `Start game ${step + 2}` : step > 0 ? `Continue with game ${step + 1}` : 'Start the fit test'}
          </button>
          <button type="button" className="btn-ghost" onClick={skip}>
            <X size={18} /> {retake ? 'Back' : 'Skip for now'}
          </button>
          {!retake && phase === 'intro' && <p className="text-center text-xs text-muted">You can take it later from the home screen.</p>}
        </motion.section>
      </AnimatePresence>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex min-h-[calc(100dvh-2rem)] w-full max-w-4xl flex-col px-4 pt-4 pb-10">{children}</div>
}

export function Disclaimer() {
  return (
    <p role="note" className="flex gap-2 rounded-2xl border border-secondary/30 bg-secondary/10 p-3 text-sm">
      <Info size={18} className="mt-0.5 shrink-0 text-secondary" aria-hidden />
      <span>
        This shows how you did in these games today. It is <strong>not an IQ test</strong> and not a medical or scientific assessment.
      </span>
    </p>
  )
}

/** Five skill bars from a fit test, optionally next to current scores. */
export function SkillProfile({ baseline, now }: { baseline: BaselineT; now?: Partial<Record<ProfileSkill, number | null>> }) {
  return (
    <ul className="card flex flex-col gap-3 p-5" aria-label="Skill profile">
      {PROFILE_SKILLS.map((s) => {
        const b = baseline.scores[s.id]
        const cur = now?.[s.id]
        const diff = cur !== undefined && cur !== null ? cur - b : null
        return (
          <li key={s.id} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-bold">
                <span aria-hidden>{s.emoji}</span> {s.label} <span className="text-xs font-semibold text-muted">· {s.blurb}</span>
              </span>
              <span className="shrink-0 font-display font-semibold">
                {now ? (cur ?? '–') : b}
                {diff !== null && diff !== 0 && <span className={`ml-1 text-xs ${diff > 0 ? 'text-[#1d8a5c]' : 'text-danger'}`}>{diff > 0 ? `▲${diff}` : `▼${-diff}`}</span>}
              </span>
            </div>
            <Bar value={now ? (cur ?? 0) : b} color={s.color} label={`${s.label} ${now ? (cur ?? 'no data') : b} out of 100`} />
            <p className="text-xs text-muted">
              {now ? `Fit test: ${b}` : `Starting level ${baseline.levels[s.id]} · ${levelName(baseline.levels[s.id])}`}
            </p>
          </li>
        )
      })}
    </ul>
  )
}

export function BaselineCta() {
  return (
    <a href="#/baseline" className="card flex items-center gap-4 border-2 border-primary/30 p-4 hover:border-primary">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary" aria-hidden>
        <ClipboardList size={24} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">Take your 5-game fit test</span>
        <span className="block text-sm text-muted">About five minutes. Sets your starting levels and draws your skill profile.</span>
      </span>
      <ArrowRight size={20} className="shrink-0 text-primary" aria-hidden />
    </a>
  )
}
