import { useEffect, useRef, useState } from 'react'

export const CAT_WIDTH = 64
export const CAT_HEIGHT = 42
const EDGE = 6               // px kept free at both ends of the rail
export const BUBBLE_ROOM = 96   // px kept free above the cat, under the menu bar, for its speech bubble
const GAP = 8                // px kept between the cat and the text beside it
const MIN_WIDTH = 34         // the cat never gets smaller than this, even where the margin is very narrow
const FAST_SCROLL = 1.2      // px per ms: scrolling faster than this makes the cat run
const FAST_FOR = 600         // ms the cat keeps running after a fast scroll
const MENU_FAST_FOR = 2000   // ms the cat keeps running after a menu click (the page scrolls smoothly)
const STOP_AFTER = 180       // ms without a scroll event before the cat stops and rests
const SLEEP_AFTER = 10000    // ms of rest before the cat falls asleep
const WELCOME_FOR = 4500     // ms the welcome bubble stays up
const SAY_FOR = 1600         // ms a "let's go" / "wait for me" bubble stays up
const SAY_AGAIN = 3000       // ms before the same bubble may pop up again
const FADE_FOR = 300         // ms a bubble takes to fade out at the end of its time
const GRAB_FOR = 1500        // ms the "No!" bubble lasts (the fade included)
const QUIET_AFTER_POPUP = 600   // ms after a pop-up closes in which pointing and focus at the game button are ignored (closing gives the button focus back)
const HOVER_FOR = 2500       // ms the "Let's play!" bubble stays up when the game button is pointed at
const HINT_DWELL = 700       // ms the page must stay put in the skills section before the hint comes up (passing through is not enough)
const HINT_FOR = 4500        // ms the hint about the skills board stays up (long enough to read)
const DROP_FOR = 2000        // ms the "Whew!" bubble lasts (it comes up once the cat is back in its place)
const RETURN_SPEED = 500     // px per second: how fast the cat runs back to its place after being dropped
export const WORDS = {
  welcome: "Hi, I'm Kady! I'll be your companion while you explore this site.",   // the first time, and after a hard refresh
  back: 'Welcome back!',   // coming back to the tab or the window, or after a normal refresh
  walk: "Let's go!",
  run: 'Wait for me!',
  sleep: 'Zzz…',
  grab: 'No!',        // when it is picked up
  drop: 'Whew!',      // when it is let go and heads home
  skills: 'Try moving the icons inside the board!',   // when it reaches the skills section
  play: "Let's play!",   // when the visitor points at the "Play Bug Catcher" button (and in the game's header)
}
export const CAT_NAME = 'Kady'
const AWAY_MIN = 3000        // ms away from the page (another tab or app) before "Welcome back!" is due
const FOLLOW = { walk: 0.2, run: 0.12 }   // seconds the cat takes to catch up with each scroll step

// How far down the page the window is, from 0 (top) to 1 (bottom).
export function scrollProgress(scrollY, scrollHeight, viewHeight) {
  const room = scrollHeight - viewHeight
  return room > 0 ? Math.min(Math.max(scrollY / room, 0), 1) : 0
}

// Where the cat stands (the middle of it, in px from the top of the window) for a scroll progress of 0..1:
// down the rail between the menu bar (leaving room for the bubble above the cat) and the bottom of the window,
// so the rail is the whole page.
export function targetY(progress, top, bottom, width = CAT_WIDTH) {
  const half = width / 2   // the cat is on its side while it walks, so its length is what counts
  const lo = top + BUBBLE_ROOM + half + EDGE
  const hi = Math.max(bottom - half - EDGE, lo)
  return lo + progress * (hi - lo)
}

// The rail runs down the margin to the left of the text, so the cat never stands on the words. The cat gets
// smaller where that margin is narrow, down to MIN_WIDTH (then it may touch the text, but never leaves the window).
export function railSpot(textLeft, windowWidth) {
  const room = textLeft - GAP - EDGE
  const width = Math.min(Math.max(room, MIN_WIDTH), CAT_WIDTH, windowWidth)
  const right = Math.max(textLeft - GAP, width + EDGE)   // the cat's right edge
  return { x: right - width / 2, width }
}

// Is this a normal refresh (F5 or the reload button), as opposed to a first visit or a hard refresh (Ctrl+Shift+R)?
// Browsers call both kinds of refresh a "reload", so look at how the page's own files (scripts and styles) arrived:
// after a normal refresh they come from the cache or are only re-checked (nothing but a few headers is transferred),
// after a hard refresh they are downloaded in full.
export function isNormalReload(perf = typeof performance === 'undefined' ? null : performance) {
  try {
    const nav = perf?.getEntriesByType?.('navigation')?.[0]
    if (nav?.type !== 'reload') return false
    const files = perf.getEntriesByType('resource').filter((r) => /\.(js|css)(\?|#|$)/.test(r.name))
    const downloadedInFull = (r) => r.encodedBodySize > 0 && r.transferSize >= r.encodedBodySize
    return !files.some(downloadedInFull)
  } catch {
    return false
  }
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

// The drawing is 80 x 52 units; the box around it has 8 units of spare room on every side (the viewBox starts at
// -8, -6.2), so no browser can cut off an ear, a whisker or the ruff at the edge. The CSS sizes it back to the cat's box.
export function CatDrawing() {
  const fur = '#5b606b', furLight = '#7a808d', furDark = '#464a54', line = '#2b2c33'
  const outline = { stroke: line, strokeWidth: 1.6, strokeLinejoin: 'round', strokeLinecap: 'round' }
  return (
    <svg viewBox="-8 -6.2 96 62.4" overflow="visible">
      {/* bushy tail */}
      <g className="cat-tail">
        <path d="M15 31C1 31 0 13 9 8" fill="none" stroke={line} strokeWidth="10" strokeLinecap="round" />
        <path d="M15 31C1 31 0 13 9 8" fill="none" stroke={fur} strokeWidth="7" strokeLinecap="round" />
        <path d="M6 15C5 12 6 10 8 8" fill="none" stroke={furLight} strokeWidth="2.4" strokeLinecap="round" />
      </g>
      {/* far legs (darker), thick and fluffy */}
      <g className="cat-legs-b">
        <rect className="leg" x="20" y="35" width="7.5" height="12" rx="3.7" fill={furDark} {...outline} />
        <rect className="leg" x="50" y="35" width="7.5" height="12" rx="3.7" fill={furDark} {...outline} />
      </g>
      {/* plump body with a fluffy edge */}
      <ellipse cx="36" cy="30" rx="25" ry="13" fill={fur} {...outline} />
      <path d="M14 36C16 40 20 41 23 39M26 41C29 44 34 44 37 41M42 41C45 44 50 43 52 40" fill="none" stroke={furLight} strokeWidth="2" strokeLinecap="round" />
      <path d="M22 20C23 24 23 26 22 29M31 18C32 22 32 25 31 28M40 18C41 22 41 25 40 28" fill="none" stroke={furDark} strokeWidth="2" strokeLinecap="round" />
      {/* near legs */}
      <g className="cat-legs-a">
        <rect className="leg" x="27" y="35" width="7.5" height="12" rx="3.7" fill={fur} {...outline} />
        <ellipse cx="30.7" cy="47" rx="5" ry="2.2" fill={furLight} {...outline} strokeWidth="1.2" />
        <rect className="leg" x="57" y="35" width="7.5" height="12" rx="3.7" fill={fur} {...outline} />
        <ellipse cx="60.7" cy="47" rx="5" ry="2.2" fill={furLight} {...outline} strokeWidth="1.2" />
      </g>
      {/* fluffy ruff under the chin */}
      <g fill={fur} {...outline}>
        <circle cx="58" cy="33" r="6.5" />
        <circle cx="66" cy="36" r="6.5" />
        <circle cx="74" cy="32" r="6" />
      </g>
      {/* round head with small ears and cheek fluff */}
      <g className="cat-head">
        <path d="M55 15L56 5L64 10Z" fill={fur} {...outline} />
        <path d="M70 10L77 5L78 15Z" fill={fur} {...outline} />
        <path d="M57 12L57.5 8L61 10.5Z" fill="#e79aa8" />
        <path d="M72 10.5L75.5 8L75.7 12Z" fill="#e79aa8" />
        <circle cx="66" cy="23" r="14" fill={fur} {...outline} />
        <path d="M54 26L50 27M54 29L50.5 31M78 27L81 28.5" fill="none" stroke={furLight} strokeWidth="2" strokeLinecap="round" />
        <path d="M61 11C64 9 68 9 71 11" fill="none" stroke={furDark} strokeWidth="2" strokeLinecap="round" />
        {/* big amber eyes */}
        <ellipse className="cat-eye" cx="60.5" cy="21" rx="4" ry="4.3" fill="#e9a23b" stroke={line} strokeWidth="1.2" />
        <ellipse className="cat-eye" cx="72" cy="21" rx="4" ry="4.3" fill="#e9a23b" stroke={line} strokeWidth="1.2" />
        <ellipse className="cat-eye" cx="61" cy="21" rx="2" ry="3.2" fill="#1d1b22" />
        <ellipse className="cat-eye" cx="72.5" cy="21" rx="2" ry="3.2" fill="#1d1b22" />
        <circle cx="61.8" cy="19.6" r="0.9" fill="#fff" />
        <circle cx="73.3" cy="19.6" r="0.9" fill="#fff" />
        {/* flat Persian face: tiny nose, short muzzle */}
        <ellipse cx="66.5" cy="26.5" rx="2.6" ry="1.7" fill="#e79aa8" stroke={line} strokeWidth="1" />
        <path d="M66.5 28.2C66 30 64.2 30.4 63.2 29.4M66.5 28.2C67 30 68.8 30.4 69.8 29.4" fill="none" stroke={line} strokeWidth="1.1" strokeLinecap="round" />
        <path d="M60 28L55 27.5M60 30L55 31.5M73 28L78 27.5M73 30L78 31.5" fill="none" stroke="#c9ced8" strokeWidth="0.8" strokeLinecap="round" />
      </g>
    </svg>
  )
}

// A dark grey Persian cat that lives on a rail down the margin to the left of the text. The rail stands for the
// whole page: the cat is as far down it as the window is down the page, and it walks (or runs, after a fast scroll
// or a menu click) for as long as the page is scrolling. When the page stops, it stops and rests.
export default function Cat({ section }) {
  const timer = useRef(0)
  const talk = useRef({ say: null, section, hintPending: false })   // lets the section effect below use the bubble of the main effect
  const state = useRef({ y: null, lastScroll: 0, lastT: 0, fastUntil: 0, mode: 'idle', dragging: false, pos: { x: 0, y: 0 } })
  const hold = useRef(null)                       // while the cat is being dragged: where in the cat the pointer took hold
  const [cat, setCat] = useState({ x: 0, y: 0, width: CAT_WIDTH, mode: 'idle', heading: null, duration: 0 })
  const [opening] = useState(() => (isNormalReload() ? WORDS.back : WORDS.welcome))   // what it says when the site has loaded
  const [bubble, setBubble] = useState(opening)   // what the cat is saying, or null
  const [fading, setFading] = useState(false)             // the bubble is on its way out
  const [bubbleKey, setBubbleKey] = useState(0)           // a new number for every bubble, so each one pops up afresh
  const [asleep, setAsleep] = useState(false)

  useEffect(() => {
    const s = state.current
    const spot = () => {
      const main = document.querySelector('main')
      const nav = document.querySelector('.nav')
      const textLeft = main ? main.getBoundingClientRect().left + (parseFloat(getComputedStyle(main).paddingLeft) || 0) : 0
      const { x, width } = railSpot(textLeft, window.innerWidth)
      const top = nav ? nav.getBoundingClientRect().bottom : 0
      const progress = scrollProgress(window.scrollY, document.documentElement.scrollHeight, window.innerHeight)
      return { x, width, y: targetY(progress, top, window.innerHeight, width) }
    }
    // Speech bubble: it hides itself after a while, and the same words are not repeated straight away.
    let hideTimer = 0, fadeTimer = 0, sleepTimer = 0
    let sleeping = false
    let said = { text: '', at: -Infinity }
    const clearBubbleTimers = () => { clearTimeout(hideTimer); clearTimeout(fadeTimer) }
    const say = (text, ms, repeat = false) => {
      const now = performance.now()
      if (!repeat && said.text === text && now - said.at < SAY_AGAIN) return
      said = { text, at: now }
      clearBubbleTimers()
      setFading(false)
      setBubble(text)
      setBubbleKey((k) => k + 1)
      // it fades out during the last FADE_FOR ms, then is gone
      hideTimer = setTimeout(() => {
        setFading(true)
        fadeTimer = setTimeout(() => { setBubble(null); setFading(false) }, Math.min(FADE_FOR, ms))
      }, Math.max(ms - FADE_FOR, 0))
    }
    talk.current.say = say
    // Ten quiet seconds and the cat curls up for a nap.
    const armSleep = () => {
      clearTimeout(sleepTimer)
      sleepTimer = setTimeout(() => {
        clearBubbleTimers()
        sleeping = true
        setAsleep(true)
        setFading(false)
        setBubble(WORDS.sleep)
        setBubbleKey((k) => k + 1)
      }, SLEEP_AFTER)
    }
    // The hint about the skills board is only for visitors who stop there: it waits for the page to be still
    // for a moment, and is dropped if the visitor scrolls on (or away) before that.
    let dwellTimer = 0
    const dwell = () => {
      clearTimeout(dwellTimer)
      const t = talk.current
      if (!t.hintPending || t.section !== 'skills') return
      dwellTimer = setTimeout(() => {
        if (t.hintPending && t.section === 'skills' && s.mode === 'idle' && !s.dragging) {
          t.hintPending = false
          say(WORDS.skills, HINT_FOR, true)
        }
      }, HINT_DWELL)
    }
    talk.current.dwell = dwell

    const rest = () => {
      s.mode = 'idle'
      setCat((c) => ({ ...c, mode: 'idle', heading: null, duration: 0 }))
      armSleep()
      dwell()
    }

    // Picking the cat up: it wakes, says "No!", kicks its legs, and follows the pointer.
    talk.current.grab = () => {
      s.dragging = true
      s.mode = 'held'
      clearTimeout(timer.current)
      clearTimeout(dwellTimer)
      clearTimeout(sleepTimer)
      if (sleeping) { sleeping = false; setAsleep(false) }
      setCat((c) => ({ ...c, mode: 'held', heading: null, duration: 0 }))
      say(WORDS.grab, GRAB_FOR, true)
    }
    talk.current.move = (x, y) => {
      const width = s.width ?? CAT_WIDTH
      const height = (width * CAT_HEIGHT) / CAT_WIDTH
      s.pos = { x: Math.min(Math.max(x, width / 2), window.innerWidth - width / 2), y: Math.min(Math.max(y, height / 2), window.innerHeight - height / 2) }
      setCat((c) => ({ ...c, x: s.pos.x, y: s.pos.y, mode: 'held', heading: null, duration: 0 }))
    }
    // Letting go: the cat runs back to its place on the left, where the page says it should be, and sighs "Whew!" there.
    talk.current.drop = () => {
      s.dragging = false
      const p = spot()
      const dx = p.x - s.pos.x, dy = p.y - s.pos.y
      const distance = Math.hypot(dx, dy)
      const duration = reducedMotion() ? 0 : Math.min(Math.max(distance / RETURN_SPEED, 0.35), 1.2)
      const heading = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down')
      s.y = p.y
      s.mode = 'run'
      setCat({ x: p.x, y: p.y, width: p.width, mode: duration ? 'run' : 'idle', heading: duration ? heading : null, duration })
      clearTimeout(timer.current)
      // only once it is back in its place does it breathe out: "Whew!"
      timer.current = setTimeout(() => { rest(); say(WORDS.drop, DROP_FOR, true) }, duration * 1000 + 60)
    }

    // Stand at the right spot straight away: at the start, on a new window size, or when the page changes height.
    const place = () => {
      if (s.dragging) return
      const p = spot()
      s.y = p.y
      s.width = p.width
      s.pos = { x: p.x, y: p.y }
      setCat({ x: p.x, y: p.y, width: p.width, mode: 'idle', heading: null, duration: 0 })
    }
    place()
    s.lastScroll = window.scrollY
    s.lastT = performance.now()
    say(opening, WELCOME_FOR)   // greet the visitor when the site has loaded
    armSleep()

    // Away for a while (another tab, another app) and back again: wake up and welcome the visitor back.
    let awayAt = null
    const leave = () => { if (awayAt === null) awayAt = performance.now() }
    const back = () => {
      if (awayAt === null) return
      const away = performance.now() - awayAt
      awayAt = null
      if (away < AWAY_MIN || s.dragging) return
      if (sleeping) { sleeping = false; setAsleep(false) }
      say(WORDS.back, WELCOME_FOR)
      if (s.mode === 'idle') armSleep()
    }
    const onVisibility = () => (document.visibilityState === 'hidden' ? leave() : back())
    window.addEventListener('blur', leave)
    window.addEventListener('focus', back)
    document.addEventListener('visibilitychange', onVisibility)

    // Pointing at the "Play Bug Catcher" button (or tabbing to it): the cat wakes up and says "Let's play!".
    // Not when a pop-up has just closed: the browser hands focus back to the button that opened it, and that is not
    // the visitor pointing at it. Keyboard focus only counts when the visitor is really using the keyboard.
    let quietUntil = 0
    let usingKeyboard = false
    const onPopupClosed = () => { quietUntil = performance.now() + QUIET_AFTER_POPUP }
    const onKey = () => { usingKeyboard = true }
    const onPointer = () => { usingKeyboard = false }
    const onPointAtGame = (e) => {
      const button = e.target.closest?.('.game-btn')
      if (!button || button.contains(e.relatedTarget) || s.dragging) return
      if (performance.now() < quietUntil) return
      if (e.type === 'focusin' && !usingKeyboard) return
      if (sleeping) { sleeping = false; setAsleep(false) }
      say(WORDS.play, HOVER_FOR)
      if (s.mode === 'idle') armSleep()
    }
    document.addEventListener('close', onPopupClosed, true)    // "close" does not bubble: listen on the way down
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('pointerdown', onPointer, true)
    document.addEventListener('pointerover', onPointAtGame)
    document.addEventListener('focusin', onPointAtGame)

    const onScroll = () => {
      if (s.dragging) return
      const now = performance.now()
      const dy = window.scrollY - s.lastScroll
      const dt = Math.min(now - s.lastT, 100)   // after a long pause the first step counts as a quick one, not as a crawl
      s.lastScroll = window.scrollY
      s.lastT = now
      if (Math.abs(dy) < 1) return
      if (dt >= 1 && Math.abs(dy) / dt > FAST_SCROLL) s.fastUntil = now + FAST_FOR
      if (sleeping) { sleeping = false; clearBubbleTimers(); setFading(false); setBubble(null) }   // the "Zzz" goes away when it wakes
      setAsleep(false)                                             // any scrolling wakes the cat up
      clearTimeout(sleepTimer)
      clearTimeout(dwellTimer)                                     // still scrolling: not stopped yet
      if (reducedMotion()) {                                       // follow the page, but without walking
        place(); armSleep()
        clearTimeout(timer.current)
        timer.current = setTimeout(dwell, STOP_AFTER)
        return
      }
      const p = spot()
      const mode = now < s.fastUntil ? 'run' : 'walk'
      if (mode === 'run' && s.mode !== 'run') say(WORDS.run, SAY_FOR)   // it starts running, or speeds up
      s.mode = mode
      s.y = p.y
      s.width = p.width
      s.pos = { x: p.x, y: p.y }
      setCat({ x: p.x, y: p.y, width: p.width, mode, heading: dy > 0 ? 'down' : 'up', duration: FOLLOW[mode] })
      clearTimeout(timer.current)
      timer.current = setTimeout(rest, STOP_AFTER)
    }
    const onClick = (e) => {
      if (e.target.closest?.('.nav a[href^="#"]')) s.fastUntil = performance.now() + MENU_FAST_FOR
      // Clicking the game button opens the game: the "Let's play!" bubble of the page has done its job
      if (e.target.closest?.('.game-btn') && said.text === WORDS.play) { clearBubbleTimers(); setFading(false); setBubble(null) }
    }
    const resizer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place)
    resizer?.observe(document.body)

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', place)
    document.addEventListener('click', onClick)
    return () => {
      clearTimeout(timer.current)
      clearBubbleTimers()
      clearTimeout(sleepTimer)
      clearTimeout(dwellTimer)
      resizer?.disconnect()
      window.removeEventListener('blur', leave)
      window.removeEventListener('focus', back)
      document.removeEventListener('visibilitychange', onVisibility)
      document.removeEventListener('close', onPopupClosed, true)
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('pointerdown', onPointer, true)
      document.removeEventListener('pointerover', onPointAtGame)
      document.removeEventListener('focusin', onPointAtGame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', place)
      document.removeEventListener('click', onClick)
    }
  }, [opening])

  // "Let's go!" once for each new section it walks into (not at the start of every scroll), and a hint at the skills board
  // for visitors who stop there.
  useEffect(() => {
    const t = talk.current
    const changed = t.section !== section
    t.section = section
    if (!changed) return
    t.hintPending = section === 'skills'                                               // a new visit to the skills board; the hint waits until the page stops
    if (state.current.mode === 'walk') t.say?.(WORDS.walk, SAY_FOR, true)              // a new section is reason enough to speak
    else if (t.hintPending && state.current.mode === 'idle') t.dwell?.()               // already standing still when it arrives
  }, [section])

  // Dragging: take hold anywhere on the cat, carry it about, and on release it runs back to its place.
  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return
    const r = e.currentTarget.getBoundingClientRect()
    hold.current = { dx: e.clientX - (r.left + r.width / 2), dy: e.clientY - (r.top + r.height / 2) }
    e.currentTarget.setPointerCapture?.(e.pointerId)
    talk.current.grab?.()
  }
  const onPointerMove = (e) => { if (hold.current) talk.current.move?.(e.clientX - hold.current.dx, e.clientY - hold.current.dy) }
  const onPointerUp = () => { if (hold.current) { hold.current = null; talk.current.drop?.() } }

  // While walking the cat is on its side (head up or down); resting it faces the page, to its right.
  const classes = ['cat', cat.mode, cat.heading, asleep ? 'sleep' : ''].filter(Boolean).join(' ')
  return (
    <div className="cat-track" aria-hidden="true">
      <div
        className={classes}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{
          width: cat.width,
          height: (cat.width * CAT_HEIGHT) / CAT_WIDTH,
          transform: `translate(${cat.x - cat.width / 2}px, ${cat.y - (cat.width * CAT_HEIGHT) / CAT_WIDTH / 2}px)`,
          transitionDuration: `${cat.duration}s`,
        }}
      >
        <CatDrawing />
        {bubble && <div className={`cat-bubble${asleep ? ' zzz' : ''}${fading ? ' fading' : ''}`} key={bubbleKey}>{bubble}</div>}
      </div>
    </div>
  )
}
