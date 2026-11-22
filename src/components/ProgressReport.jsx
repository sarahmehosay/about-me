import { useEffect, useRef } from 'react'
import Icon from './Icons'

// Pop-up with the visitor's own numbers. They live only in this browser.
export default function ProgressReport({ open, onClose, progress, total, onReset }) {
  const dialog = useRef(null)
  useEffect(() => {
    const d = dialog.current
    if (open && d && !d.open) d.showModal()
  }, [open])

  const seen = Math.min(progress.seen.length, total)
  const rows = [
    ['Best score', progress.best],
    ['Games played', progress.plays],
    ['Bugs squashed in total', progress.bugs],
    ['Sections explored', `${seen} of ${total}`],
  ]
  return (
    <dialog ref={dialog} className="paper-dialog report-dialog" aria-labelledby="report-title" onClose={onClose}
      onClick={(e) => { if (e.target === dialog.current) dialog.current.close() }}>
      <div className="paper-head">
        <div>
          <p className="eyebrow">Your visit</p>
          <h2 id="report-title">My report</h2>
        </div>
        <button type="button" className="icon-btn" onClick={() => dialog.current.close()} aria-label="Close"><Icon name="close" /></button>
      </div>
      <div className="paper-body">
        <dl className="report-list">
          {rows.map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
        <p className="pub-note">Saved only in this browser. Nothing is sent anywhere.</p>
        <button type="button" className="btn small" onClick={onReset}>Reset my report</button>
      </div>
    </dialog>
  )
}
