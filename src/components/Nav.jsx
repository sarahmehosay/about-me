import { useEffect, useRef, useState } from 'react'
import useTheme from '../hooks/useTheme'
import Icon from './Icons'
import { RESUME_HREF } from '../data/profile'

// Menu links.
const LINKS = [
  ['home', 'Home'],
  ['dashboard', 'Dashboard'],
  ['experience', 'Experience'],
  ['skills', 'Skills'],
  ['tools', 'Tools'],
  ['projects', 'Work'],
  ['education', 'Education'],
]
// Every section in page order, with the menu item it highlights.
const SECTIONS = [
  ['home', 'home'],
  ['dashboard', 'dashboard'],
  ['experience', 'experience'],
  ['skills', 'skills'],
  ['tools', 'tools'],
  ['projects', 'projects'],
  ['education', 'education'],
  ['contact', 'contact'],
]

// Sections that sit inside another one (the dashboard is part of the home section).
const NESTED = { dashboard: 'home' }

export default function Nav({ name, page, docsHref, hide = [], onActiveChange }) {
  const [active, setActive] = useState('home')
  const navRef = useRef(null)
  const [theme, toggleTheme] = useTheme()

  // On the profile page, highlight the section being looked at. Whichever happened last decides:
  // - the mouse moved over the page: the section under the pointer;
  // - the page scrolled (or touch, or the pointer left the window): the section filling most of the screen,
  //   or "Let's talk" once the page is scrolled to the bottom.
  useEffect(() => {
    if (page !== 'home') return
    const raf = { id: 0 } // pending animation frame, so updates run at most once per frame
    const pointer = { x: null, y: null, active: false } // last real mouse position; active = it moved after the last scroll

    // Which menu item owns the most visible pixels. A section inside another (the dashboard in the home
    // section) is taken out of the one around it.
    const mostVisible = (headerBottom) => {
      const lo = headerBottom, hi = window.innerHeight
      const range = {}   // visible part of each section: [from, to] in window pixels
      const visible = {}
      for (const [id, nav] of SECTIONS) {
        const el = document.getElementById(id)
        if (!el) continue
        const r = el.getBoundingClientRect()
        range[id] = [Math.max(r.top, lo), Math.min(r.bottom, hi)]
        visible[nav] = (visible[nav] ?? 0) + Math.max(0, range[id][1] - range[id][0])
      }
      for (const [inner, outer] of Object.entries(NESTED)) {
        if (!range[inner] || !range[outer]) continue
        const overlap = Math.min(range[inner][1], range[outer][1]) - Math.max(range[inner][0], range[outer][0])
        if (overlap > 0) visible[SECTIONS.find(([id]) => id === outer)[1]] -= overlap
      }
      let best = null
      for (const [, nav] of SECTIONS) if (visible[nav] > (visible[best] ?? 0)) best = nav
      return best
    }

    const update = () => {
      raf.id = 0
      const headerBottom = navRef.current?.closest('.nav')?.getBoundingClientRect().bottom ?? 0
      const underPointer = pointer.active && pointer.y > headerBottom
      if (underPointer) {
        // The last section whose top is above the pointer
        let found = SECTIONS[0][1]
        for (const [id, nav] of SECTIONS) {
          const el = document.getElementById(id)
          if (el && el.getBoundingClientRect().top <= pointer.y) found = nav
        }
        return setActive(found)
      }
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      if (atBottom) return setActive('contact')
      setActive(mostVisible(headerBottom) ?? SECTIONS[0][1])
    }
    const schedule = () => { if (!raf.id) raf.id = requestAnimationFrame(update) }
    const onScroll = () => { pointer.active = false; schedule() }
    const onPointerMove = (e) => {
      if (e.pointerType !== 'mouse') return
      // Browsers repeat the last mouse position after a scroll: only a real move counts
      if (e.clientX === pointer.x && e.clientY === pointer.y) return
      pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true
      schedule()
    }
    const onLeave = () => { pointer.active = false; schedule() }
    // The page can also change height without scrolling (images load, a job opens): look again then too.
    const resizer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule)
    resizer?.observe(document.body)

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('scrollend', onScroll)
    window.addEventListener('resize', schedule)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.documentElement.addEventListener('mouseleave', onLeave)
    return () => {
      cancelAnimationFrame(raf.id)
      resizer?.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('scrollend', onScroll)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('pointermove', onPointerMove)
      document.documentElement.removeEventListener('mouseleave', onLeave)
    }
  }, [page])

  // When the menu is wider than the screen (phones), scroll it sideways to keep the highlighted link visible.
  const current = page === 'docs' ? 'docs' : active
  useEffect(() => { onActiveChange?.(current) }, [current, onActiveChange])   // tell the page which section is shown
  useEffect(() => {
    const nav = navRef.current
    const link = nav?.querySelector('.active')
    if (!link || nav.scrollWidth <= nav.clientWidth) return
    const left = link.offsetLeft - nav.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2
    nav.scrollTo({ left, behavior: 'smooth' })
  }, [current])

  const initials = name.split(' ').map((w) => w[0]).join('')

  return (
    <header className="nav">
      <div className="nav-inner">
        <a href="#home" className="brand" aria-label={`${name} – back to top`}>{initials}</a>
        <nav ref={navRef} aria-label="Sections">
          {LINKS.filter(([id]) => !hide.includes(id)).map(([id, label]) => (
            <a key={id} href={`#${id}`} className={current === id ? 'active' : undefined}>{label}</a>
          ))}
          <a href={docsHref} className={current === 'docs' ? 'active' : undefined} aria-current={current === 'docs' ? 'page' : undefined}>Docs</a>
        </nav>
        <button type="button" className="theme-toggle" onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
        </button>
        <a href={RESUME_HREF} className="btn primary small resume" download="Sarah-Meh-Osay-Resume.pdf"><Icon name="download" size={16} /> Download Resume</a>
        <a href="#contact" className={`btn small talk${current === 'contact' ? ' active' : ''}`}>Let&apos;s talk</a>
      </div>
    </header>
  )
}
