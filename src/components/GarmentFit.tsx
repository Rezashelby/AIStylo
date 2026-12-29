import type { PartCheck } from '@/lib/fit'
import type { Product } from '@/types'
import './garment-fit.css'

const NAME = { chest: 'Chest', waist: 'Waist', hips: 'Hips', sleeve: 'Sleeve', inseam: 'Inseam' }

/**
 * A garment with its fit chalked on: a line where each part is measured, and
 * how that part compares with the shopper. The same facts are listed in words
 * beside it, so the drawing is hidden from screen readers.
 */
export default function GarmentFit({ p, checks = [] }: { p: Product; checks?: PartCheck[] }) {
  return (
    <div className="gfit">
      <img src={p.image} alt={p.name} />
      {!!checks.length && p.marks && (
        <svg viewBox="0 0 400 500" aria-hidden>
          {checks.map((c) => {
            const m = p.marks?.[c.part]
            if (!m) return null
            const [x1, y1, x2, y2] = m
            const text = `${NAME[c.part]} ${c.short}`
            const w = text.length * 7.3 + 20
            // Upright lines carry their label beside them, clear of the cloth.
            const upright = Math.abs(y2 - y1) > Math.abs(x2 - x1)
            const lx = Math.min(396 - w / 2, Math.max(4 + w / 2, upright ? (x1 + x2) / 2 + 30 : 200))
            const ly = upright ? y1 + (y2 - y1) * 0.66 : (y1 + y2) / 2
            // End ticks at right angles to the line, like a tape held at both ends.
            const len = Math.hypot(x2 - x1, y2 - y1)
            const [nx, ny] = [(-(y2 - y1) / len) * 7, ((x2 - x1) / len) * 7]
            return (
              <g key={c.part} className={c.tone}>
                <path d={`M${x1} ${y1}L${x2} ${y2}M${x1 - nx} ${y1 - ny}L${x1 + nx} ${y1 + ny}M${x2 - nx} ${y2 - ny}L${x2 + nx} ${y2 + ny}`} />
                <rect x={lx - w / 2} y={ly - 13} width={w} height="26" rx="13" />
                <text x={lx} y={ly + 4.7}>{text}</text>
              </g>
            )
          })}
        </svg>
      )}
    </div>
  )
}
