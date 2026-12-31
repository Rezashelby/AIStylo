import { useDeferredValue, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import OutfitCard from './OutfitCard'
import { byId, catalog } from '@/data/catalog'
import { closetLooks } from '@/lib/stylist'
import { usePerson, useProfile } from '@/store'
import type { Product, Slot } from '@/types'
import './closet.css'

const GROUPS: [Slot, string][] = [
  ['top', 'Tops'], ['bottom', 'Bottoms'], ['dress', 'Dresses'], ['outerwear', 'Layers'],
  ['shoes', 'Shoes'], ['bag', 'Bags'], ['accessory', 'Accessories'],
]

/** What the shopper already has, and looks that start from it. */
export default function Closet() {
  const profile = useProfile((s) => s.profile)
  const toggle = useProfile((s) => s.toggleOwned)
  const owned = (profile.owned ?? []).flatMap((id) => byId(id) ?? [])
  const person = usePerson()
  const [adding, setAdding] = useState(false)
  // Ticking pieces off stays instant; the looks follow a moment later.
  const settled = useDeferredValue(profile)
  const looks = useMemo(() => closetLooks(settled), [settled])
  const choosing = adding || !owned.length
  // The first tick must not close the list: there are usually more to come.
  const pick = (id: string) => { setAdding(true); toggle(id) }

  return (
    <section className="lb-panel closet">
      <header className="lb-brief">
        <h2>{person ? `${person.name}’s closet` : 'My closet'}</h2>
        <p className="lede">
          {person ? 'Mark what they already have, so you don’t buy it twice. The stylist builds looks around it.'
            : 'Mark what you already own. The stylist builds looks around it, and you only buy what’s missing.'}
        </p>
      </header>

      {!!owned.length && (
        <>
          <div className="closet-row">
            {owned.map((p) => (
              <figure key={p.id}>
                <Link to={`/product/${p.id}`}><img src={p.image} alt={p.name} loading="lazy" /></Link>
                <button className="link-btn" onClick={() => toggle(p.id)} aria-label={`Take the ${p.name} out of the closet`}>Remove</button>
              </figure>
            ))}
          </div>
          <button className="btn ghost small" onClick={() => setAdding(!adding)} aria-expanded={adding}>
            {adding ? 'Done' : 'Add more'}
          </button>
        </>
      )}

      {choosing && (
        <div className="closet-pick">
          {GROUPS.map(([slot, label]) => (
            <div key={slot}>
              <h3>{label}</h3>
              <div className="closet-row">
                {catalog.filter((p) => p.slot === slot).map((p) => (
                  <Pick key={p.id} p={p} on={profile.owned?.includes(p.id) ?? false} toggle={pick} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {!!owned.length && !choosing && (
        <div className="closet-looks">
          <h3>Looks with what {person ? 'they' : 'you'} own</h3>
          {looks.length ? (
            <div className="lb-grid">{looks.map((o, i) => <OutfitCard key={o.id} o={o} index={i} />)}</div>
          ) : (
            <p className="muted">Nothing here makes a full look yet. Add another piece, or <Link to="/stylist">ask the stylist</Link>.</p>
          )}
        </div>
      )}
    </section>
  )
}

function Pick({ p, on, toggle }: { p: Product; on: boolean; toggle: (id: string) => void }) {
  return (
    <button className={`closet-pick-item ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggle(p.id)}>
      <img src={p.image} alt="" loading="lazy" />
      <span>{p.name}</span>
    </button>
  )
}
