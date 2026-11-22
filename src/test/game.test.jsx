import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Dashboard, { parsePeriod } from '../components/Dashboard'
import Hero from '../components/Hero'
import useProgress from '../hooks/useProgress'
import { H, LANDSCAPE, LIVES, MARK_SECONDS, W, createGame, fallSpeed, hit, spawnEvery, step } from '../game/bugCatcher'
import { experience, skills } from '../data/profile'

const item = (kind, x = 100, y = 100) => ({ id: 1, kind, r: 18, x, y, vy: 0 })

describe('Bug Catcher rules', () => {
  it('starts with full lives and no score', () => {
    const g = createGame()
    expect(g).toMatchObject({ score: 0, lives: LIVES, over: false })
  })

  it('squashing a bug scores a point and removes it', () => {
    const g = createGame(); g.items.push(item('bug'))
    expect(hit(g, 100, 100)).toBe('bug')
    expect(g.score).toBe(1)
    expect(g.items).toHaveLength(0)
  })

  it('clicking a feature costs a life and scores nothing', () => {
    const g = createGame(); g.items.push(item('gem'))
    expect(hit(g, 100, 100)).toBe('gem')
    expect(g.score).toBe(0)
    expect(g.lives).toBe(LIVES - 1)
  })

  it('a click on empty space costs a life and leaves a red mark', () => {
    const g = createGame(); g.items.push(item('bug'))
    expect(hit(g, 300, 400)).toBeNull()
    expect(g.score).toBe(0)
    expect(g.lives).toBe(LIVES - 1)
    expect(g.marks).toEqual([{ x: 300, y: 400, age: 0 }])
  })

  it('hitting a feature also leaves a red mark, but squashing a bug does not', () => {
    const g = createGame(); g.items.push(item('gem'), { ...item('bug', 250, 250), id: 2 })
    hit(g, 250, 250)
    expect(g.marks).toHaveLength(0)
    hit(g, 100, 100)
    expect(g.marks).toHaveLength(1)
  })

  it('on the last life, tapping a bug that overlaps a feature squashes the bug and the game goes on', () => {
    const g = createGame(); g.lives = 1
    g.items.push({ ...item('bug', 110, 100), id: 1 }, { ...item('gem', 100, 100), id: 2 })   // the feature is newer
    expect(hit(g, 103, 100)).toBe('bug')
    expect(g.over).toBe(false)
    expect(g.lives).toBe(1)
    expect(g.score).toBe(1)
  })

  it('on the last life, squashing bugs never ends the game', () => {
    const g = createGame(); g.lives = 1; g.spawnIn = 99
    for (let i = 0; i < 5; i++) { g.items.push(item('bug', 100, 100)); hit(g, 100, 100) }
    expect(g.over).toBe(false)
    expect(g.score).toBe(5)
  })

  it('the wide playfield spawns across its full width and ends bugs at its own bottom', () => {
    const g = createGame(LANDSCAPE)
    expect(g).toMatchObject({ w: 640, h: 480 })
    step(g, 0.7, () => 0.99)
    expect(g.items[0].x).toBeGreaterThan(360)   // beyond the tall field's width
  })

  it('the red mark disappears after a moment', () => {
    const g = createGame(); g.spawnIn = 99
    hit(g, 300, 400)
    step(g, MARK_SECONDS + 0.1)
    expect(g.marks).toHaveLength(0)
  })

  it('a bug reaching the bottom costs a life, a missed feature does not', () => {
    const g = createGame(); g.spawnIn = 99
    g.items.push(item('bug', 50, H + 100), item('gem', 200, H + 100))
    step(g, 0.016)
    expect(g.lives).toBe(LIVES - 1)
    expect(g.items).toHaveLength(0)
  })

  it('ends when the last life is lost and ignores clicks afterwards', () => {
    const g = createGame(); g.lives = 1; g.spawnIn = 99
    g.items.push(item('bug', 50, H + 100))
    step(g, 0.016)
    expect(g.over).toBe(true)
    g.items.push(item('bug'))
    expect(hit(g, 100, 100)).toBeNull()
  })

  it('spawns items inside the field, and gets faster and busier over time', () => {
    const g = createGame()
    step(g, 0.7, () => 0.5)
    expect(g.items.length).toBeGreaterThan(0)
    for (const it of g.items) {
      expect(it.x).toBeGreaterThanOrEqual(0)
      expect(it.x).toBeLessThanOrEqual(W)
    }
    expect(fallSpeed(60)).toBeGreaterThan(fallSpeed(0))
    expect(spawnEvery(60)).toBeLessThan(spawnEvery(0))
    expect(spawnEvery(1000)).toBeGreaterThan(0)   // never hits zero
  })
})

describe('useProgress', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('records games, keeps the best score and survives a reload', () => {
    const { result, unmount } = renderHook(() => useProgress())
    act(() => result.current.recordGame(5))
    act(() => result.current.recordGame(3))
    expect(result.current.progress).toMatchObject({ best: 5, plays: 2, bugs: 8 })
    unmount()
    const again = renderHook(() => useProgress())
    expect(again.result.current.progress).toMatchObject({ best: 5, plays: 2, bugs: 8 })
  })

  it('counts each explored section once, and reset clears everything', () => {
    const { result } = renderHook(() => useProgress())
    act(() => { result.current.markSeen('about'); result.current.markSeen('about'); result.current.markSeen('skills') })
    expect(result.current.progress.seen).toEqual(['about', 'skills'])
    act(() => result.current.reset())
    expect(result.current.progress).toEqual({ best: 0, plays: 0, bugs: 0, seen: [] })
  })

  it('still works when storage is blocked or holds junk', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    const { result } = renderHook(() => useProgress())
    act(() => result.current.recordGame(2))
    expect(result.current.progress.best).toBe(2)
  })

  it('ignores a damaged saved value', () => {
    localStorage.setItem('about-me-progress', '{"best":-4,"seen":"x"}')
    const { result } = renderHook(() => useProgress())
    expect(result.current.progress).toEqual({ best: 0, plays: 0, bugs: 0, seen: [] })
  })
})

describe('Dashboard', () => {
  const progress = { best: 7, plays: 2, bugs: 9, seen: ['home', 'about'] }
  const renderDash = (onReset = () => {}) => render(
    <Dashboard skills={skills} experience={experience} progress={progress} total={9} onReset={onReset} />,
  )

  it('reads periods as decimal years', () => {
    const now = new Date(2026, 6, 1)
    expect(parsePeriod('Jan 2016 – Dec 2016', now)).toEqual([2016, 2017])   // the last month counts in full: 1 year
    expect(parsePeriod('Nov 2022 – Present', now)[1]).toBeCloseTo(2026.5)
    expect(parsePeriod('sometime', now)).toBeNull()
  })

  it('shows a column for each skill area and a donut slice with a legend entry for each role', () => {
    renderDash()
    for (const g of skills.filter((x) => x.years)) {   // areas without years are not charted
      expect(screen.getAllByText(g.group).length).toBeGreaterThan(0)
      expect(screen.getAllByText(`${g.years} yrs`).length).toBeGreaterThan(0)
    }
    for (const j of experience) expect(screen.getAllByText(j.role).length).toBeGreaterThan(0)
    expect(screen.getByText('Where my years went')).toBeInTheDocument()
    expect(document.querySelectorAll('.donut-slice')).toHaveLength(experience.length)
    expect(document.querySelectorAll('.donut-legend li')).toHaveLength(experience.length)
  })

  it('fills the columns only once the charts scroll into view', () => {
    let trigger
    vi.stubGlobal('IntersectionObserver', class { constructor(cb) { trigger = cb } observe() {} disconnect() {} })
    const { container } = renderDash()
    const heights = () => [...container.querySelectorAll('.col-fill')].map((el) => el.style.height)
    expect(heights().every((h) => h === '0%')).toBe(true)
    act(() => trigger([{ isIntersecting: true }]))
    expect(heights().some((h) => h === '100%')).toBe(true)   // the longest column fills the track
    vi.unstubAllGlobals()
  })

  it('plays the fill-in again when a link to the dashboard is clicked', () => {
    const observers = []
    vi.stubGlobal('IntersectionObserver', class { constructor(cb) { observers.push(cb) } observe() {} disconnect() {} })
    const { container } = renderDash()
    const heights = () => [...container.querySelectorAll('.col-fill')].map((el) => el.style.height)
    act(() => observers.at(-1)([{ isIntersecting: true }]))
    expect(heights().some((h) => h === '100%')).toBe(true)
    const link = document.body.appendChild(Object.assign(document.createElement('a'), { href: '#dashboard' }))
    link.addEventListener('click', (e) => e.preventDefault())
    fireEvent.click(link)
    expect(heights().every((h) => h === '0%')).toBe(true)          // emptied, ready to fill again
    act(() => observers.at(-1)([{ isIntersecting: true }]))
    expect(heights().some((h) => h === '100%')).toBe(true)
    link.remove()
    vi.unstubAllGlobals()
  })

  it('opens the report with the visitor numbers, and Reset calls back', () => {
    const onReset = vi.fn()
    renderDash(onReset)
    fireEvent.click(screen.getByRole('button', { name: /My report/ }))
    expect(screen.getByText('2 of 9')).toBeInTheDocument()
    expect(screen.getByText('Best score').nextSibling).toHaveTextContent('7')
    fireEvent.click(screen.getByRole('button', { name: 'Reset my report' }))
    expect(onReset).toHaveBeenCalled()
  })
})

describe('Hero portrait', () => {
  it('shows the cartoon portrait with a description for screen readers', () => {
    render(<Hero profile={{ name: 'A B', title: 't', summary: 'x' }} highlights={[]} />)
    const img = screen.getByRole('img', { name: /Cartoon portrait/ })
    expect(img).toHaveAttribute('src', expect.stringMatching(/avatar\.webp$/))
  })
})

describe('Kady in the game header', () => {
  it('sits in the pop-up header, right after the title, with a "Let\'s play!" bubble when the game opens', () => {
    render(<Hero profile={{ name: 'A B', title: 't', summary: 'x' }} highlights={[]} />)
    expect(document.querySelector('.cat-peek')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Play Bug Catcher/ }))
    const head = document.querySelector('.game-dialog .paper-head')
    const cat = head.querySelector('.cat-peek')
    const title = head.querySelector('.game-title')
    expect(cat.parentElement).toBe(title)                                  // in the title row...
    expect(title.firstElementChild).toContainElement(head.querySelector('h2'))
    expect(cat.previousElementSibling).toContainElement(head.querySelector('h2'))   // ...straight after the title text
    expect(cat).toBeInTheDocument()
    expect(cat.querySelector('svg')).toBeInTheDocument()
    expect(cat).toHaveTextContent("Let's play!")
    expect(cat).toHaveAttribute('aria-hidden', 'true')            // decoration only
    expect(head.querySelector('h2')).toHaveTextContent('Bug Catcher')   // the title and Close button are still there
    expect(within(head).getByRole('button', { name: 'Close' })).toBeInTheDocument()
  })

  it('leaves with the pop-up, and is back the next time it opens', () => {
    render(<Hero profile={{ name: 'A B', title: 't', summary: 'x' }} highlights={[]} />)
    fireEvent.click(screen.getByRole('button', { name: /Play Bug Catcher/ }))
    fireEvent.click(within(document.querySelector('.game-dialog')).getByRole('button', { name: 'Close' }))
    expect(document.querySelector('.cat-peek')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Play Bug Catcher/ }))
    expect(document.querySelector('.cat-peek')).toBeInTheDocument()
  })
})

describe('Hero game button', () => {
  it('opens the game pop-up and shows the start screen', () => {
    render(<Hero profile={{ name: 'A B', title: 't', summary: 'x' }} highlights={[]} />)
    fireEvent.click(screen.getByRole('button', { name: /Play Bug Catcher/ }))
    expect(screen.getByRole('heading', { name: 'How to play' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
  })
})
