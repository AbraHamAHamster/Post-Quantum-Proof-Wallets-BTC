import { useEffect, useRef, useState } from 'react'
import { Rotate3D } from 'lucide-react'

const tau = 2 * Math.PI
function orbital(canvas: HTMLCanvasElement) {
  // A seeded field keeps the dust and orbit anchors stable across resizes.
  let state = 137
  function rand() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
  const ctx = canvas.getContext('2d')!
  ctx.scale(2, 2)
  ctx.translate(550, 315)
  function glow(x: number, y: number, rx: number, ry: number, color: string, power: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(rx, ry)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, 'rgba(' + color + ',' + power + ')')
    g.addColorStop(0.29, 'rgba(' + color + ',' + power * 0.45 + ')')
    g.addColorStop(1, 'rgba(' + color + ',0)')
    ctx.fillStyle = g
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  ctx.globalCompositeOperation = 'lighter'
  glow(10, 0, 425, 340, '94,133,42', 0.28)
  glow(-36, 45, 288, 249, '154,214,60', 0.34)
  glow(20, 140, 380, 128, '153,236,46', 0.18)
  function dot(x: number, y: number, size: number, alpha: number) {
    ctx.fillStyle = 'rgba(197,255,110,' + alpha + ')'
    ctx.beginPath()
    ctx.arc(x, y, size, 0, tau)
    ctx.fill()
  }
  for (let i = 0; i < 2350; i++) {
    const x = rand() * 1080 - 540,
      y = rand() * 620 - 310
    const r = Math.sqrt(x * x + y * y)
    const a = Math.min(1, (520 - r) / 260, (302 - Math.abs(y)) / 80)
    if (a <= 0) continue
    dot(x, y, 0.18 + Math.pow(rand(), 6) * 1.05, a * (0.08 + rand() * 0.61))
  }
  // Wave of points, fading gently into the hero background.
  for (let j = 0; j < 37; j++)
    for (let i = -75; i < 76; i++) {
      const x = i * 7.15 + j * 0.42,
        y = 107 + j * 2.3 + Math.sin(x * 0.012 + j * 0.064) * 42 - x * 0.084
      dot(x, y, 0.7, Math.max(0, (1 - Math.abs(x) / 546) * Math.sin(j * 0.085) * 0.25))
    }
  function orbit(
    rx: number,
    ry: number,
    angle: number,
    y: number,
    bright: number,
    nodes: number[],
  ) {
    ctx.save()
    ctx.translate(0, y)
    ctx.rotate(angle)
    const g = ctx.createLinearGradient(-rx, 0, rx, 0)
    for (let i = 0; i <= 12; i++) {
      const a = 0.1 + 0.85 * Math.pow(0.5 + 0.5 * Math.cos(i * 2.43 + 0.6), 3)
      g.addColorStop(i / 12, 'rgba(190,252,96,' + a * bright + ')')
    }
    ctx.strokeStyle = g
    ctx.lineWidth = 0.85
    ctx.beginPath()
    ctx.ellipse(0, 0, rx, ry, 0, 0, tau)
    ctx.stroke()
    for (const t of nodes) {
      const x = Math.cos(t) * rx,
        yy = Math.sin(t) * ry
      glow(x, yy, 24, 24, '170,244,56', 0.38)
      glow(x, yy, 7, 7, '172,245,50', 0.7)
      dot(x, yy, 1.9, 1)
      glow(x, yy, 29, 1.1, '196,247,96', 0.55)
    }
    ctx.restore()
  }
  orbit(330, 124, -0.39, 2, 0.82, [2.65, 6.1])
  orbit(296, 150, 0.34, 5, 0.43, [0.37, 3.81])
  orbit(394, 118, -0.37, 0, 0.33, [5.62, 2.23])
  orbit(246, 196, -0.65, -7, 0.28, [4.82])
  for (let i = 0; i < 900; i++) {
    const t = rand() * tau,
      r = rand() * 10
    const x = Math.cos(t) * (328 + r),
      y = Math.sin(t) * (122 + r)
    dot(x * 0.925 + y * 0.38, y * 0.925 - x * 0.38, 0.2 + rand() * 0.6, 0.13 + rand() * 0.4)
  }
  // Pool of light and projection rings below the floating coin.
  glow(0, 205, 251, 42, '146,248,28', 0.32)
  glow(0, 205, 145, 18, '172,239,44', 0.73)
  glow(0, 205, 94, 4, '220,255,138', 0.84)
  for (let j = 0; j < 7; j++)
    orbit(69 + j * j * 6, 6 + j * j * 0.62, 0, 205, j === 4 ? 0.98 : 0.35, [])
  for (let i = 0; i < 420; i++) {
    const x = (rand() - 0.5) * 452,
      y = 205 + (rand() - 0.5) * 39
    dot(x, y, rand(), rand() * (1 - Math.abs(x) / 230))
  }
}
export function Artwork() {
  const backdrop = useRef<HTMLCanvasElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ x: number; y: number } | null>(null)
  const orientation = useRef({ x: 0, y: 0 })
  const model = useRef<ReturnType<typeof import('./coin').makeCoin> | null>(null)
  const [ready, setReady] = useState(false)
  const [fallback, setFallback] = useState(false)
  const frame = useRef(0)
  function turn(dx: number, dy: number) {
    const o = orientation.current
    o.x += dx
    o.y = Math.max(-1.2, Math.min(1.55, o.y + dy))
    if (!frame.current)
      frame.current = requestAnimationFrame(() => {
        frame.current = 0
        canvas.current?.parentElement?.setAttribute(
          'aria-valuenow',
          String(((Math.round((o.x * 180) / Math.PI) % 360) + 360) % 360),
        )
        if (model.current) model.current.render(o.x, o.y)
        else if (canvas.current?.parentElement) {
          canvas.current.parentElement.style.transform =
            'perspective(600px) rotateY(' + o.x + 'rad) rotateX(' + o.y + 'rad)'
        }
      })
  }
  useEffect(() => {
    let active = true
    orbital(backdrop.current!)
    import('./coin')
      .then(({ makeCoin }) => {
        if (!active || !canvas.current) return
        model.current = makeCoin(canvas.current)
        if (canvas.current.parentElement) canvas.current.parentElement.style.transform = ''
        const { x, y } = orientation.current
        if (x || y) model.current.render(x, y)
        setReady(true)
      })
      .catch(() => {
        if (active) setFallback(true)
      })
    return () => {
      active = false
      model.current?.dispose()
      cancelAnimationFrame(frame.current)
    }
  }, [])
  return (
    <div className="art">
      <canvas className="space" width="2200" height="1260" ref={backdrop} aria-hidden="true" />
      <div className="floating">
        <div
          className="coin"
          role="slider"
          aria-label="Rotate Bitcoin model"
          aria-valuetext="Use arrow keys to rotate or Home to reset"
          aria-valuemin={0}
          aria-valuemax={359}
          aria-valuenow={0}
          tabIndex={0}
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, y: e.clientY }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onLostPointerCapture={() => {
            drag.current = null
          }}
          onPointerMove={(e) => {
            const last = drag.current
            if (!last) return
            turn((e.clientX - last.x) * 0.013, (e.clientY - last.y) * 0.011)
            drag.current = { x: e.clientX, y: e.clientY }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Home') {
              e.preventDefault()
              turn(-orientation.current.x, -orientation.current.y)
            } else if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
              e.preventDefault()
              turn(
                e.key === 'ArrowLeft' ? -0.2 : e.key === 'ArrowRight' ? 0.2 : 0,
                e.key === 'ArrowUp' ? -0.15 : e.key === 'ArrowDown' ? 0.15 : 0,
              )
            }
          }}
          onDoubleClick={() => turn(-orientation.current.x, -orientation.current.y)}
        >
          {!ready && <img src="/coin.webp" alt="" draggable={false} />}
          <canvas ref={canvas} style={{ opacity: ready ? 1 : 0 }} aria-hidden="true" />
        </div>
      </div>
      {(ready || fallback) && (
        <span className="drag">
          <Rotate3D size={16} />
          Drag to rotate
        </span>
      )}
    </div>
  )
}

// Parametric wire sculptures drawn with depth-dependent line brightness.
function layerDrawing(c: HTMLCanvasElement, kind: number) {
  const ctx = c.getContext('2d')!
  ctx.scale(2.5, 2.5)
  ctx.translate(65, 65)
  const sin = Math.sin,
    cos = Math.cos
  function point(x: number, y: number, z: number, rx: number, rz: number) {
    const b = y * cos(rx) - z * sin(rx)
    return [x * cos(rz) - b * sin(rz), x * sin(rz) + b * cos(rz), z * cos(rx) + y * sin(rx)]
  }
  function draw(start: number[], end: number[], alpha: number) {
    ctx.strokeStyle = 'rgba(183,255,90,' + Math.max(0.09, Math.min(1, alpha)) + ')'
    ctx.lineWidth = 0.92
    ctx.beginPath()
    ctx.moveTo(start[0], start[1])
    ctx.lineTo(end[0], end[1])
    ctx.stroke()
  }
  if (kind === 0) {
    for (let j = 0; j < 38; j++) {
      const u = (j * tau) / 38
      function torus(v: number) {
        const x = (36 + 15 * cos(v)) * cos(u),
          y = (36 + 15 * cos(v)) * sin(u)
        return point(x, y, 15 * sin(v) + 12 * sin(2 * u), 0.7, -0.47)
      }
      for (let i = 0; i < 72; i++) {
        const p = torus((i * tau) / 72)
        draw(p, torus(((i + 1) * tau) / 72), 0.57 + p[2] / 85)
      }
    }
  } else if (kind === 1) {
    for (let i = 0; i < 13; i++) {
      const y = i * 4 - 24
      const verts = [
        [-44, y],
        [0, y - 23],
        [44, y],
        [0, y + 23],
      ]
      for (let k = 0; k < 4; k++) draw(verts[k], verts[(k + 1) % 4], k > 1 ? 0.89 : 0.36)
    }
  } else {
    for (let j = 0; j < 20; j++) {
      const u = (j * tau) / 20
      function orb(v: number) {
        return point(43 * sin(v) * cos(u), 43 * sin(v) * sin(u), 43 * cos(v), 1.23, 0.56)
      }
      for (let i = 0; i < 50; i++) {
        const p = orb((i * Math.PI) / 50)
        draw(p, orb(((i + 1) * Math.PI) / 50), 0.48 + p[2] / 80)
      }
    }
    for (let j = 1; j < 14; j++) {
      const u = (j * Math.PI) / 14
      function lat(v: number) {
        return point(43 * sin(u) * cos(v), 43 * sin(u) * sin(v), 43 * cos(u), 1.23, 0.56)
      }
      for (let i = 0; i < 80; i++) {
        const p = lat((i * tau) / 80)
        draw(p, lat(((i + 1) * tau) / 80), 0.48 + p[2] / 80)
      }
    }
  }
}
export function Sculpture({ kind }: { kind: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    layerDrawing(ref.current!, kind)
  }, [kind])
  return <canvas aria-hidden="true" className="sculpture" width="325" height="325" ref={ref} />
}
