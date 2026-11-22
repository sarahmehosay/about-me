import { useEffect, useRef, useState } from 'react'
import Icon from './Icons'
import Section from './Section'

const STEP = 12        // px a tile moves per arrow key press (Shift: 4 times more)
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi)

// Short mark for a tile: the given one for the featured skills, otherwise the initials ("Object-Oriented ..." -> "OO").
function markFor(name, marks) {
  if (marks[name]) return marks[name]
  const words = name.split(/[^A-Za-z0-9]+/).filter(Boolean)
  return (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase()
}

// A board with every skill on it, grouped by area to start with. Each tile can be dragged anywhere inside the
// board (mouse, finger or arrow keys). Positions are offsets from where the tile sits in the layout, in px.
export default function Skills({ featured = [], skills }) {
  const marks = Object.fromEntries(featured.map(([mark, name]) => [name, mark]))
  const board = useRef(null)
  const drag = useRef(null)                 // the tile being dragged: start pointer, start offset, allowed range
  const [offsets, setOffsets] = useState({}) // name -> { x, y }
  const [order, setOrder] = useState({})     // name -> stacking order (last touched on top)
  const [dragging, setDragging] = useState(null)
  const top = useRef(0)

  // Offsets are measured in px of the current layout, so a new width starts from the original layout again.
  useEffect(() => {
    let width = board.current?.getBoundingClientRect().width
    const onResize = () => {
      const w = board.current?.getBoundingClientRect().width
      if (w !== width) { width = w; setOffsets({}) }
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const bring = (name) => setOrder((o) => ({ ...o, [name]: ++top.current }))

  // How far this tile may move from where it is now so that it stays inside the board.
  const range = (el, current) => {
    const b = board.current.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    const left = r.left - current.x, right = r.right - current.x, up = r.top - current.y, down = r.bottom - current.y   // natural spot
    return { minX: b.left - left, maxX: b.right - right, minY: b.top - up, maxY: b.bottom - down }
  }

  const onPointerDown = (e, name) => {
    if (e.button !== undefined && e.button !== 0) return
    const current = offsets[name] ?? { x: 0, y: 0 }
    drag.current = { name, x: e.clientX, y: e.clientY, from: current, ...range(e.currentTarget, current) }
    e.currentTarget.setPointerCapture?.(e.pointerId)
    setDragging(name)
    bring(name)
  }
  const onPointerMove = (e) => {
    const d = drag.current
    if (!d) return
    setOffsets((o) => ({ ...o, [d.name]: {
      x: clamp(d.from.x + e.clientX - d.x, d.minX, d.maxX),
      y: clamp(d.from.y + e.clientY - d.y, d.minY, d.maxY),
    } }))
  }
  const onPointerUp = () => { drag.current = null; setDragging(null) }

  const onKeyDown = (e, name) => {
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!dir) return
    e.preventDefault()
    const current = offsets[name] ?? { x: 0, y: 0 }
    const r = range(e.currentTarget, current)
    const step = e.shiftKey ? STEP * 4 : STEP
    setOffsets((o) => ({ ...o, [name]: { x: clamp(current.x + dir[0] * step, r.minX, r.maxX), y: clamp(current.y + dir[1] * step, r.minY, r.maxY) } }))
    bring(name)
  }

  const moved = Object.keys(offsets).length > 0
  return (
    <Section id="skills" eyebrow="Toolbox" title="Skills & technologies">
      <div className="board-bar">
        <p id="board-hint" className="board-hint">Drag any tile to move it around the board. With the keyboard, focus a tile and use the arrow keys.</p>
        <button type="button" className="btn small board-reset" onClick={() => { setOffsets({}); setOrder({}) }} disabled={!moved}>
          <Icon name="reset" size={16} /> Reset positions
        </button>
      </div>
      <div className="board" ref={board}>
        {skills.map((g) => (
          <div key={g.group} className="board-group">
            <h3>{g.group}</h3>
            <ul className="board-tiles">
              {g.items.map((name) => {
                const o = offsets[name]
                return (
                  <li key={name} style={{ transform: o ? `translate(${o.x}px, ${o.y}px)` : undefined, zIndex: order[name] ?? 0 }}>
                    <button
                      type="button"
                      className={`board-tile${dragging === name ? ' dragging' : ''}`}
                      aria-describedby="board-hint"
                      onPointerDown={(e) => onPointerDown(e, name)}
                      onPointerMove={onPointerMove}
                      onPointerUp={onPointerUp}
                      onPointerCancel={onPointerUp}
                      onKeyDown={(e) => onKeyDown(e, name)}
                    >
                      <span className="mono" aria-hidden="true">{markFor(name, marks)}</span>
                      {name}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  )
}
