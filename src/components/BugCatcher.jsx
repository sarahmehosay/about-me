import { useCallback, useEffect, useRef, useState } from 'react'
import { LANDSCAPE, LIVES, MARK_SECONDS, PORTRAIT, createGame, hit, step } from '../game/bugCatcher'
import { CatDrawing, WORDS } from './Cat'
import Icon from './Icons'

const SYMBOL = { bug: '🐛', gem: '💎' }
// Laptops and desktops get the wide playfield; phones and small windows the tall one.
const pickSize = () => (typeof matchMedia === 'function' && matchMedia('(min-width: 900px) and (min-height: 600px)').matches ? LANDSCAPE : PORTRAIT)
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function draw(ctx, g) {
  const css = getComputedStyle(ctx.canvas)
  ctx.clearRect(0, 0, g.w, g.h)
  ctx.fillStyle = css.getPropertyValue('--accent-soft') || '#efe7fb'
  ctx.fillRect(0, 0, g.w, g.h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '30px system-ui, "Segoe UI Emoji", "Apple Color Emoji", sans-serif'
  for (const it of g.items) ctx.fillText(SYMBOL[it.kind], it.x, it.y)
  // Red ✕ where the player clicked wrong or missed; fades out
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  for (const m of g.marks) {
    const a = 1 - m.age / MARK_SECONDS
    ctx.strokeStyle = `rgba(220, 38, 38, ${a})`
    ctx.beginPath()
    ctx.moveTo(m.x - 12, m.y - 12); ctx.lineTo(m.x + 12, m.y + 12)
    ctx.moveTo(m.x + 12, m.y - 12); ctx.lineTo(m.x - 12, m.y + 12)
    ctx.stroke()
    // "Lost a heart!" floats up from the mark; kept inside the playfield so it is never cut off
    ctx.fillStyle = `rgba(220, 38, 38, ${a})`
    ctx.font = 'bold 16px system-ui, sans-serif'
    const tx = Math.min(Math.max(m.x, 60), g.w - 60)
    const ty = Math.max(m.y - 26 - m.age * 30, 16)
    ctx.fillText('Lost a heart! ❤', tx, ty)
  }
}

// Pop-up arcade game. Squash the bugs, leave the features alone. `onFinish(score)` runs once per game.
export default function BugCatcher({ open, onClose, best = 0, onFinish }) {
  const dialog = useRef(null)
  const canvas = useRef(null)
  const [size, setSize] = useState(pickSize)
  const game = useRef(createGame(size))
  const [phase, setPhase] = useState('ready')   // ready | playing | over
  const [hud, setHud] = useState({ score: 0, lives: LIVES })
  const [final, setFinal] = useState(0)
  const [message, setMessage] = useState('')    // spoken to screen readers

  useEffect(() => {
    const d = dialog.current
    if (open && d && !d.open) d.showModal()
  }, [open])

  const start = useCallback(() => {
    const next = pickSize()   // chosen when a game starts, so the field never changes mid-game
    setSize(next)
    game.current = createGame(next)
    setHud({ score: 0, lives: LIVES })
    setMessage('')
    setPhase('playing')
  }, [])

  // The game loop only runs while playing, and stops as soon as the pop-up closes.
  useEffect(() => {
    if (phase !== 'playing') return undefined
    const ctx = canvas.current?.getContext?.('2d')
    let raf = 0
    let last = performance.now()
    const slow = reducedMotion() ? 0.75 : 1
    const tick = (now) => {
      const g = game.current
      step(g, Math.min((now - last) / 1000, 0.05), Math.random, slow)   // clamp: a slow frame must not skip ahead
      last = now
      if (ctx) draw(ctx, g)
      setHud((h) => (h.score === g.score && h.lives === g.lives ? h : { score: g.score, lives: g.lives }))
      if (g.over) {
        setFinal(g.score)
        setMessage(`Game over. You squashed ${g.score} bugs.`)
        setPhase('over')
        onFinish?.(g.score)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [phase, onFinish])

  const onPointerDown = (e) => {
    const rect = canvas.current.getBoundingClientRect()
    const kind = hit(game.current, ((e.clientX - rect.left) / rect.width) * game.current.w, ((e.clientY - rect.top) / rect.height) * game.current.h)
    if (kind === 'gem') setMessage('Oops, that was a feature! You lost a life.')
    else if (kind === null) setMessage('Missed! You lost a life.')
  }

  const close = () => dialog.current.close()
  const afterClose = () => { setPhase('ready'); onClose?.() }

  return (
    <dialog
      ref={dialog}
      className="paper-dialog game-dialog"
      aria-labelledby="game-title"
      onClose={afterClose}
      onClick={(e) => { if (e.target === dialog.current) close() }}
    >
      <div className="paper-head">
        {/* Kady sits right after the title, and cheers the game on for a moment */}
        <div className="game-title">
          <div>
            <p className="eyebrow">Mini game</p>
            <h2 id="game-title">Bug Catcher</h2>
          </div>
          <div className="cat-peek" aria-hidden="true">
            <CatDrawing />
            <div className="cat-bubble">{WORDS.play}</div>
          </div>
        </div>
        <button type="button" className="icon-btn" onClick={close} aria-label="Close"><Icon name="close" /></button>
      </div>
      <div className="paper-body game-body">
        <p className="game-hud" aria-live="off">
          <span>Score <strong>{hud.score}</strong></span>
          <span>Best <strong>{Math.max(best, hud.score)}</strong></span>
          <span aria-label={`${hud.lives} lives left`}>{'❤'.repeat(Math.max(hud.lives, 0)) || '–'}</span>
        </p>
        <div className="game-stage">
          <div className="game-frame" style={{ width: `min(100cqw, calc(100cqh * ${size.w / size.h}))`, aspectRatio: `${size.w} / ${size.h}` }}>
          <canvas ref={canvas} width={size.w} height={size.h} onPointerDown={onPointerDown} aria-label="Game area: click or tap the falling bugs" />
          {phase === 'ready' && (
            <div className="game-overlay">
              <h3>How to play</h3>
              <ul className="game-rules">
                <li><span className="rule-icon" aria-hidden="true">🐛</span><span><strong>Click or tap a bug</strong> to squash it. +1 point.</span></li>
                <li><span className="rule-icon" aria-hidden="true">💎</span><span><strong>Don&apos;t click features or empty space.</strong> A red ✕ appears and you lose a life.</span></li>
                <li><span className="rule-icon" aria-hidden="true">❤</span><span><strong>You have 3 lives.</strong> You also lose one when a bug reaches the bottom.</span></li>
                <li><span className="rule-icon" aria-hidden="true">⚡</span><span>It gets faster as you go. How many can you fix?</span></li>
              </ul>
              <button type="button" className="btn primary" onClick={start} autoFocus>Start</button>
            </div>
          )}
          {phase === 'over' && (
            <div className="game-overlay">
              <h3>You fixed {final} {final === 1 ? 'bug' : 'bugs'}</h3>
              <p>I fixed 950+. Want to see how?</p>
              <div className="game-actions">
                <button type="button" className="btn primary" onClick={start} autoFocus>Play again</button>
                <a className="btn" href="#contact" onClick={close}>Let&apos;s talk</a>
              </div>
            </div>
          )}
          </div>
        </div>
        <p className="visually-hidden" role="status">{message}</p>
      </div>
    </dialog>
  )
}
