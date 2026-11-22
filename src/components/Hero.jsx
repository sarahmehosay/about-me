import { useState } from 'react'
import Icon from './Icons'
import { HeroAvatar } from './Illustrations'
import BugCatcher from './BugCatcher'
import PublicationsDialog from './PublicationsDialog'

export default function Hero({ profile, highlights, publications, best = 0, onGameEnd, dashboard, traits }) {
  const [pubsOpen, setPubsOpen] = useState(false)
  const [gameOpen, setGameOpen] = useState(false)
  const [first, ...rest] = profile.name.split(' ')
  return (
    <section id="home" className="hero" aria-labelledby="home-title">
      <div className="hero-text">
        <p className="hello">Hi, I&apos;m</p>
        <h1 id="home-title">
          {first} <span className="grad-text">{rest.join(' ')}</span>
        </h1>
        <p className="role">{profile.title}</p>
        <p className="about-text">{profile.summary}</p>
        {traits?.length > 0 && (
          <ul className="traits" aria-label="About me">
            {traits.map((t) => (
              <li key={t.label}>
                <span className="icon-badge"><Icon name={t.icon} size={18} /></span>
                {t.label}
              </li>
            ))}
          </ul>
        )}
        <div className="cta">
          <a className="btn" href="#experience">
            <span><span className="x">See my</span> <span className="tail">experience</span></span> <Icon name="arrowRight" size={18} />
          </a>
          <a className="btn" href="#contact">Get in touch</a>
          <button type="button" className="btn game-btn" onClick={() => setGameOpen(true)} aria-haspopup="dialog">
            <Icon name="bug" size={18} /> <span>Play <span className="x">Bug Catcher</span></span>
          </button>
        </div>
      </div>
      <div className="hero-art">
        <HeroAvatar />
      </div>
      <dl className="stats">
        {highlights.map((h) => (
          <div key={h.label}>
            <dt>
              {h.label}
              {h.publications && publications && (
                <button type="button" className="stat-link" onClick={() => setPubsOpen(true)} aria-haspopup="dialog">
                  View publications <Icon name="arrowRight" size={14} />
                </button>
              )}
            </dt>
            <dd>{h.value}</dd>
          </div>
        ))}
      </dl>
      {gameOpen && <BugCatcher open onClose={() => setGameOpen(false)} best={best} onFinish={onGameEnd} />}
      {publications && <PublicationsDialog publications={publications} open={pubsOpen} onClose={() => setPubsOpen(false)} />}
      {dashboard}
    </section>
  )
}
