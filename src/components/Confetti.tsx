import { useMemo } from 'react'

const COLORS = ['#7557F6', '#3898FF', '#FFAA45', '#35C98B', '#F0506E', '#FFD93D', '#C85CE8']

/** A one-shot CSS confetti fall (purely decorative). Hidden by prefers-reduced-motion and the in-app Reduce motion setting. */
export function Confetti({ count = 36 }: { count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        color: COLORS[i % COLORS.length],
        x: Math.round(Math.random() * 160 - 80),
        r: Math.round(Math.random() * 900 - 450),
        d: +(Math.random() * 0.6).toFixed(2),
        t: +(2 + Math.random() * 1.2).toFixed(2),
      })),
    [count],
  )
  return (
    <div className="confetti" aria-hidden>
      {pieces.map((p, i) => (
        <i
          key={i}
          style={{ left: `${p.left}%`, background: p.color, '--x': `${p.x}px`, '--r': `${p.r}deg`, '--d': `${p.d}s`, '--t': `${p.t}s` } as React.CSSProperties}
        />
      ))}
    </div>
  )
}
