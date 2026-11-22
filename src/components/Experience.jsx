import { useEffect, useRef, useState } from 'react'
import Icon from './Icons'
import Process from './Process'
import Rich from './Rich'
import Section from './Section'

// Pop-up with the detailed highlights of one job (rendered only while it is open).
function HighlightsDialog({ job, pub, onClose }) {
  const dialog = useRef(null)
  useEffect(() => {
    const d = dialog.current
    if (d && !d.open) d.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="paper-dialog"
      aria-labelledby="xp-dialog-title"
      onClose={onClose}
      onClick={(e) => { if (e.target === dialog.current) dialog.current.close() }}
    >
      <div className="paper-head">
        <div>
          <p className="eyebrow">{job.company} · {job.period}</p>
          <h2 id="xp-dialog-title">{job.role}</h2>
        </div>
        <button type="button" className="icon-btn" onClick={() => dialog.current.close()} aria-label="Close"><Icon name="close" /></button>
      </div>
      <div className="paper-body">
        <ul className="points">
          {job.points.map((pt) => <li key={pt}><Rich text={pt} /></li>)}
        </ul>
        {pub && (
          <p className="xp-pub">
            <span>Publication · {pub.year}</span>
            <strong>{pub.title}</strong>
            {pub.authors[0]} et al. · {pub.venue}, {pub.detail}
          </p>
        )}
        <ul className="chips small">
          {job.tags.map((t) => <li key={t}>{t}</li>)}
        </ul>
      </div>
    </dialog>
  )
}

// Career history, followed by "How I work" (steps) as part of the same section.
export default function Experience({ experience, publications = [], steps }) {
  const [openJob, setOpenJob] = useState(null)
  return (
    <Section id="experience" eyebrow="Career" title="Experience">
      <ol className="xp">
        {experience.map((job) => (
          <li key={job.company}>
            <span className="xp-icon"><Icon name={job.icon} size={22} /></span>
            <p className="xp-period">{job.period}</p>
            <h3>{job.role}</h3>
            <p className="xp-company">{job.company}</p>
            <p className="xp-location">{job.location}</p>
            <p className="xp-summary">{job.summary}</p>
            <button type="button" className="xp-more" onClick={() => setOpenJob(job)} aria-haspopup="dialog">
              View highlights <Icon name="arrowRight" size={16} />
            </button>
          </li>
        ))}
      </ol>
      {steps?.length > 0 && <Process steps={steps} />}
      {openJob && (
        <HighlightsDialog
          job={openJob}
          pub={publications.find((p) => p.title === openJob.publication)}
          onClose={() => setOpenJob(null)}
        />
      )}
    </Section>
  )
}
