// Game rules for Bug Catcher, kept free of canvas and React so they can be tested on their own.
// Playfield sizes in game units (the canvas scales to fit). Tall for phones, wide for laptops;
// both are 480 high, so bugs take the same time to fall either way.
export const PORTRAIT = { w: 360, h: 480 }
export const LANDSCAPE = { w: 640, h: 480 }
export const W = PORTRAIT.w
export const H = PORTRAIT.h
export const LIVES = 3
const RADIUS = 18
const TAP_SLACK = 6           // fingers are not precise: a tap this close to a bug still counts
export const MARK_SECONDS = 0.5   // how long the red ✕ stays on screen
const BUG_BIAS = 6          // see hit()
const GEM_CHANCE = 0.18       // share of falling items that are "features" (do not squash these)

export const spawnEvery = (t) => Math.max(0.4, 1 - t * 0.012)   // seconds between new items, shrinking over time
export const fallSpeed = (t) => 70 + t * 3.5                    // units per second, growing over time

export function createGame(size = PORTRAIT) {
  return { w: size.w, h: size.h, items: [], marks: [], score: 0, lives: LIVES, time: 0, spawnIn: 0.6, nextId: 1, over: false }
}

function spawn(g, rand) {
  g.items.push({
    id: g.nextId++,
    kind: rand() < GEM_CHANCE ? 'gem' : 'bug',
    r: RADIUS,
    x: RADIUS + rand() * (g.w - 2 * RADIUS),
    y: -RADIUS,
    vy: fallSpeed(g.time) * (0.8 + rand() * 0.5),
  })
}

function loseLife(g) {
  g.lives -= 1
  if (g.lives <= 0) g.over = true
}

// Advance the game by `dt` seconds. `slow` < 1 makes it gentler (reduced-motion users).
export function step(g, dt, rand = Math.random, slow = 1) {
  if (g.over) return g
  const d = dt * slow
  g.time += d
  for (const m of g.marks) m.age += d
  g.marks = g.marks.filter((m) => m.age < MARK_SECONDS)
  g.spawnIn -= d
  while (g.spawnIn <= 0) {
    spawn(g, rand)
    g.spawnIn += spawnEvery(g.time)
  }
  const alive = []
  for (const it of g.items) {
    it.y += it.vy * d
    if (it.y - it.r <= g.h) alive.push(it)
    else if (it.kind === 'bug') loseLife(g)   // a bug got away; a missed feature is fine
  }
  g.items = alive
  return g
}

// A click or tap at (x, y). Returns 'bug' (squashed), 'gem' (hit a feature) or null (clicked empty space).
// A feature or an empty click is a mistake: it leaves a red ✕ at that spot and costs a life.
export function hit(g, x, y) {
  if (g.over) return null
  // Of everything under the finger, take the closest one. A bug gets a small head start over a feature,
  // so tapping a bug that overlaps a feature squashes the bug instead of ending the game by mistake.
  let best = -1
  let bestScore = Infinity
  g.items.forEach((it, i) => {
    const d = Math.hypot(it.x - x, it.y - y)
    if (d > it.r + TAP_SLACK) return
    const score = d - (it.kind === 'bug' ? BUG_BIAS : 0)
    if (score < bestScore) { best = i; bestScore = score }
  })
  if (best >= 0) {
    const [it] = g.items.splice(best, 1)
    if (it.kind === 'bug') {
      g.score += 1
    } else {
      g.marks.push({ x, y, age: 0 })
      loseLife(g)
    }
    return it.kind
  }
  g.marks.push({ x, y, age: 0 })
  loseLife(g)
  return null
}
