import { useEffect, useRef, useState } from 'react'
import Icon from './Icons'
import ProgressReport from './ProgressReport'
import Section from './Section'

const MONTHS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 }

// "Nov 2022 – Present" -> [2022.83, 2026.9]: years as decimals, or null when the text cannot be read.
export function parsePeriod(text, now = new Date()) {
  // The last month counts in full: "Jan 2016 – Dec 2016" is 12 months, so 1 year (not 11 months).
  const toYear = (s, isEnd) => {
    if (/present/i.test(s)) return now.getFullYear() + now.getMonth() / 12
    const m = s.match(/([A-Za-z]{3})\w*\s+(\d{4})/)
    return m && m[1] in MONTHS ? Number(m[2]) + (MONTHS[m[1]] + (isEnd ? 1 : 0)) / 12 : null
  }
  const [a, b] = text.split(/\s*[–-]\s*/)
  const from = toYear(a ?? '', false), to = toYear(b ?? '', true)
  return from === null || to === null ? null : [from, to]
}

// Career numbers drawn from the same data as the rest of the page (no chart library: plain bars).
export default function Dashboard({ skills, experience, progress, total, onReset }) {
  const [reportOpen, setReportOpen] = useState(false)

  // Charts fill in the first time they scroll into view (straight away if the browser cannot tell).
  const gridRef = useRef(null)
  const [shown, setShown] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const el = gridRef.current
    if (shown || !el) return undefined
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect() } }, { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [shown])

  // Clicking a "#dashboard" link (the menu) plays the fill-in again: reset, and the observer above re-arms.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined
    const onClick = (e) => { if (e.target.closest?.('a[href="#dashboard"]')) setShown(false) }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])

  const groups = skills.filter((g) => g.years > 0).map((g) => [g.group, g.years])
  const maxGroup = Math.max(1, ...groups.map(([, n]) => n))

  const roles = experience
    .map((j) => ({ role: j.role, company: j.company, period: j.period, span: parsePeriod(j.period) }))
    .filter((r) => r.span)
  const years = ([from, to]) => Math.round((to - from) * 10) / 10
  const yearsText = (y) => `${y} ${y === 1 ? 'yr' : 'yrs'}`
  // Donut: each role's share of the whole career (one full circle = 100, so a share is its length in units)
  const careerYears = roles.reduce((sum, r) => sum + (r.span[1] - r.span[0]), 0) || 1
  let used = 0
  const slices = roles.map((r) => {
    const share = ((r.span[1] - r.span[0]) / careerYears) * 100
    const slice = { ...r, share, start: used }
    used += share
    return slice
  })

  return (
    <Section id="dashboard" eyebrow="By the numbers" title="Career dashboard">
      <div className="dash-head">
        <p>A quick look at how my years of experience break down, by skill area and by role</p>
        <button type="button" className="btn small" onClick={() => setReportOpen(true)} aria-haspopup="dialog">
          <Icon name="trophy" size={16} /> My report
        </button>
      </div>

      <div className={`dash-grid${shown ? ' shown' : ''}`} ref={gridRef}>
        <figure className="dash-card">
          <figcaption>Years of experience by area</figcaption>
          <ul className="columns">
            {groups.map(([name, n], i) => (
              <li key={name} style={{ '--i': i }}>
                <span className="col-value">{n} {n === 1 ? 'yr' : 'yrs'}</span>
                <span className="col-track"><span className="col-fill" style={{ height: shown ? `${(n / maxGroup) * 100}%` : '0%' }} /></span>
                <span className="col-label">{name}</span>
              </li>
            ))}
          </ul>
        </figure>

        <figure className="dash-card">
          <figcaption>Where my years went</figcaption>
          <div className="donut-wrap">
            <svg className="donut" viewBox="0 0 42 42" role="img" aria-label={`Share of my career by role: ${slices.map((x) => `${x.role} ${Math.round(x.share)}%`).join(', ')}`}>
              <circle className="donut-track" cx="21" cy="21" r="15.915" />
              {slices.map((x, i) => (
                <circle
                  key={x.role + x.company}
                  className={`donut-slice s${i % 3}`}
                  cx="21" cy="21" r="15.915"
                  style={{
                    strokeDasharray: shown ? `${Math.max(x.share - 1, 0.5)} ${100 - Math.max(x.share - 1, 0.5)}` : '0 100',
                    strokeDashoffset: -x.start,
                    '--i': i,
                  }}
                />
              ))}
              <text x="21" y="20.5" className="donut-total">{yearsText(Math.round(careerYears * 10) / 10)}</text>
              <text x="21" y="26" className="donut-sub">in total</text>
            </svg>
            <ul className="donut-legend">
              {slices.map((x, i) => (
                <li key={x.role + x.company}>
                  <span className={`swatch s${i % 3}`} aria-hidden="true" />
                  <span><strong>{x.role}</strong><small>{x.company}</small></span>
                  <span className="legend-value">{yearsText(years(x.span))} · {Math.round(x.share)}%</span>
                </li>
              ))}
            </ul>
          </div>
        </figure>
      </div>

      <details className="dash-table">
        <summary>View the same numbers as a table</summary>
        <table>
          <thead><tr><th>Skill area</th><th>Years of experience</th></tr></thead>
          <tbody>{groups.map(([name, n]) => <tr key={name}><td>{name}</td><td>{n}</td></tr>)}</tbody>
        </table>
        <table>
          <thead><tr><th>Role</th><th>Company</th><th>Period</th></tr></thead>
          <tbody>{experience.map((j) => <tr key={j.role + j.company}><td>{j.role}</td><td>{j.company}</td><td>{j.period}</td></tr>)}</tbody>
        </table>
      </details>

      <ProgressReport open={reportOpen} onClose={() => setReportOpen(false)} progress={progress} total={total} onReset={onReset} />
    </Section>
  )
}
