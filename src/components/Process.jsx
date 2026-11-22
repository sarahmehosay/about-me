import Icon from './Icons'

export default function Process({ steps }) {
  return (
    <div className="process-block" aria-labelledby="process-title">
      <h3 id="process-title">How I work</h3>
      <ol className="process">
        {steps.map((s, i) => (
          <li key={s.title}>
            <span className="step-icon"><Icon name={s.icon} size={22} /></span>
            <span className="step-no">{String(i + 1).padStart(2, '0')}</span>
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}
