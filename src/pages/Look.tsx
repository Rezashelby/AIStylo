import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import OutfitCard from '@/components/OutfitCard'
import { hasSizing } from '@/lib/sizing'
import { readLook } from '@/lib/share'
import { usePage } from '@/lib/usePage'
import { usePerson, useProfile } from '@/store'
import './look.css'

/** A look someone shared. Sizes are the visitor's own, never the sender's. */
export default function Look() {
  const [params] = useSearchParams()
  const profile = useProfile((s) => s.profile)
  const person = usePerson()
  const shared = useMemo(() => readLook(params, profile), [params, profile])
  usePage(shared ? `${shared.look.title}, a shared look` : 'Shared look', { hidden: true })

  if (!shared) {
    return (
      <div className="wrap empty" style={{ paddingBlock: 120 }}>
        <h3>We couldn’t open that look.</h3>
        <p className="muted">The link may be incomplete, or its pieces are no longer sold.</p>
        <Link to="/stylist" className="btn small">Ask the stylist for one</Link>
      </div>
    )
  }

  return (
    <div className="wrap look">
      <header className="look-head">
        <h1>A look, shared with you</h1>
        <p className="lede">
          {hasSizing(profile)
            ? person ? `The sizes shown are ${person.name}’s.` : 'The sizes shown are yours.'
            : <><Link to="/profile#measurements">Add your measurements</Link> to see your size in each piece.</>}
        </p>
        {!!shared.missing && (
          <p className="look-missing">
            {shared.missing === 1 ? 'One piece from this look is' : `${shared.missing} pieces from this look are`} no longer sold.
          </p>
        )}
      </header>
      <OutfitCard o={shared.look} readOnly />
      <p className="look-more">
        Going somewhere yourself? <Link to="/stylist">Ask the stylist</Link>
      </p>
    </div>
  )
}
