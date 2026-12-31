import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useEffect, useMemo, useRef, useState } from 'react'
import FitCheck from '@/components/FitCheck'
import GarmentFit from '@/components/GarmentFit'
import LookBoard from '@/components/LookBoard'
import ProductCard from '@/components/ProductCard'
import SizeCheck from '@/components/SizeCheck'
import WhoFor from '@/components/WhoFor'
import SizeGuide from '@/components/SizeGuide'
import { byId, catalog } from '@/data/catalog'
import { SAMPLE_MEASUREMENTS, type Part } from '@/data/garments'
import { checkFit, garmentShape, listWords, measured, nothingFits } from '@/lib/fit'
import { needsSize, shoeSystem, sizeOptions, suggestFor } from '@/lib/sizing'
import { completeLook, wornWith } from '@/lib/stylist'
import { usePage } from '@/lib/usePage'
import { usePerson, useProfile, useShop } from '@/store'
import './product.css'

const GUIDE_HASH = '#size-guide'

/** Plural category names; `${slot}s` gives "shoess" and "dresss". */
const PLURAL: Record<string, string> = {
  top: 'tops', bottom: 'bottoms', dress: 'dresses', outerwear: 'outerwear',
  shoes: 'shoes', bag: 'bags', accessory: 'accessories',
}
/** Where on the garment, after a number: "105 cm around the chest". */
const GARMENT_PART: Record<Part, string> = {
  chest: 'around the chest', waist: 'around the waist', hips: 'around the hips',
  sleeve: 'along the sleeve', inseam: 'down the inside leg',
}
const FORMALITY_WORDS = ['', 'Relaxed', 'Casual', 'Smart casual', 'Polished', 'Formal']

export default function Product() {
  const { id = '' } = useParams()
  const p = byId(id)
  const add = useShop((s) => s.add)
  const saved = useShop((s) => s.saved.includes(id))
  const toggleSave = useShop((s) => s.toggleSave)
  const profile = useProfile((s) => s.profile)
  const person = usePerson()
  const [added, setAdded] = useState(false)
  // Keyed by product: moving to another product must not carry the size over.
  const [picked, setPicked] = useState<{ id: string; size: string } | null>(null)
  const [missingSize, setMissingSize] = useState(false)
  const sizeRow = useRef<HTMLDivElement>(null)

  const location = useLocation()
  const navigate = useNavigate()
  const guideOpen = location.hash === GUIDE_HASH
  const openedGuide = useRef(false)
  const openGuide = () => { openedGuide.current = true; navigate({ hash: GUIDE_HASH }) }
  // Back closes it when we opened it; a deep link closes without leaving.
  const closeGuide = () => {
    if (openedGuide.current) { openedGuide.current = false; navigate(-1) }
    else navigate({ hash: '' }, { replace: true })
  }

  const pairs = useMemo(() => (p ? completeLook(p, 3, profile) : []), [p, profile])
  const similar = useMemo(
    () => (p ? catalog.filter((x) => x.slot === p.slot && x.id !== p.id && !nothingFits(profile, x)).slice(0, 4) : []),
    [p, profile],
  )

  usePage(p ? `${p.name} by ${p.brand}` : 'Piece not found', { description: p?.description, hidden: !p })
  const toggleOwned = useProfile((s) => s.toggleOwned)
  const owned = profile.owned?.includes(id) ?? false
  const withCloset = useMemo(() => (p ? wornWith(p, profile) : []), [p, profile])
  const viewed = useShop((s) => s.viewed)
  const recent = viewed.filter((x) => x !== id).flatMap((x) => byId(x) ?? []).slice(0, 4)
  const known = Boolean(p)
  useEffect(() => { if (known) useShop.getState().view(id) }, [id, known])

  if (!p) {
    return (
      <div className="wrap empty" style={{ paddingBlock: 120 }}>
        <h3>We couldn't find that piece.</h3>
        <Link to="/shop" className="btn ghost small">Back to the shop</Link>
      </div>
    )
  }

  const sized = needsSize(p.slot)
  const suggestion = suggestFor(profile, p)
  const fit = sized ? checkFit(profile, p) : null
  const wontFit = (s: string) => fit?.sizes.some((x) => x.size === s && !x.fits) ?? false
  const options = sizeOptions(p.slot, shoeSystem(profile)) ?? []
  if (suggestion && !options.includes(suggestion.size)) options.push(suggestion.size)
  const size = picked?.id === p.id ? picked.size : suggestion?.size ?? null

  // With no size chosen yet, draw the one that comes closest.
  const drawn = size ?? fit?.closest ?? null
  const shape = sized && !fit && size ? garmentShape(p, size, profile) : null

  const choose = (s: string) => { setPicked({ id: p.id, size: s }); setMissingSize(false) }

  const addToBag = () => {
    if (sized && !size) {
      setMissingSize(true)
      sizeRow.current?.querySelector('button')?.focus()
      return
    }
    add(p, 1, size ?? undefined)
    setAdded(true)
    setTimeout(() => setAdded(false), 1800)
  }

  const wholeLook = [p, ...pairs].filter((x) => x !== p || !owned)
  const lookTotal = wholeLook.reduce((a, x) => a + x.price, 0)

  return (
    <div className="wrap pdp">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to="/shop">Shop</Link>
        <span aria-hidden>/</span>
        <Link to={`/shop?slot=${p.slot}`}>{PLURAL[p.slot] ?? p.slot}</Link>
        <span aria-hidden>/</span>
        <span className="muted">{p.name}</span>
      </nav>

      <div className="pdp-main">
        <div className="pdp-media">
          <GarmentFit key={p.id} p={p} size={drawn} profile={profile} who={person?.name} checks={fit?.sizes.find((x) => x.size === drawn)?.checks} />
        </div>

        <div className="pdp-info">
          <h1 className="pdp-title">{p.name}</h1>
          <p className="pdp-price"><strong className="price">${p.price} CAD</strong> {p.brand}, {p.colorName.toLowerCase()}</p>

          {sized && (
            <div className="pdp-sizes">
              <div className="size-head">
                <p id="size-label">Size</p>
                <button className="size-guide-link" onClick={openGuide}>Size guide</button>
              </div>
              <div className="size-row" ref={sizeRow} role="group" aria-labelledby="size-label">
                {options.map((s) => (
                  <button
                    key={s}
                    className={`size ${size === s ? 'active' : ''} ${suggestion?.size === s ? 'suggested' : ''} ${wontFit(s) ? 'wont-fit' : ''}`}
                    onClick={() => choose(s)}
                    aria-pressed={size === s}
                    aria-label={wontFit(s) ? `${s}, won't fit ${person?.name ?? 'you'}` : undefined}
                  >
                    {p.slot === 'shoes' ? s.split(' ')[1] : s}
                  </button>
                ))}
                {p.slot === 'shoes' && <span className="size-unit">{shoeSystem(profile) === 'US' ? 'Women’s US/Canada' : 'EU'}</span>}
              </div>
              {missingSize && (
                <p className="size-hint error" role="alert">
                  {fit && !fit.best
                    ? `None of these sizes fit ${person?.name ?? 'you'}. To buy it anyway, choose a size.`
                    : 'Choose a size to add this to your bag.'}
                </p>
              )}
              {fit ? (
                <FitCheck fit={fit} size={size} />
              ) : missingSize ? null : suggestion ? (
                <p className="size-hint">
                  <strong>{suggestion.size}</strong> suggested from {suggestion.basis}
                  {suggestion.confidence === 'low' && ' — an estimate; a chest or waist measurement would firm it up'}.
                </p>
              ) : (
                <p className="size-hint">
                  {shape && (
                    <>
                      The {size} measures {listWords((Object.keys(shape) as Part[]).map((x) => `${measured(shape[x]!.cm, profile.units)} ${GARMENT_PART[x]}`))}
                      {SAMPLE_MEASUREMENTS && ' (sample figures)'}.{' '}
                    </>
                  )}
                  Not sure? <Link to="/profile#measurements">Add a measurement</Link> and we'll suggest {person ? 'their' : 'your'} size.
                </p>
              )}
            </div>
          )}

          {sized && p.slot !== 'shoes' && <SizeCheck />}

          <div className="pdp-actions">
            <button className="btn block" onClick={addToBag}>
              {added ? 'Added to bag ✓' : 'Add to bag'}
            </button>
            <button className={`btn ghost ${saved ? 'is-saved' : ''}`} onClick={() => toggleSave(p.id)}>
              {saved ? 'Saved' : 'Save'}
            </button>
          </div>

          <div className="pdp-closet">
            <WhoFor />
            <button className="link-btn" onClick={() => toggleOwned(p.id)} aria-pressed={owned}>
              {owned ? `In ${person ? `${person.name}’s` : 'your'} closet. Take it out` : person ? `${person.name} already has this` : 'I already own this'}
            </button>
            {withCloset.length > 0 && (
              <p>
                Goes with {withCloset.length} {withCloset.length === 1 ? 'thing' : 'things'} {person ? 'they' : 'you'} own:{' '}
                {withCloset.slice(0, 3).map((x, i) => <span key={x.id}>{i > 0 && ', '}<Link to={`/product/${x.id}`}>{x.name}</Link></span>)}
                {withCloset.length > 3 && <>, <Link to="/lookbook?tab=closet">and more</Link></>}
              </p>
            )}
          </div>

          <p className="pdp-desc">{p.description}</p>

          <dl className="pdp-specs">
            <div><dt>Material</dt><dd>{p.material}</dd></div>
            <div><dt>Colour</dt><dd><i style={{ background: p.color }} aria-hidden />{p.colorName}</dd></div>
            <div><dt>Dress code</dt><dd>{FORMALITY_WORDS[p.formality]}</dd></div>
            <div><dt>Season</dt><dd>{p.seasons.join(', ')}</dd></div>
          </dl>

          <ul className="pdp-notes">
            <li>Complimentary shipping over $200</li>
            <li>Thirty-day returns, no questions</li>
          </ul>
        </div>
      </div>

      {/* Stylist-assembled companions */}
      {!!pairs.length && (
        <section className="pdp-section">
          <header className="row-head">
            <div>
              <h2 className="section-title">Finish the look</h2>
            </div>
            <span className="look-total">
              <span className="muted">{owned ? 'The rest of the look' : 'Complete look'}</span>
              <strong className="price">${lookTotal.toLocaleString('en-US')}</strong>
            </span>
          </header>
          <div className="pdp-look">
            <LookBoard items={[p, ...pairs]} label="Complete look" />
            <div className="pdp-pairs">
              {pairs.map((x) => <ProductCard key={x.id} p={x} />)}
            </div>
          </div>
          <button className="btn" onClick={() => wholeLook.forEach((x) => add(x, 1, x === p ? size ?? undefined : undefined))}>
            {owned ? 'Add the rest of the look to bag' : 'Add the whole look to bag'}
          </button>
        </section>
      )}

      {guideOpen && sized && (
        <SizeGuide
          slot={p.slot}
          productId={p.id}
          units={profile.units}
          suggested={suggestion?.size}
          onClose={closeGuide}
        />
      )}

      {!!similar.length && (
        <section className="pdp-section">
          <header className="section-head">
            <h2 className="section-title">More {PLURAL[p.slot] ?? p.slot}</h2>
          </header>
          <div className="grid-4">
            {similar.map((x) => <ProductCard key={x.id} p={x} />)}
          </div>
        </section>
      )}

      {!!recent.length && (
        <section className="pdp-section">
          <header className="row-head">
            <h2 className="section-title">Recently viewed</h2>
            <button className="btn ghost small" onClick={() => useShop.getState().forgetViewed()}>Clear</button>
          </header>
          <div className="grid-4">
            {recent.map((x) => <ProductCard key={x.id} p={x} />)}
          </div>
        </section>
      )}
    </div>
  )
}
