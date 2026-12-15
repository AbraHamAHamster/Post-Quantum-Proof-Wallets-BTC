import { useEffect, useRef, useState } from 'react'
import { Rotate3D } from 'lucide-react'

function Dial() {
  return (
    <svg className="dial" viewBox="-255 -255 510 510" aria-hidden="true" fill="none">
      <circle r="220" stroke="#282828" strokeWidth=".8" />
      <circle r="190" stroke="#212121" strokeWidth=".8" />
      {Array.from({ length: 120 }, (_, i) => (
        <path
          key={i}
          transform={'rotate(' + i * 3 + ')'}
          d={i % 10 === 0 ? 'M0 -228V-240' : 'M0 -228V-233'}
          stroke={i % 10 === 0 ? '#737373' : '#393939'}
          strokeWidth={i % 10 === 0 ? 1.3 : 1}
        />
      ))}
    </svg>
  )
}
export function Artwork() {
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
      <Dial />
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
