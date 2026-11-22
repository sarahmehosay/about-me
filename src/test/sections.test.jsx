import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Contact from '../components/Contact'
import Education from '../components/Education'
import Experience from '../components/Experience'
import Process from '../components/Process'
import Rich from '../components/Rich'
import Section from '../components/Section'
import Skills from '../components/Skills'
import Tools from '../components/Tools'

describe('Rich (bold text)', () => {
  it('turns **text** into bold and leaves the rest as plain text', () => {
    const { container } = render(<p><Rich text="Built **100+ features** for **two** teams." /></p>)
    const bold = container.querySelectorAll('strong')
    expect([...bold].map((b) => b.textContent)).toEqual(['100+ features', 'two'])
    expect(container.textContent).toBe('Built 100+ features for two teams.')
  })

  it('leaves text without markers untouched', () => {
    const { container } = render(<p><Rich text="Nothing special here." /></p>)
    expect(container.querySelector('strong')).toBeNull()
    expect(container).toHaveTextContent('Nothing special here.')
  })
})

describe('Section', () => {
  it('is a labelled region with an eyebrow, a heading and its content', () => {
    render(<Section id="demo" eyebrow="Small label" title="Big title"><p>Content</p></Section>)
    const region = screen.getByRole('region', { name: 'Big title' })
    expect(region).toHaveAttribute('id', 'demo')
    expect(within(region).getByText('Small label')).toBeInTheDocument()
    expect(within(region).getByRole('heading', { level: 2, name: 'Big title' })).toBeInTheDocument()
    expect(within(region).getByText('Content')).toBeInTheDocument()
  })
})

describe('Skills board', () => {
  const featured = [['Vue', 'Vue.js'], ['Py', 'Python']]
  const skills = [
    { group: 'Frontend', items: ['Vue.js', 'CSS'] },
    { group: 'Backend', items: ['Python', 'Object-Oriented Programming (OOP)'] },
  ]
  const tile = (name) => screen.getByRole('button', { name: new RegExp(name) })
  // jsdom has no layout: give the board and the tile a size, so there is room to move.
  const room = (container, el, { left = 100, top = 100 } = {}) => {
    container.querySelector('.board').getBoundingClientRect = () => ({ left: 0, top: 0, right: 1000, bottom: 600, width: 1000, height: 600 })
    el.getBoundingClientRect = () => {
      const m = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(el.parentElement.style.transform)
      const dx = m ? Number(m[1]) : 0, dy = m ? Number(m[2]) : 0
      return { left: left + dx, top: top + dy, right: left + 100 + dx, bottom: top + 40 + dy, width: 100, height: 40 }
    }
  }
  const pointer = (type, el, x, y) => {
    const e = new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true })
    Object.defineProperty(e, 'pointerId', { value: 1 })
    fireEvent(el, e)
  }

  it('shows every group and every skill as a tile on one board, with marks', () => {
    const { container } = render(<Skills featured={featured} skills={skills} />)
    const board = within(container.querySelector('.board'))
    expect(board.getByRole('heading', { name: 'Frontend' })).toBeInTheDocument()
    expect(board.getByRole('heading', { name: 'Backend' })).toBeInTheDocument()
    expect(board.getAllByRole('button')).toHaveLength(4)
    expect(tile('Vue.js')).toHaveTextContent('Vue')           // featured: its own mark
    expect(tile('CSS')).toHaveTextContent('CS')               // otherwise the first letters
    expect(tile('Object-Oriented')).toHaveTextContent('OO')   // or the initials of two words
  })

  it('drags a tile with the pointer and keeps it inside the board', () => {
    const { container } = render(<Skills featured={featured} skills={skills} />)
    const t = tile('Python')
    room(container, t)
    pointer('pointerdown', t, 150, 120)
    pointer('pointermove', t, 250, 220)
    expect(t.parentElement.style.transform).toBe('translate(100px, 100px)')
    pointer('pointermove', t, 5000, 5000)   // far outside: stops at the board edge (1000 - 200 = 800, 600 - 140 = 460)
    expect(t.parentElement.style.transform).toBe('translate(800px, 460px)')
    pointer('pointerup', t, 5000, 5000)
    pointer('pointermove', t, 0, 0)         // no longer dragging
    expect(t.parentElement.style.transform).toBe('translate(800px, 460px)')
  })

  it('moves a focused tile with the arrow keys', () => {
    const { container } = render(<Skills featured={featured} skills={skills} />)
    const t = tile('CSS')
    room(container, t)
    fireEvent.keyDown(t, { key: 'ArrowRight' })
    fireEvent.keyDown(t, { key: 'ArrowDown', shiftKey: true })
    expect(t.parentElement.style.transform).toBe('translate(12px, 48px)')
  })

  it('puts the tile you moved last on top', () => {
    const { container } = render(<Skills featured={featured} skills={skills} />)
    const a = tile('Python'), b = tile('CSS')
    room(container, a); room(container, b)
    fireEvent.keyDown(a, { key: 'ArrowRight' })
    fireEvent.keyDown(b, { key: 'ArrowRight' })
    expect(Number(b.parentElement.style.zIndex)).toBeGreaterThan(Number(a.parentElement.style.zIndex))
  })

  it('resets every tile to its first place', () => {
    const { container } = render(<Skills featured={featured} skills={skills} />)
    const reset = screen.getByRole('button', { name: 'Reset positions' })
    expect(reset).toBeDisabled()
    const t = tile('CSS')
    room(container, t)
    fireEvent.keyDown(t, { key: 'ArrowRight' })
    expect(reset).toBeEnabled()
    fireEvent.click(reset)
    expect(t.parentElement.style.transform).toBe('')
    expect(reset).toBeDisabled()
  })
})

describe('Tools', () => {
  it('lists each group with every tool and what it is used for', () => {
    const tools = [
      { group: 'Planning', items: [['ClickUp', 'Sprint tickets'], ['Figma', 'Design review']] },
      { group: 'Code', items: [['VS Code', 'Editing']] },
    ]
    render(<Tools tools={tools} />)
    expect(screen.getByRole('heading', { name: 'Tools I use' })).toBeInTheDocument()
    const planning = screen.getByRole('heading', { name: 'Planning' }).closest('.card')
    expect(within(planning).getByText('ClickUp')).toBeInTheDocument()
    expect(within(planning).getByText('Sprint tickets')).toBeInTheDocument()
    expect(within(planning).queryByText('VS Code')).not.toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })
})

describe('Process ("How I work")', () => {
  it('numbers the steps 01, 02, ... in order', () => {
    const steps = [
      { icon: 'search', title: 'Understand', text: 'Ask questions.' },
      { icon: 'pen', title: 'Design', text: 'Sketch it.' },
      { icon: 'code', title: 'Build', text: 'Write it.' },
    ]
    render(<Process steps={steps} />)
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(items[0]).toHaveTextContent(/01\s*Understand\s*Ask questions\./)
    expect(items[1]).toHaveTextContent(/02\s*Design/)
    expect(items[2]).toHaveTextContent(/03\s*Build/)
  })
})

describe('Education', () => {
  const education = [{ school: 'Some University', degree: 'BSc Computer Science', date: 'Jun 2015' }]
  const training = [
    { course: 'With certificate', provider: 'Coursera', date: 'Oct 2026', url: 'https://example.test/cert' },
    { course: 'Without certificate', provider: 'IBM', date: 'Aug 2026' },
  ]

  it('shows the degree, school and date', () => {
    render(<Education education={education} training={training} />)
    expect(screen.getByRole('heading', { name: 'BSc Computer Science' })).toBeInTheDocument()
    expect(screen.getByText('Some University')).toBeInTheDocument()
    expect(screen.getByText('Jun 2015')).toBeInTheDocument()
  })

  it('links a course to its certificate only when it has one', () => {
    render(<Education education={education} training={training} />)
    const link = screen.getByRole('link', { name: 'With certificate' })
    expect(link).toHaveAttribute('href', 'https://example.test/cert')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', expect.stringContaining('noreferrer'))
    expect(screen.getByText('Without certificate')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Without certificate' })).not.toBeInTheDocument()
  })
})

describe('Experience', () => {
  const jobs = [
    { role: 'GIS Engineer', company: 'Locus Blue', period: 'Nov 2022 – Present', location: 'Tokyo', icon: 'briefcase', summary: 'Builds viewers.',
      publication: 'Paper One', points: ['Shipped **100+ features**.', 'Fixed bugs.'], tags: ['Vue 3', 'CesiumJS'] },
    { role: 'Developer', company: 'Apollo', period: '2017 – 2022', location: 'Davao', icon: 'laptop', summary: 'Built ERP.',
      points: ['Made modules.'], tags: ['Python'] },
    { role: 'Assistant', company: 'Phil-LiDAR', period: '2016', location: 'Davao', icon: 'map', summary: 'Surveys.',
      publication: 'A paper that is not in the list', points: ['Surveyed.'], tags: ['ArcGIS'] },
  ]
  const publications = [{ title: 'Paper One', year: 2025, authors: ['Yaginuma, H.', 'Osay, S. M.'], venue: 'Journal of Things', detail: '6(3), 559–572' }]

  it('shows every job with role, company, dates, place and summary', () => {
    render(<Experience experience={jobs} publications={publications} />)
    const items = screen.getAllByRole('listitem').filter((li) => li.querySelector('h3'))
    expect(items).toHaveLength(3)
    expect(within(items[0]).getByRole('heading', { name: 'GIS Engineer' })).toBeInTheDocument()
    expect(items[0]).toHaveTextContent('Locus Blue')
    expect(items[0]).toHaveTextContent('Nov 2022 – Present')
    expect(items[0]).toHaveTextContent('Tokyo')
    expect(items[0]).toHaveTextContent('Builds viewers.')
  })

  const open = (index = 0) => fireEvent.click(screen.getAllByRole('button', { name: /View highlights/ })[index])

  it('keeps the bullet points out of the page until "View highlights" is clicked', () => {
    const { container } = render(<Experience experience={jobs} publications={publications} />)
    expect(container.querySelector('dialog')).toBeNull()
    expect(screen.queryByText('CesiumJS')).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /View highlights/ })).toHaveLength(3)
  })

  it('opens a pop-up with the job, its bullet points (with bold text) and tags', () => {
    const { container } = render(<Experience experience={jobs} publications={publications} />)
    open(0)
    const dialog = container.querySelector('dialog')
    expect(dialog).toBeInTheDocument()
    expect(within(dialog).getByRole('heading', { name: 'GIS Engineer' })).toBeInTheDocument()
    expect(dialog).toHaveTextContent('Locus Blue · Nov 2022 – Present')
    expect(within(dialog).getByText('100+ features').tagName).toBe('STRONG')
    expect(within(dialog).getByText('CesiumJS')).toBeInTheDocument()
  })

  it('closes with the Close button, and can open another job afterwards', () => {
    const { container } = render(<Experience experience={jobs} publications={publications} />)
    open(0)
    fireEvent.click(within(container.querySelector('dialog')).getByRole('button', { name: 'Close' }))
    expect(container.querySelector('dialog')).toBeNull()
    open(1)
    expect(within(container.querySelector('dialog')).getByRole('heading', { level: 2 })).toHaveTextContent(jobs[1].role)
  })

  it('shows the publication box in the pop-up for a job that names a known paper', () => {
    const { container } = render(<Experience experience={jobs} publications={publications} />)
    open(0)
    const box = container.querySelector('dialog .xp-pub')
    expect(box).toBeInTheDocument()
    expect(box).toHaveTextContent('Publication · 2025')
    expect(box).toHaveTextContent('Paper One')
    expect(box).toHaveTextContent('Yaginuma, H. et al.')
    expect(box).toHaveTextContent('Journal of Things, 6(3), 559–572')
  })

  it('shows no publication box for jobs without a paper, or whose paper cannot be found', () => {
    const { container } = render(<Experience experience={jobs} publications={publications} />)
    expect(container.querySelector('.xp-pub')).toBeNull()   // nothing on the page until a pop-up is open
    open(1)
    expect(container.querySelector('.xp-pub')).toBeNull()
  })

  it('works when no publications list is given at all', () => {
    const { container } = render(<Experience experience={jobs} />)
    expect(container.querySelector('.xp-pub')).toBeNull()
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(3)
  })
})

describe('Contact', () => {
  const contact = { email: 'me@example.test', phone: null, github: 'https://github.com/someone', linkedin: 'https://www.linkedin.com/in/someone-123/' }
  const renderContact = (c = contact) => render(<Contact contact={c} name="Sarah Meh Osay" docsHref="#/docs" />)

  it('links the email, LinkedIn and GitHub, showing tidy addresses', () => {
    renderContact()
    expect(screen.getByRole('link', { name: /me@example\.test/ })).toHaveAttribute('href', 'mailto:me@example.test')
    expect(screen.getByRole('link', { name: /linkedin\.com\/in\/someone-123$/ })).toHaveAttribute('href', 'https://www.linkedin.com/in/someone-123/')
    expect(screen.getByRole('link', { name: /github\.com\/someone/ })).toHaveAttribute('href', 'https://github.com/someone')
  })

  it('opens websites in a new tab safely, but not the email link', () => {
    renderContact()
    const github = screen.getByRole('link', { name: /github\.com/ })
    expect(github).toHaveAttribute('target', '_blank')
    expect(github).toHaveAttribute('rel', expect.stringContaining('noreferrer'))
    expect(screen.getByRole('link', { name: /me@example\.test/ })).not.toHaveAttribute('target')
  })

  it('leaves out anything that is not set (a null value hides it)', () => {
    renderContact({ ...contact, linkedin: null })
    expect(screen.queryByText(/linkedin/i)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /github\.com/ })).toBeInTheDocument()
  })

  it('never shows a phone number when it is null', () => {
    renderContact()
    expect(screen.queryByText(/phone/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /tel:/ })).not.toBeInTheDocument()
  })

  it('has a footer with the year and name, and a link to the Docs page', () => {
    const { container } = renderContact()
    expect(container.querySelector('footer')).toHaveTextContent(`© ${new Date().getFullYear()} Sarah Meh Osay`)
    expect(screen.getByRole('link', { name: /How this page is built/ })).toHaveAttribute('href', '#/docs')
  })

  it('lists the technologies the site is built with, with versions', () => {
    const { container } = renderContact()
    const built = container.querySelector('#built-with')
    expect(built).toHaveTextContent('This site is built with')
    expect(built).toHaveTextContent('JavaScript')
    expect(built).toHaveTextContent(/React \d+\.\d+/)
    expect(built).toHaveTextContent(/Vite \d+\.\d+/)
  })
})
