import { Link } from 'react-router-dom'
import type { Product, Slot } from '@/types'
import './look-board.css'

/** Left, top and width of a piece, in % of a square board. */
type Place = [x: number, y: number, w: number]

const PLACES: Record<string, Partial<Record<Slot, Place>>> = {
  separates: { top: [-2, -2, 53], bottom: [33, 13, 66], shoes: [3, 57, 36], bag: [71, 52, 31], accessory: [73, 2, 28] },
  dress: { dress: [-4, 1, 77], shoes: [58, 57, 40], bag: [58, 24, 38], accessory: [64, -3, 30] },
  separatesCoat: { outerwear: [-3, -2, 51], top: [37, -4, 42], bottom: [54, 20, 50], shoes: [1, 58, 36], bag: [39, 53, 33], accessory: [40, 55, 30] },
  dressCoat: { outerwear: [-4, 0, 59], dress: [42, 6, 72], shoes: [0, 62, 34], bag: [33, 63, 28], accessory: [34, 64, 26] },
}

/**
 * A whole outfit laid out together, the way a stylist lays it on a table:
 * relative sizes and positions kept, so you judge the look and not its parts.
 */
export default function LookBoard({ items, label, lazy }: {
  items: Product[]; label?: string; /** Further down the page: load when near. */ lazy?: boolean
}) {
  const has = (s: Slot) => items.some((p) => p.slot === s)
  const plan = PLACES[`${has('dress') ? 'dress' : 'separates'}${has('outerwear') ? 'Coat' : ''}`]
  return (
    <div className="board" role="group" aria-label={label}>
      {items.map((p, i) => {
        const place = plan[p.slot]
        if (!place) return null
        // Jewellery drawn at the scale of a belt would look like a hoop.
        const small = p.tags.includes('jewelry') ? 0.5 : 1
        const inset = (place[2] * (1 - small)) / 2
        return (
          <Link
            key={p.id} to={`/product/${p.id}`} className="board-piece" title={`${p.name}, $${p.price}`}
            style={{ left: `${place[0] + inset}%`, top: `${place[1] + inset}%`, width: `${place[2] * small}%`, '--i': i } as React.CSSProperties}
          >
            <img src={p.image} alt={p.name} loading={lazy ? 'lazy' : 'eager'} />
          </Link>
        )
      })}
    </div>
  )
}
