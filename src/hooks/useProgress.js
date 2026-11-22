import { useCallback, useState } from 'react'

const KEY = 'about-me-progress'
export const emptyProgress = () => ({ best: 0, plays: 0, bugs: 0, seen: [] })

// Everything stays in this browser. Storage can be blocked or hold junk, so every access is guarded.
function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY))
    if (!v || typeof v !== 'object') return emptyProgress()
    const num = (n) => (Number.isFinite(n) && n >= 0 ? n : 0)
    return {
      best: num(v.best), plays: num(v.plays), bugs: num(v.bugs),
      seen: Array.isArray(v.seen) ? v.seen.filter((s) => typeof s === 'string') : [],
    }
  } catch {
    return emptyProgress()
  }
}

function save(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* private mode or blocked: keep going without saving */ }
}

export default function useProgress() {
  const [progress, setProgress] = useState(load)
  const update = useCallback((fn) => setProgress((prev) => { const next = fn(prev); save(next); return next }), [])
  const recordGame = useCallback((score) => update((p) => ({ ...p, best: Math.max(p.best, score), plays: p.plays + 1, bugs: p.bugs + score })), [update])
  const markSeen = useCallback((id) => update((p) => (p.seen.includes(id) ? p : { ...p, seen: [...p.seen, id] })), [update])
  const reset = useCallback(() => update(emptyProgress), [update])
  return { progress, recordGame, markSeen, reset }
}
