import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Cat, { BUBBLE_ROOM, CAT_NAME, CAT_WIDTH, WORDS, isNormalReload, railSpot, scrollProgress, targetY } from '../components/Cat'

describe('cat rules', () => {
  it('reads how far down the page the window is, from 0 to 1', () => {
    expect(scrollProgress(0, 3000, 800)).toBe(0)
    expect(scrollProgress(1100, 3000, 800)).toBe(0.5)
    expect(scrollProgress(2200, 3000, 800)).toBe(1)
    expect(scrollProgress(5000, 3000, 800)).toBe(1)   // overscroll
    expect(scrollProgress(0, 600, 800)).toBe(0)       // a page shorter than the window
  })

  it('maps the whole page onto the rail, between the menu bar and the bottom of the window', () => {
    const top = targetY(0, 64, 800), bottom = targetY(1, 64, 800)
    expect(top - CAT_WIDTH / 2).toBeGreaterThanOrEqual(64 + BUBBLE_ROOM)   // room for the bubble above it, under the menu bar
    expect(bottom + CAT_WIDTH / 2).toBeLessThanOrEqual(800)      // never below the window
    expect(targetY(0.5, 64, 800)).toBeGreaterThan(top)
    expect(targetY(0.5, 64, 800)).toBeLessThan(bottom)
  })

  it('stands in the margin to the left of the text, never on the words, when there is room', () => {
    const { x, width } = railSpot(200, 1600)   // the text starts at 200 px
    expect(width).toBe(CAT_WIDTH)
    expect(x + width / 2).toBeLessThan(200)    // its right edge is left of the text
    expect(x - width / 2).toBeGreaterThanOrEqual(0)
  })

  it('gets smaller where the margin is narrow, so it still clears the text', () => {
    const wide = railSpot(200, 1280), narrow = railSpot(60, 1280)
    expect(narrow.width).toBeLessThan(wide.width)
    expect(narrow.x + narrow.width / 2).toBeLessThan(60)
    expect(narrow.x - narrow.width / 2).toBeGreaterThanOrEqual(0)
  })

  it('never gets tiny or leaves the window, even with almost no margin', () => {
    const { x, width } = railSpot(24, 390)
    expect(width).toBeGreaterThanOrEqual(30)
    expect(x - width / 2).toBeGreaterThanOrEqual(0)
    expect(x + width / 2).toBeLessThanOrEqual(390)
  })
})

describe('normal refresh or not', () => {
  const nav = (type) => ({ type })
  const file = (name, encoded, transferred) => ({ name: `https://site.test/assets/${name}`, encodedBodySize: encoded, transferSize: transferred })
  const perf = (type, files) => ({ getEntriesByType: (kind) => (kind === 'navigation' ? [nav(type)] : files) })

  it('a normal refresh: the page files come from the cache or are only re-checked', () => {
    expect(isNormalReload(perf('reload', [file('index-abc.js', 90000, 0), file('index-abc.css', 20000, 300)]))).toBe(true)   // cached
    expect(isNormalReload(perf('reload', [file('index-abc.js', 0, 300), file('index-abc.css', 0, 300)]))).toBe(true)         // re-checked: "not modified"
  })

  it('a hard refresh: the page files are downloaded in full', () => {
    expect(isNormalReload(perf('reload', [file('index-abc.js', 90000, 90400), file('index-abc.css', 20000, 20400)]))).toBe(false)
    expect(isNormalReload(perf('reload', [file('index-abc.js', 90000, 90400), file('index-abc.css', 0, 300)]))).toBe(false)    // one file downloaded is enough to tell
  })

  it('a first visit, or arriving by a link, or going back, is not a refresh', () => {
    const cached = [file('index-abc.js', 90000, 0)]
    for (const type of ['navigate', 'back_forward', 'prerender']) expect(isNormalReload(perf(type, cached))).toBe(false)
  })

  it('a refresh with nothing to tell it apart by counts as a normal one', () => {
    expect(isNormalReload(perf('reload', []))).toBe(true)
    expect(isNormalReload(perf('reload', [{ name: 'https://site.test/logo.png', encodedBodySize: 5, transferSize: 900 }]))).toBe(true)  // images do not count
  })

  it('does not break where the browser has no timing information', () => {
    expect(isNormalReload(null)).toBe(false)
    expect(isNormalReload({})).toBe(false)
    expect(isNormalReload({ getEntriesByType: () => { throw new Error('nope') } })).toBe(false)
  })
})

describe('Cat', () => {
  let now, scrollY
  beforeEach(() => {
    now = 1000; scrollY = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY })
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 3000 })
    // a main content from 100 px to 1000 px (text from 124 px, after 24 px of padding), under a 64 px menu bar; the window is 768 px tall
    const main = document.body.appendChild(document.createElement('main'))
    main.style.paddingLeft = '24px'
    main.getBoundingClientRect = () => ({ left: 100, right: 1000, top: 64, bottom: 3000, width: 900, height: 2936 })
    const nav = document.body.appendChild(document.createElement('header'))
    nav.className = 'nav'
    nav.getBoundingClientRect = () => ({ left: 0, right: 1024, top: 0, bottom: 64, width: 1024, height: 64 })
  })
  afterEach(() => {
    vi.restoreAllMocks(); vi.useRealTimers(); document.body.innerHTML = ''
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 })
    delete document.documentElement.scrollHeight
  })

  // scroll the page by `dy` px, `ms` after the last scroll
  const scroll = (dy, ms = 100) => { now += ms; scrollY += dy; act(() => { window.dispatchEvent(new Event('scroll')) }) }
  const catEl = (c) => c.querySelector('.cat')
  const pos = (c) => {
    const [, tx, ty] = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(catEl(c).style.transform)
    const width = parseFloat(catEl(c).style.width)
    return { x: Number(tx) + width / 2, y: Number(ty) + (width * 42) / 64 / 2, width }   // the middle of the cat
  }

  it('is decoration only: hidden from screen readers and not clickable', () => {
    const { container } = render(<Cat />)
    expect(container.querySelector('.cat-track')).toHaveAttribute('aria-hidden', 'true')
  })

  it('starts resting in the margin left of the text, as far down as the page is scrolled', () => {
    const { container } = render(<Cat />)
    expect(catEl(container)).toHaveClass('idle')
    const { x, width } = pos(container)
    expect(x + width / 2).toBeLessThan(124)                                // its right edge is left of the text (which starts at 124)
    expect(x - width / 2).toBeGreaterThanOrEqual(0)                        // and it is fully in the window
    const atTop = pos(container).y
    scrollY = 1100                                                         // half way down the page
    const { container: other } = render(<Cat />)
    expect(pos(other).y).toBeGreaterThan(atTop)
    expect(catEl(other)).toHaveClass('idle')
  })

  it('walks down while the page scrolls down, following the scroll, and stays in its column', () => {
    const { container } = render(<Cat />)
    const start = pos(container)
    scroll(50)
    expect(catEl(container)).toHaveClass('walk', 'down')
    const first = pos(container)
    expect(first.y).toBeGreaterThan(start.y)
    scroll(50)
    scroll(50)
    expect(catEl(container)).toHaveClass('walk', 'down')                    // keeps walking for as long as it scrolls
    expect(pos(container).y).toBeGreaterThan(first.y)
    expect(pos(container).x).toBe(start.x)                                  // only up and down
  })

  it('walks up, head first, when the page scrolls up', () => {
    scrollY = 1100
    const { container } = render(<Cat />)
    const start = pos(container)
    scroll(-60)
    expect(catEl(container)).toHaveClass('walk', 'up')
    expect(pos(container).y).toBeLessThan(start.y)
  })

  it('goes all the way along the rail with the page', () => {
    const { container } = render(<Cat />)
    const top = pos(container).y
    scroll(2200, 1000)                                                      // to the very bottom
    const bottom = pos(container).y
    expect(bottom).toBeGreaterThan(top + 400)
    expect(bottom + CAT_WIDTH / 2).toBeLessThanOrEqual(768)
  })

  it('runs after a fast scroll, and walks again once the scrolling is slow', () => {
    const { container } = render(<Cat />)
    scroll(300, 100)   // 3 px per ms
    expect(catEl(container)).toHaveClass('run')
    scroll(5, 2000)    // slow, long after the fast one
    expect(catEl(container)).toHaveClass('walk')
  })

  it('runs while the page scrolls after a click on a menu link', () => {
    const link = document.querySelector('.nav').appendChild(Object.assign(document.createElement('a'), { href: '#tools' }))
    link.addEventListener('click', (e) => e.preventDefault())
    const { container } = render(<Cat />)
    fireEvent.click(link)
    scroll(10, 50)   // a gentle first step of the smooth scroll
    expect(catEl(container)).toHaveClass('run')
  })

  it('stops and rests a moment after the scrolling stops', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { container } = render(<Cat />)
    scroll(40)
    expect(catEl(container)).toHaveClass('walk')
    act(() => { vi.advanceTimersByTime(300) })
    expect(catEl(container)).toHaveClass('idle')
    expect(catEl(container)).not.toHaveClass('down')
  })

  it('ignores a scroll of less than a pixel', () => {
    const { container } = render(<Cat />)
    scroll(0.4)
    expect(catEl(container)).toHaveClass('idle')
  })

  it('still follows the page but does not walk when the reader prefers reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const { container } = render(<Cat />)
    const start = pos(container).y
    scroll(400, 400)
    expect(pos(container).y).toBeGreaterThan(start)
    expect(catEl(container)).toHaveClass('idle')
    expect(catEl(container).style.transitionDuration).toBe('0s')
    vi.unstubAllGlobals()
  })

  describe('speech bubble and nap', () => {
    const bubble = (c) => c.querySelector('.cat-bubble')
    const wait = (ms) => act(() => { vi.advanceTimersByTime(ms); now += ms })

    beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))

    it('welcomes the visitor as soon as the site has loaded, then goes quiet', () => {
      const { container } = render(<Cat />)
      expect(bubble(container)).toHaveTextContent(WORDS.welcome)
      expect(WORDS.welcome).toMatch(/Kady.*companion/i)     // it introduces itself by name
      expect(CAT_NAME).toBe('Kady')
      wait(4600)
      expect(bubble(container)).toBeNull()
    })

    it('does not say "let\'s go" just because it starts walking', () => {
      const { container } = render(<Cat section="home" />)
      wait(4600)                       // the welcome has gone
      scroll(50)
      expect(catEl(container)).toHaveClass('walk')
      expect(bubble(container)).toBeNull()
    })

    it('says "let\'s go" when it walks into a new section', () => {
      const { container, rerender } = render(<Cat section="home" />)
      wait(4600)
      scroll(50)
      rerender(<Cat section="dashboard" />)
      expect(bubble(container)).toHaveTextContent(WORDS.walk)
    })

    it('says it once for each section, not again while it stays in the same one', () => {
      const { container, rerender } = render(<Cat section="home" />)
      wait(4600)
      scroll(50)
      rerender(<Cat section="dashboard" />)
      expect(bubble(container)).toHaveTextContent(WORDS.walk)
      wait(1700)
      expect(bubble(container)).toBeNull()
      scroll(50)                       // still in the dashboard: nothing to say
      scroll(50)
      rerender(<Cat section="dashboard" />)
      expect(bubble(container)).toBeNull()
      wait(3500)
      scroll(50)
      rerender(<Cat section="experience" />)   // a new section: it says it again
      expect(bubble(container)).toHaveTextContent(WORDS.walk)
    })

    // the visitor scrolls into the skills section and stops there (the 180 ms rest, then the 700 ms dwell)
    const stopInSkills = (rerender) => { scroll(50); rerender(<Cat section="skills" />) }

    it('tells the visitor to try the skills board once they stop in the skills section', () => {
      const { container, rerender } = render(<Cat section="experience" />)
      wait(4600)
      stopInSkills(rerender)
      expect(bubble(container)?.textContent).not.toBe(WORDS.skills)   // not while still scrolling
      wait(300)                                                       // scrolling has stopped
      expect(bubble(container)?.textContent).not.toBe(WORDS.skills)   // give them a moment
      wait(800)
      expect(bubble(container)).toHaveTextContent('Try moving the icons inside the board!')
      expect(WORDS.skills).toBe('Try moving the icons inside the board!')
    })

    it('does not say it to a visitor who only passes through the skills section', () => {
      const { container, rerender } = render(<Cat section="experience" />)
      wait(4600)
      stopInSkills(rerender)
      scroll(50); wait(100)                                           // keeps scrolling...
      rerender(<Cat section="tools" />)                               // ...and leaves the section
      wait(3000)                                                      // stops further down
      expect(bubble(container)?.textContent ?? '').not.toBe(WORDS.skills)
      rerender(<Cat section="tools" />)
      wait(3000)
      expect(bubble(container)?.textContent ?? '').not.toBe(WORDS.skills)
    })

    it('does not say it to a visitor who scrolls on before the pause is over', () => {
      const { container, rerender } = render(<Cat section="experience" />)
      wait(4600)
      stopInSkills(rerender)
      wait(400)                                                       // stopped for a moment...
      scroll(50)                                                      // ...then scrolls on
      wait(300)
      rerender(<Cat section="tools" />)
      wait(2000)
      expect(bubble(container)?.textContent ?? '').not.toBe(WORDS.skills)
    })

    it('says it however the visitor gets there: a fast scroll with a stop, or standing still when it arrives', () => {
      const { container, rerender } = render(<Cat section="experience" />)
      wait(4600)
      scroll(400, 100)                                                // a fast scroll: it runs
      rerender(<Cat section="skills" />)
      wait(300 + 800)
      expect(bubble(container)).toHaveTextContent(WORDS.skills)
      rerender(<Cat section="tools" />)
      wait(5000)
      rerender(<Cat section="skills" />)                              // back at rest, without any scrolling
      wait(800)
      expect(bubble(container)).toHaveTextContent(WORDS.skills)
    })

    it('says "let\'s go" on the way into the skills section, and the hint only when it stops', () => {
      const { container, rerender } = render(<Cat section="experience" />)
      wait(4600)
      stopInSkills(rerender)
      expect(bubble(container)).toHaveTextContent(WORDS.walk)
      wait(300 + 800)
      expect(bubble(container)).toHaveTextContent(WORDS.skills)
    })

    it('keeps the hint up long enough to read, then fades it', () => {
      const { container, rerender } = render(<Cat section="experience" />)
      wait(4600)
      stopInSkills(rerender)
      wait(300 + 800)
      wait(3000)                                                      // about 3.2 s after it came up
      expect(bubble(container)).toHaveTextContent(WORDS.skills)
      expect(bubble(container)).not.toHaveClass('fading')
      wait(1000)                                                      // near the end of its 4.5 s
      expect(bubble(container)).toHaveClass('fading')
      wait(300)
      expect(bubble(container)).toBeNull()
    })

    it('says it only once for each stop, and again on the next visit', () => {
      const { container, rerender } = render(<Cat section="experience" />)
      wait(4600)
      stopInSkills(rerender)
      wait(300 + 800 + 5000)
      expect(bubble(container)).toBeNull()                            // said, and gone
      wait(3000)
      expect(bubble(container)).toBeNull()                            // not again while it stays there
      rerender(<Cat section="tools" />)
      scroll(50)
      rerender(<Cat section="skills" />)
      wait(300 + 800)
      expect(bubble(container)).toHaveTextContent(WORDS.skills)
    })

    it('never gives the hint for the other sections', () => {
      const { container, rerender } = render(<Cat section="experience" />)
      wait(4600)
      for (const section of ['tools', 'projects', 'education']) {
        scroll(50)
        rerender(<Cat section={section} />)
        wait(300 + 800)
        expect(bubble(container)?.textContent ?? '').not.toBe(WORDS.skills)
      }
    })

    it('says it when the reader prefers reduced motion too, once the page has stopped', () => {
      vi.stubGlobal('matchMedia', () => ({ matches: true }))
      const { container, rerender } = render(<Cat section="experience" />)
      wait(4600)
      scroll(50)
      rerender(<Cat section="skills" />)
      wait(300 + 800)
      expect(bubble(container)).toHaveTextContent(WORDS.skills)
      vi.unstubAllGlobals()
    })

    it('says nothing about a new section when it is not walking', () => {
      const { container, rerender } = render(<Cat section="home" />)
      wait(4600)
      rerender(<Cat section="dashboard" />)    // e.g. the page height changed while it rests
      expect(bubble(container)).toBeNull()
    })

    it('says "wait for me" when it starts running', () => {
      const { container } = render(<Cat />)
      scroll(400, 100)   // fast
      expect(catEl(container)).toHaveClass('run')
      expect(bubble(container)).toHaveTextContent(WORDS.run)
    })

    it('says "wait for me" when a walk turns into a run', () => {
      const { container } = render(<Cat />)
      wait(4600)
      scroll(50)
      expect(catEl(container)).toHaveClass('walk')
      scroll(500, 100)
      expect(catEl(container)).toHaveClass('run')
      expect(bubble(container)).toHaveTextContent(WORDS.run)
    })

    it('takes the bubble down after a moment, and says it again for the very next section', () => {
      const { container, rerender } = render(<Cat section="home" />)
      wait(4600)
      scroll(50)
      rerender(<Cat section="dashboard" />)
      expect(bubble(container)).toHaveTextContent(WORDS.walk)
      wait(1700)
      expect(bubble(container)).toBeNull()
      scroll(50)
      rerender(<Cat section="experience" />)   // another new section, even just after the last one
      expect(bubble(container)).toHaveTextContent(WORDS.walk)
    })

    it('does not nag with "wait for me" over and over', () => {
      const { container } = render(<Cat />)
      wait(4600)
      scroll(400, 100)
      expect(bubble(container)).toHaveTextContent(WORDS.run)
      wait(1700)
      expect(bubble(container)).toBeNull()
      scroll(5, 500); scroll(400, 100)         // slows down, then speeds up again within 3 s
      expect(bubble(container)).toBeNull()
    })

    it('falls asleep after 10 quiet seconds, with a "Zzz" bubble', () => {
      const { container } = render(<Cat />)
      wait(9900)
      expect(catEl(container)).not.toHaveClass('sleep')
      wait(200)
      expect(catEl(container)).toHaveClass('sleep')
      expect(bubble(container)).toHaveTextContent(WORDS.sleep)
    })

    it('waits 10 seconds after the scrolling stops before it sleeps', () => {
      const { container } = render(<Cat />)
      wait(4000)
      scroll(50)                       // the nap timer starts again once it has rested
      wait(9000)
      expect(catEl(container)).not.toHaveClass('sleep')
      wait(2000)
      expect(catEl(container)).toHaveClass('sleep')
    })

    it('wakes up as soon as the page scrolls', () => {
      const { container } = render(<Cat />)
      wait(10500)
      expect(catEl(container)).toHaveClass('sleep')
      scroll(50)
      expect(catEl(container)).not.toHaveClass('sleep')
      expect(catEl(container)).toHaveClass('walk')
      expect(bubble(container)).toBeNull()      // the "Zzz" has gone
    })

    it('does not nap while it is still walking', () => {
      const { container } = render(<Cat />)
      for (let i = 0; i < 12; i++) { scroll(30); wait(120) }   // scrolling for a good while
      expect(catEl(container)).not.toHaveClass('sleep')
    })
  })

  describe('welcome back', () => {
    beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))
    afterEach(() => { vi.restoreAllMocks(); delete document.visibilityState })
    const wait = (ms) => act(() => { vi.advanceTimersByTime(ms); now += ms })
    const bubble = (c) => c.querySelector('.cat-bubble')
    const visibility = (state) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
      act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    }
    const away = () => act(() => { window.dispatchEvent(new Event('blur')) })
    const back = () => act(() => { window.dispatchEvent(new Event('focus')) })

    it('welcomes the visitor back after a normal refresh, instead of introducing itself again', () => {
      vi.spyOn(performance, 'getEntriesByType').mockImplementation((kind) => (kind === 'navigation' ? [{ type: 'reload' }] : [{ name: 'https://s.test/a.js', encodedBodySize: 900, transferSize: 0 }]))
      const { container } = render(<Cat />)
      expect(bubble(container)).toHaveTextContent(WORDS.back)
      expect(bubble(container)).not.toHaveTextContent(CAT_NAME)
    })

    it('introduces itself as Kady after a hard refresh', () => {
      vi.spyOn(performance, 'getEntriesByType').mockImplementation((kind) => (kind === 'navigation' ? [{ type: 'reload' }] : [{ name: 'https://s.test/a.js', encodedBodySize: 900, transferSize: 1300 }]))
      const { container } = render(<Cat />)
      expect(bubble(container)).toHaveTextContent(`I'm ${CAT_NAME}`)
    })

    it('says "Welcome back!" when the visitor returns to the tab after a while', () => {
      const { container } = render(<Cat />)
      wait(4600)
      expect(bubble(container)).toBeNull()
      visibility('hidden')
      wait(8000)
      visibility('visible')
      expect(bubble(container)).toHaveTextContent(WORDS.back)
    })

    it('says "Welcome back!" when the visitor returns from another app (the window loses and regains focus)', () => {
      const { container } = render(<Cat />)
      wait(4600)
      away()
      wait(5000)
      back()
      expect(bubble(container)).toHaveTextContent(WORDS.back)
    })

    it('says it only once when both the tab and the window report the return', () => {
      const { container } = render(<Cat />)
      wait(4600)
      visibility('hidden'); away()
      wait(5000)
      back(); visibility('visible')
      expect(container.querySelectorAll('.cat-bubble')).toHaveLength(1)
      expect(bubble(container)).toHaveTextContent(WORDS.back)
    })

    it('says nothing for a very short absence', () => {
      const { container } = render(<Cat />)
      wait(4600)
      away()
      wait(1000)
      back()
      expect(bubble(container)).toBeNull()
    })

    it('wakes a sleeping cat that the visitor comes back to', () => {
      const { container } = render(<Cat />)
      wait(10500)
      expect(catEl(container)).toHaveClass('sleep')
      visibility('hidden')
      wait(6000)
      visibility('visible')
      expect(catEl(container)).not.toHaveClass('sleep')
      expect(bubble(container)).toHaveTextContent(WORDS.back)
    })

    it('the welcome back bubble fades away, and the cat can nap again later', () => {
      const { container } = render(<Cat />)
      wait(4600)
      away(); wait(4000); back()
      wait(4300)
      expect(bubble(container)).toHaveClass('fading')
      wait(300)
      expect(bubble(container)).toBeNull()
      wait(10500)
      expect(catEl(container)).toHaveClass('sleep')
    })

    it('does not say "Welcome back" while the cat is being carried', () => {
      const { container } = render(<Cat />)
      wait(4600)
      const el = catEl(container)
      el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 64, height: 42, right: 64, bottom: 42 })
      const down = new MouseEvent('pointerdown', { clientX: 5, clientY: 5, button: 0, bubbles: true })
      Object.defineProperty(down, 'pointerId', { value: 1 })
      act(() => { fireEvent(el, down) })
      wait(1700)                                // its "No!" is over
      away(); wait(5000); back()
      expect(bubble(container)).toBeNull()
    })
  })

  describe('pointing at the game button', () => {
    beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))
    const wait = (ms) => act(() => { vi.advanceTimersByTime(ms); now += ms })
    const bubble = (c) => c.querySelector('.cat-bubble')
    const button = () => document.body.appendChild(Object.assign(document.createElement('button'), { className: 'btn game-btn', textContent: 'Play Bug Catcher' }))
    const over = (el, from = null) => act(() => { el.dispatchEvent(new MouseEvent('pointerover', { bubbles: true, relatedTarget: from })) })

    it('says "Let\'s play!" when the pointer comes onto the Play Bug Catcher button, then fades', () => {
      const { container } = render(<Cat />)
      wait(4600)
      const btn = button()
      over(btn)
      expect(bubble(container)).toHaveTextContent("Let's play!")
      expect(WORDS.play).toBe("Let's play!")
      wait(2300)
      expect(bubble(container)).toHaveClass('fading')
      wait(300)
      expect(bubble(container)).toBeNull()
    })

    const focusIn = (el) => act(() => { el.dispatchEvent(new FocusEvent('focusin', { bubbles: true })) })
    const press = (key) => act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })) })
    const closePopup = () => act(() => { document.body.appendChild(document.createElement('dialog')).dispatchEvent(new Event('close')) })

    it('says it for keyboard users too, when they tab to the button', () => {
      const { container } = render(<Cat />)
      wait(4600)
      press('Tab')
      focusIn(button())
      expect(bubble(container)).toHaveTextContent(WORDS.play)
    })

    it('does not say it when the button gets focus without the keyboard (a click, or a script)', () => {
      const { container } = render(<Cat />)
      wait(4600)
      act(() => { document.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })) })
      focusIn(button())
      expect(bubble(container)).toBeNull()
    })

    it('does not say it when a pop-up closes and gives the button its focus back', () => {
      const { container } = render(<Cat />)
      wait(4600)
      press('Escape')                       // even when the pop-up was closed with the keyboard
      closePopup()
      focusIn(button())
      expect(bubble(container)).toBeNull()
    })

    it('does not say it when a pop-up closes and the pointer is found over the button', () => {
      const { container } = render(<Cat />)
      wait(4600)
      const btn = button()
      closePopup()
      over(btn)
      expect(bubble(container)).toBeNull()
    })

    it('says it again once the pop-up has been closed for a moment', () => {
      const { container } = render(<Cat />)
      wait(4600)
      const btn = button()
      closePopup()
      wait(700)
      over(btn)
      expect(bubble(container)).toHaveTextContent(WORDS.play)
    })

    it('puts the bubble away at once when the button is clicked, so it is not still there when the pop-up closes', () => {
      const { container } = render(<Cat />)
      wait(4600)
      const btn = button()
      over(btn)
      expect(bubble(container)).toHaveTextContent(WORDS.play)
      act(() => { btn.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
      expect(bubble(container)).toBeNull()
    })

    it('leaves other bubbles alone when the button is clicked', () => {
      const { container } = render(<Cat />)                       // the welcome is still up
      expect(bubble(container)).toHaveTextContent(WORDS.welcome)
      act(() => { button().dispatchEvent(new MouseEvent('click', { bubbles: true })) })
      expect(bubble(container)).toHaveTextContent(WORDS.welcome)
    })

    it('does not say it for other things the pointer passes over', () => {
      const { container } = render(<Cat />)
      wait(4600)
      const other = document.body.appendChild(document.createElement('button'))
      over(other)
      expect(bubble(container)).toBeNull()
    })

    it('says it once, not again for every little part of the button the pointer crosses', () => {
      const { container } = render(<Cat />)
      wait(4600)
      const btn = button()
      const label = btn.appendChild(document.createElement('span'))
      over(btn)
      wait(2700)                                         // gone
      over(label, btn)                                   // moving inside the button: not a new visit
      expect(bubble(container)).toBeNull()
    })

    it('wakes a sleeping cat to say it', () => {
      const { container } = render(<Cat />)
      wait(10500)
      expect(catEl(container)).toHaveClass('sleep')
      over(button())
      expect(catEl(container)).not.toHaveClass('sleep')
      expect(bubble(container)).toHaveTextContent(WORDS.play)
    })

    it('the cat can nap again afterwards', () => {
      const { container } = render(<Cat />)
      wait(4600)
      over(button())
      wait(10500)
      expect(catEl(container)).toHaveClass('sleep')
    })
  })

  describe('dragging', () => {
    beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))
    const wait = (ms) => act(() => { vi.advanceTimersByTime(ms); now += ms })
    // a pointer event as the cat sees it (jsdom has no PointerEvent)
    const pointer = (el, type, x, y) => {
      const e = new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true })
      Object.defineProperty(e, 'pointerId', { value: 1 })
      act(() => { fireEvent(el, e) })
    }
    // give the cat a real box where it stands now, so the pointer can take hold of it at its middle
    const boxed = (c) => {
      const el = catEl(c)
      el.getBoundingClientRect = () => { const p = pos(c); return { left: p.x - p.width / 2, top: p.y - 10.5, width: p.width, height: 21, right: 0, bottom: 0 } }
      return el
    }

    it('can be picked up and carried: it follows the pointer and kicks its legs', () => {
      const { container } = render(<Cat />)
      const el = boxed(container)
      const home = pos(container)
      pointer(el, 'pointerdown', home.x, home.y)
      expect(el).toHaveClass('held')
      pointer(el, 'pointermove', 500, 400)
      expect(pos(container).x).toBeCloseTo(500)
      expect(pos(container).y).toBeCloseTo(400)
      expect(el.style.transitionDuration).toBe('0s')      // sticks to the pointer, no sliding
    })

    it('keeps the cat inside the window while it is carried', () => {
      const { container } = render(<Cat />)
      const el = boxed(container)
      const home = pos(container)
      pointer(el, 'pointerdown', home.x, home.y)
      pointer(el, 'pointermove', 9000, 9000)
      expect(pos(container).x).toBeLessThanOrEqual(1024)
      expect(pos(container).y).toBeLessThanOrEqual(768)
      pointer(el, 'pointermove', -50, -50)
      expect(pos(container).x).toBeGreaterThanOrEqual(0)
      expect(pos(container).y).toBeGreaterThanOrEqual(0)
    })

    it('runs back to its place on the left when it is let go, then rests', () => {
      const { container } = render(<Cat />)
      const el = boxed(container)
      const home = pos(container)
      pointer(el, 'pointerdown', home.x, home.y)
      pointer(el, 'pointermove', 600, 500)
      pointer(el, 'pointerup', 600, 500)
      expect(el).toHaveClass('run', 'left')               // heading back to the left
      expect(el).not.toHaveClass('held')
      expect(pos(container).x).toBeCloseTo(home.x)         // its old place on the rail
      expect(pos(container).y).toBeCloseTo(home.y)
      expect(el.style.transitionDuration).not.toBe('0s')   // it travels there, it does not jump
      wait(1500)
      expect(el).toHaveClass('idle')
    })

    it('returns to where the page is now, not to where it was picked up', () => {
      const { container } = render(<Cat />)
      const el = boxed(container)
      const home = pos(container)
      pointer(el, 'pointerdown', home.x, home.y)
      pointer(el, 'pointermove', 600, 300)
      scrollY = 1100                                       // the page moves while the cat is in the air
      act(() => { window.dispatchEvent(new Event('scroll')) })
      expect(pos(container).y).toBeCloseTo(300)            // the scroll does not pull the cat out of the hand
      pointer(el, 'pointerup', 600, 300)
      expect(pos(container).y).toBeGreaterThan(home.y)     // lower on the rail, as the page is further down
      expect(pos(container).x).toBeCloseTo(home.x)
    })

    it('wakes a sleeping cat when it is picked up', () => {
      const { container } = render(<Cat />)
      const el = boxed(container)
      wait(10500)
      expect(el).toHaveClass('sleep')
      pointer(el, 'pointerdown', pos(container).x, pos(container).y)
      expect(el).not.toHaveClass('sleep')
      expect(container.querySelector('.cat-bubble')).toHaveTextContent(WORDS.grab)   // not "Zzz" any more: it says "No!"
    })

    it('does not fall asleep in the hand, and naps again 10 seconds after it is back', () => {
      const { container } = render(<Cat />)
      const el = boxed(container)
      const home = pos(container)
      pointer(el, 'pointerdown', home.x, home.y)
      wait(15000)
      expect(el).not.toHaveClass('sleep')
      pointer(el, 'pointerup', home.x, home.y)
      wait(1000)
      expect(el).toHaveClass('idle')
      wait(10200)
      expect(el).toHaveClass('sleep')
    })

    it('does not move on a plain click without dragging', () => {
      const { container } = render(<Cat />)
      const el = boxed(container)
      const home = pos(container)
      pointer(el, 'pointerdown', home.x, home.y)
      pointer(el, 'pointerup', home.x, home.y)
      expect(pos(container).x).toBeCloseTo(home.x)
      expect(pos(container).y).toBeCloseTo(home.y)
    })

    it('says "No!" when it is picked up, then the bubble fades away', () => {
      const { container } = render(<Cat />)
      const el = boxed(container)
      wait(4600)                                            // the welcome has gone
      pointer(el, 'pointerdown', pos(container).x, pos(container).y)
      const bubble = () => container.querySelector('.cat-bubble')
      expect(bubble()).toHaveTextContent(WORDS.grab)
      expect(WORDS.grab).toBe('No!')
      expect(bubble()).not.toHaveClass('fading')
      wait(1300)                                            // near the end of its time: it starts to fade
      expect(bubble()).toHaveClass('fading')
      wait(300)
      expect(bubble()).toBeNull()                           // and is gone, even though the cat is still in the hand
      expect(el).toHaveClass('held')
    })

    it('says "No!" every time it is picked up', () => {
      const { container } = render(<Cat />)
      const el = boxed(container)
      wait(4600)
      for (let i = 0; i < 2; i++) {
        const home = pos(container)
        pointer(el, 'pointerdown', home.x, home.y)
        expect(container.querySelector('.cat-bubble')).toHaveTextContent(WORDS.grab)
        pointer(el, 'pointerup', home.x, home.y)
        wait(2500)
      }
    })

    it('says nothing while it runs home, then sighs "Whew!" once it is back in its place', () => {
      const { container } = render(<Cat />)
      const el = boxed(container)
      wait(4600)
      const home = pos(container)
      pointer(el, 'pointerdown', home.x, home.y)
      pointer(el, 'pointermove', 700, 500)
      wait(1600)                                            // the "No!" is over
      pointer(el, 'pointerup', 700, 500)
      expect(el).toHaveClass('run')
      expect(container.querySelector('.cat-bubble')).toBeNull()   // right after the release: no bubble yet
      wait(300)
      expect(el).toHaveClass('run')                         // still on its way
      expect(container.querySelector('.cat-bubble')).toBeNull()
      wait(1200)                                            // arrived
      expect(el).toHaveClass('idle')
      expect(container.querySelector('.cat-bubble')).toHaveTextContent(WORDS.drop)
      expect(WORDS.drop).toMatch(/whew/i)
    })

    it('fades the "Whew!" bubble away after a while', () => {
      const { container } = render(<Cat />)
      const el = boxed(container)
      wait(4600)
      const home = pos(container)
      pointer(el, 'pointerdown', home.x, home.y)
      pointer(el, 'pointermove', 700, 500)
      wait(1600)
      pointer(el, 'pointerup', 700, 500)
      wait(1500)                                            // back home since about 0.25 s: "Whew!" is up
      expect(container.querySelector('.cat-bubble')).toHaveTextContent(WORDS.drop)
      wait(1500)                                            // near the end of its 2 s
      expect(container.querySelector('.cat-bubble')).toHaveClass('fading')
      wait(300)
      expect(container.querySelector('.cat-bubble')).toBeNull()
    })

    it('does not say "Whew!" if it is picked up again before it gets home', () => {
      const { container } = render(<Cat />)
      const el = boxed(container)
      wait(4600)
      const home = pos(container)
      pointer(el, 'pointerdown', home.x, home.y)
      pointer(el, 'pointermove', 700, 500)
      pointer(el, 'pointerup', 700, 500)
      wait(200)                                             // on its way
      pointer(el, 'pointerdown', pos(container).x, pos(container).y)
      expect(container.querySelector('.cat-bubble')).toHaveTextContent(WORDS.grab)
      wait(1000)
      expect(container.querySelector('.cat-bubble')?.textContent).not.toBe(WORDS.drop)
    })

    it('keeps "No!" up while it runs home after a quick pick-up, then says "Whew!" on arrival', () => {
      const { container } = render(<Cat />)
      const el = boxed(container)
      wait(4600)
      const home = pos(container)
      pointer(el, 'pointerdown', home.x, home.y)
      pointer(el, 'pointerup', home.x, home.y)
      expect(container.querySelector('.cat-bubble')).toHaveTextContent(WORDS.grab)
      wait(500)                                             // it is home again
      expect(el).toHaveClass('idle')
      expect(container.querySelector('.cat-bubble')).toHaveTextContent(WORDS.drop)
    })
  })
})
