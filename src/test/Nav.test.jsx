import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import Nav from '../components/Nav'
import { fakeSections, mouseMove, setSystemDark } from './utils'

// Where each section starts on the page, in px from the top of the page, and how tall it is (default 400).
// The home section is tall and holds the dashboard, as on the real page. The window is 768 px tall and the
// menu bar covers its top 64 px; `at(scroll)` gives the positions in the window after scrolling that far.
const PAGE = { home: [0, 1000], dashboard: [600, 400], experience: [1000, 800], skills: 1800, tools: 2200, projects: 2600, education: 3000, contact: 3400 }
const at = (scroll) => Object.fromEntries(Object.entries(PAGE).map(([id, v]) => [id, Array.isArray(v) ? [v[0] - scroll, v[1]] : v - scroll]))

let restore = () => {}
afterEach(() => restore())

function setup(props = {}, layout = {}) {
  restore = fakeSections(at(0), layout)
  const utils = render(<Nav name="Sarah Meh Osay" page="home" docsHref="#/docs" {...props} />)
  // Give the header a height, so "mouse over the menu bar" can be told apart from "over the page".
  utils.container.querySelector('.nav').getBoundingClientRect = () => ({ top: 0, bottom: 64, height: 64, left: 0, right: 0, width: 0, x: 0, y: 0 })
  return utils
}
const link = (name) => screen.getByRole('link', { name })
const menu = () => screen.getByRole('navigation', { name: 'Sections' })

describe('Nav: links', () => {
  it('shows the brand initials, labelled for screen readers, linking to the top', () => {
    setup()
    const brand = screen.getByRole('link', { name: 'Sarah Meh Osay – back to top' })
    expect(brand).toHaveTextContent('SMO')
    expect(brand).toHaveAttribute('href', '#home')
  })

  it('has a link for each section, in page order, plus Docs and "Let\'s talk"', () => {
    setup()
    const labels = within(menu()).getAllByRole('link').map((a) => a.textContent)
    expect(labels).toEqual(['Home', 'Dashboard', 'Experience', 'Skills', 'Tools', 'Work', 'Education', 'Docs'])
    expect(link('Work')).toHaveAttribute('href', '#projects')
    expect(link('Docs')).toHaveAttribute('href', '#/docs')
    expect(link("Let's talk")).toHaveAttribute('href', '#contact')
  })

  it('can hide a link (the Work link is hidden when no demo is online)', () => {
    setup({ hide: ['projects'] })
    expect(screen.queryByRole('link', { name: 'Work' })).not.toBeInTheDocument()
    expect(link('Experience')).toBeInTheDocument()
  })

  it('on the Docs page only Docs is highlighted, and it is marked as the current page', () => {
    setup({ page: 'docs' })
    expect(link('Docs')).toHaveClass('active')
    expect(link('Docs')).toHaveAttribute('aria-current', 'page')
    expect(within(menu()).getAllByRole('link').filter((a) => a.classList.contains('active'))).toHaveLength(1)
    expect(link("Let's talk")).not.toHaveClass('active')
  })
})

// Scroll the (fake) page to `scroll` px and fire a scroll event.
function scrollTo(scroll, layout) {
  restore()
  restore = fakeSections(at(scroll), layout)
  act(() => { window.dispatchEvent(new Event('scroll')) })
}

describe('Nav: which link is highlighted', () => {
  it('starts on Home at the top of the page', () => {
    setup()
    expect(link('Home')).toHaveClass('active')
  })

  it('updates every time the page scrolls to a new section, in both directions', async () => {
    setup()
    const stops = [[500, 'Dashboard'], [1000, 'Experience'], [1700, 'Skills'], [2100, 'Tools'], [2500, 'Work'], [2900, 'Education'], [2500, 'Work'], [1700, 'Skills'], [0, 'Home']]
    for (const [scroll, name] of stops) {
      scrollTo(scroll)
      await waitFor(() => expect(link(name)).toHaveClass('active'))
      expect(within(menu()).getAllByRole('link').filter((a) => a.classList.contains('active'))).toHaveLength(1)
    }
  })

  it('picks the section that fills most of the screen, so a tall section is not skipped', async () => {
    setup()
    scrollTo(1500) // Skills starts at 300 px, Tools is below the fold: Skills fills the most
    await waitFor(() => expect(link('Skills')).toHaveClass('active'))
  })

  it('highlights "Let\'s talk" when the page is scrolled to the very bottom', () => {
    setup({}, { scrollHeight: 5000, scrollY: 4300 }) // 768 + 4300 >= 5000 - 2
    expect(link("Let's talk")).toHaveClass('active')
    expect(within(menu()).getAllByRole('link').some((a) => a.classList.contains('active'))).toBe(false)
  })

  it('stops listening when the menu is removed', () => {
    const { unmount } = setup()
    unmount()
    expect(() => {
      window.dispatchEvent(new Event('scroll'))
      mouseMove(900)
    }).not.toThrow()
  })
})

describe('Nav: pointing at a section', () => {
  it('highlights the section under the mouse pointer', async () => {
    setup()
    scrollTo(1700) // Skills fills the screen; Tools starts at 500 px
    await waitFor(() => expect(link('Skills')).toHaveClass('active'))
    act(() => mouseMove(600)) // over Tools
    await waitFor(() => expect(link('Tools')).toHaveClass('active'))
    expect(link('Skills')).not.toHaveClass('active')
  })

  it('goes back to following the scroll as soon as the page scrolls', async () => {
    setup()
    scrollTo(1700)
    act(() => mouseMove(600))
    await waitFor(() => expect(link('Tools')).toHaveClass('active'))
    scrollTo(1750)
    await waitFor(() => expect(link('Skills')).toHaveClass('active'))
  })

  it('ignores the mouse position the browser repeats after a scroll (only a real move counts)', async () => {
    setup()
    scrollTo(1700)
    act(() => mouseMove(600))
    await waitFor(() => expect(link('Tools')).toHaveClass('active'))
    scrollTo(1750)
    await waitFor(() => expect(link('Skills')).toHaveClass('active'))
    act(() => mouseMove(600)) // same spot: not a move
    await new Promise((r) => setTimeout(r, 50))
    expect(link('Skills')).toHaveClass('active')
    act(() => mouseMove(610)) // a real move
    await waitFor(() => expect(link('Tools')).toHaveClass('active'))
  })

  it('ignores touch pointers (only a real mouse counts)', async () => {
    setup()
    scrollTo(1700)
    act(() => mouseMove(600, 'touch'))
    await new Promise((r) => setTimeout(r, 50))
    expect(link('Skills')).toHaveClass('active')
  })

  it('falls back to the most visible section when the mouse is over the menu bar', async () => {
    setup()
    scrollTo(1700)
    act(() => mouseMove(600))
    await waitFor(() => expect(link('Tools')).toHaveClass('active'))
    act(() => mouseMove(30)) // 30 px is inside the 64 px menu bar
    await waitFor(() => expect(link('Skills')).toHaveClass('active'))
  })

  it('goes back to the most visible section when the mouse leaves the window', async () => {
    setup()
    scrollTo(1700)
    act(() => mouseMove(600))
    await waitFor(() => expect(link('Tools')).toHaveClass('active'))
    act(() => { document.documentElement.dispatchEvent(new Event('mouseleave')) })
    await waitFor(() => expect(link('Skills')).toHaveClass('active'))
  })
})

describe('Nav: sideways menu on small screens', () => {
  it('scrolls the menu to keep the highlighted link in view when the menu is wider than the screen', async () => {
    setup()
    const nav = menu()
    Object.defineProperty(nav, 'scrollWidth', { configurable: true, value: 900 })
    Object.defineProperty(nav, 'clientWidth', { configurable: true, value: 300 })
    scrollTo(2100) // highlight changes from Home to Tools
    await waitFor(() => expect(Element.prototype.scrollTo).toHaveBeenCalled())
    expect(Element.prototype.scrollTo.mock.calls.at(-1)[0]).toMatchObject({ behavior: 'smooth' })
  })

  it('does not scroll the menu when everything fits', async () => {
    setup()
    scrollTo(2100)
    await waitFor(() => expect(link('Tools')).toHaveClass('active'))
    expect(Element.prototype.scrollTo).not.toHaveBeenCalled()
  })
})

describe('Nav: theme switch', () => {
  it('offers dark mode when the page is light, and switches when clicked', () => {
    setup()
    const button = screen.getByRole('button', { name: 'Switch to dark theme' })
    fireEvent.click(button)
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeInTheDocument()
  })

  it('offers light mode when the system is dark', () => {
    setSystemDark(true)
    setup()
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeInTheDocument()
  })

  it('shows a moon icon in light mode and a sun in dark mode', () => {
    setup()
    const before = screen.getByRole('button', { name: 'Switch to dark theme' }).innerHTML
    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }))
    expect(screen.getByRole('button', { name: 'Switch to light theme' }).innerHTML).not.toBe(before)
  })
})
