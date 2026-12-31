import { memo } from 'react'
import { Link } from 'react-router-dom'
import { nothingFits } from '@/lib/fit'
import { needsSize, suggestFor } from '@/lib/sizing'
import { usePerson, useProfile, useShop } from '@/store'
import type { Product } from '@/types'
import './product-card.css'

function ProductCard({ p, eager }: { p: Product; /** On screen from the start. */ eager?: boolean }) {
  const saved = useShop((s) => s.saved.includes(p.id))
  const toggleSave = useShop((s) => s.toggleSave)
  const add = useShop((s) => s.add)
  const profile = useProfile((s) => s.profile)
  const size = suggestFor(profile, p)?.size
  const owned = useProfile((s) => s.profile.owned?.includes(p.id))
  const person = usePerson()
  const none = !owned && nothingFits(profile, p)

  return (
    <article className={`pcard ${none ? 'none' : ''}`}>
      <div className="pcard-media">
        <Link to={`/product/${p.id}`} tabIndex={-1} aria-hidden>
          <img src={p.image} alt="" loading={eager ? 'eager' : 'lazy'} />
        </Link>
        <button
          className={`pcard-save ${saved ? 'on' : ''}`}
          aria-label={saved ? `Remove ${p.name} from saved` : `Save ${p.name}`}
          aria-pressed={saved}
          onClick={() => toggleSave(p.id)}
        >
          <Heart filled={saved} />
        </button>
        {/* Only when one tap is enough: a known size, or a piece without one. */}
        {!owned && (size || !needsSize(p.slot)) && (
          <button className="btn small pcard-quick" onClick={() => add(p)}>
            {size ? `Add size ${size} to bag` : 'Add to bag'}
          </button>
        )}
      </div>

      <h3 className="pcard-name"><Link to={`/product/${p.id}`}>{p.name}</Link></h3>
      <p className="pcard-brand">{p.brand}, {p.colorName.toLowerCase()}</p>
      <p className="pcard-foot">
        <span className="price">${p.price}</span>
        {owned ? <span className="pcard-size">{person ? `${person.name} has this` : 'You own this'}</span>
          : size ? <span className="pcard-size">{person ? `${person.name}’s size` : 'Your size'}: {size}</span>
          : none && <span className="pcard-size none">No size fits {person?.name ?? 'you'}</span>}
      </p>
    </article>
  )
}

function Heart({ filled }: { filled: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden
      fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7">
      <path d="M12 20.5S3.8 15 3.8 9.4A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.2 2.6c0 5.6-8.2 11.1-8.2 11.1Z" strokeLinejoin="round" />
    </svg>
  )
}

/** Memoised: filters and tabs re-render the page often, an unchanged card need not. */
export default memo(ProductCard)
