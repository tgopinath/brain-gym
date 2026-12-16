import { useEffect, useState } from 'react'

/** Minimal hash router so the browser back button works and links can be bookmarked. */
export type Route =
  | { name: 'home' }
  | { name: 'games' }
  | { name: 'category'; id: string }
  | { name: 'play'; id: string; level?: number; daily?: boolean; challenge?: { seed: number; vs: number; by: string } }
  | { name: 'stats' }
  | { name: 'rewards' }
  | { name: 'profile' }
  | { name: 'settings' }
  | { name: 'baseline' }
  | { name: 'report' }
  | { name: 'ranks'; add?: string }

export function parse(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?')
  const parts = path.split('/').filter(Boolean)
  const q = new URLSearchParams(query)
  switch (parts[0]) {
    case 'games':
      return parts[1] ? { name: 'category', id: parts[1] } : { name: 'games' }
    case 'play': {
      const seed = Number(q.get('seed'))
      const vs = Number(q.get('vs'))
      // A friend's challenge link: same seed (same puzzle), same level, their score to beat.
      const challenge = q.get('seed') && Number.isFinite(seed) && Number.isFinite(vs) ? { seed: seed >>> 0, vs: Math.max(0, Math.round(vs)), by: (q.get('by') ?? 'A friend').slice(0, 20) } : undefined
      return { name: 'play', id: parts[1] ?? '', level: q.get('level') ? Number(q.get('level')) : undefined, daily: q.get('daily') === '1', challenge }
    }
    case 'stats':
      return { name: 'stats' }
    case 'rewards':
      return { name: 'rewards' }
    case 'profile':
      return { name: 'profile' }
    case 'settings':
      return { name: 'settings' }
    case 'baseline':
      return { name: 'baseline' }
    case 'report':
      return { name: 'report' }
    case 'ranks': {
      // A friend's invite link: #/ranks?add=CODE adds them once you have joined.
      const add = (q.get('add') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
      return add ? { name: 'ranks', add } : { name: 'ranks' }
    }
    default:
      return { name: 'home' }
  }
}

export function href(r: Route): string {
  switch (r.name) {
    case 'home':
      return '#/'
    case 'games':
      return '#/games'
    case 'category':
      return `#/games/${r.id}`
    case 'play': {
      const q = new URLSearchParams()
      if (r.level) q.set('level', String(r.level))
      if (r.daily) q.set('daily', '1')
      if (r.challenge) {
        q.set('seed', String(r.challenge.seed))
        q.set('vs', String(r.challenge.vs))
        q.set('by', r.challenge.by)
      }
      const s = q.toString()
      return `#/play/${r.id}${s ? `?${s}` : ''}`
    }
    default:
      return `#/${r.name}`
  }
}

export function go(r: Route) {
  window.location.hash = href(r)
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parse(window.location.hash))
  useEffect(() => {
    const on = () => {
      setRoute(parse(window.location.hash))
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
