import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import ProductCard from '@/components/ProductCard'
import WhoFor from '@/components/WhoFor'
import SearchForm from '@/components/SearchForm'
import { brands, catalog } from '@/data/catalog'
import { listWords, nothingFits } from '@/lib/fit'
import { searchProducts } from '@/lib/search'
import { hasSizing } from '@/lib/sizing'
import { usePage } from '@/lib/usePage'
import { usePerson, useProfile } from '@/store'
import type { Occasion, Slot } from '@/types'
import './shop.css'

const SLOTS: { v: Slot | 'all'; label: string }[] = [
  { v: 'all', label: 'Everything' },
  { v: 'top', label: 'Tops' },
  { v: 'bottom', label: 'Bottoms' },
  { v: 'dress', label: 'Dresses' },
  { v: 'outerwear', label: 'Outerwear' },
  { v: 'shoes', label: 'Shoes' },
  { v: 'bag', label: 'Bags' },
  { v: 'accessory', label: 'Accessories' },
]

const OCCASIONS: (Occasion | 'all')[] = ['all', 'work', 'evening', 'weekend', 'travel', 'formal']

type Sort = 'featured' | 'price-asc' | 'price-desc' | 'name'

export default function Shop() {
  const [params, setParams] = useSearchParams()
  const slot = (params.get('slot') as Slot | 'all') ?? 'all'
  const occasion = (params.get('occasion') as Occasion | 'all') ?? 'all'
  const brand = params.get('brand') ?? 'all'
  const q = (params.get('q') ?? '').trim().slice(0, 200)
  const found = useMemo(() => (q ? searchProducts(q) : null), [q])
  const heading = SLOTS.find((s) => s.v === slot)?.label ?? 'Everything'
  usePage(q ? `Search: ${q}` : slot === 'all' ? 'Shop all clothes' : heading, {
    hidden: Boolean(q),
    description: `${slot === 'all' ? 'Clothes, shoes and bags' : heading} from ${listWords(brands)}. See which size fits your measurements before you buy.`,
  })
  // The header's search button on phones leads here.
  const { hash, key } = useLocation()
  useEffect(() => {
    if (hash === '#search') document.getElementById('search')?.focus({ preventScroll: true })
  }, [hash, key])
  const profile = useProfile((s) => s.profile)
  const person = usePerson()
  const canFit = hasSizing(profile)
  const fitsOnly = canFit && params.get('fits') === '1'
  const [sort, setSort] = useState<Sort>('featured')
  const [maxPrice, setMaxPrice] = useState(1000)
  // Small screens only: filters stay folded until asked for.
  const [showFilters, setShowFilters] = useState(false)
  // The phone sheet closes on Escape like any dialog.
  useEffect(() => {
    if (!showFilters) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowFilters(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showFilters])

  // The tapped tab lights up at once; the address and grid catch up.
  const [tab, setTab] = useState(slot)
  useEffect(() => setTab(slot), [slot])

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params)
    if (v === 'all') next.delete(k)
    else next.set(k, v)
    setParams(next, { replace: true })
  }

  const items = useMemo(() => {
    // A search comes back best match first, and keeps that order unless sorted.
    let out = (found?.items ?? catalog).filter(
      (p) =>
        (slot === 'all' || p.slot === slot) &&
        (occasion === 'all' || p.occasions.includes(occasion as Occasion)) &&
        (brand === 'all' || p.brand === brand) &&
        p.price <= maxPrice &&
        (!fitsOnly || !nothingFits(profile, p)),
    )
    if (sort === 'price-asc') out = [...out].sort((a, b) => a.price - b.price)
    if (sort === 'price-desc') out = [...out].sort((a, b) => b.price - a.price)
    if (sort === 'name') out = [...out].sort((a, b) => a.name.localeCompare(b.name))
    return out
  }, [slot, occasion, brand, sort, maxPrice, fitsOnly, profile, found])

  // Tabs and the count respond at once; the grid follows a frame later.
  const grid = useDeferredValue(items)

  const clear = () => { setParams({}, { replace: true }); setMaxPrice(1000) }
  const filtered = slot !== 'all' || occasion !== 'all' || brand !== 'all' || maxPrice < 1000 || fitsOnly

  return (
    <div className="wrap shop">
      <SearchForm id="search" className="shop-search" />
      <header className="shop-head">
        <h1 className="shop-title">{q ? <>“{q}”</> : heading}</h1>
        <p className="shop-count" role="status">{items.length} {items.length === 1 ? 'piece' : 'pieces'}</p>
        {canFit ? (
          <label className="fits-toggle">
            <input type="checkbox" checked={fitsOnly} onChange={(e) => set('fits', e.target.checked ? '1' : 'all')} />
            <i aria-hidden />
            Only what fits {person?.name ?? 'me'}
          </label>
        ) : (
          <Link to="/profile#measurements" className="fits-add">Add {person ? `${person.name}’s` : 'your'} measurements to see what fits</Link>
        )}
        <WhoFor />
      </header>

      <nav className="shop-slots" aria-label="Category">
        {SLOTS.map((s) => (
          <button
            key={s.v}
            className={`slot-tab ${tab === s.v ? 'active' : ''}`}
            onClick={() => { setTab(s.v); set('slot', s.v) }}
          >
            {s.label}
          </button>
        ))}
      </nav>

      <button
        className="filters-toggle"
        onClick={() => setShowFilters((v) => !v)}
        aria-expanded={showFilters}
        aria-controls="shop-bar"
      >
        Filter &amp; sort{filtered ? ' · on' : ''}
        <span aria-hidden>{showFilters ? '−' : '+'}</span>
      </button>

      {showFilters && <div className="sheet-backdrop" onClick={() => setShowFilters(false)} aria-hidden />}
      <div id="shop-bar" className={`shop-bar ${showFilters ? 'open' : ''}`}>
        <div className="sheet-head">
          <strong>Filter &amp; sort</strong>
          <button onClick={() => setShowFilters(false)} aria-label="Close filters">×</button>
        </div>
        <div className="shop-filters">
          <label className="ctl">
            <span>Occasion</span>
            <select className="field" value={occasion} onChange={(e) => set('occasion', e.target.value)}>
              {OCCASIONS.map((o) => (
                <option key={o} value={o}>{o === 'all' ? 'Any occasion' : o[0].toUpperCase() + o.slice(1)}</option>
              ))}
            </select>
          </label>

          <label className="ctl">
            <span>Brand</span>
            <select className="field" value={brand} onChange={(e) => set('brand', e.target.value)}>
              <option value="all">All brands</option>
              {brands.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </label>

          <label className="ctl ctl-range">
            <span>Under ${maxPrice}</span>
            <input
              type="range" min={80} max={1000} step={20}
              value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))}
            />
          </label>
        </div>

        <div className="shop-right">
          {filtered && <button className="link-btn" onClick={clear}>Clear</button>}
          <label className="ctl">
            <span>Sort</span>
            <select className="field" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="featured">Featured</option>
              <option value="price-asc">Price, low to high</option>
              <option value="price-desc">Price, high to low</option>
              <option value="name">Alphabetical</option>
            </select>
          </label>
        </div>
        <button className="sheet-done" onClick={() => setShowFilters(false)}>
          Show {items.length} {items.length === 1 ? 'piece' : 'pieces'}
        </button>
      </div>

      {found && (
        <p className="shop-found">
          {!found.exact && !!items.length && 'Nothing matches all of that. These come closest. '}
          {!found.exact && <Link to={`/stylist?q=${encodeURIComponent(q)}`}>Ask the stylist for “{q}” instead</Link>}
          <button onClick={() => set('q', 'all')}>Clear search</button>
        </p>
      )}

      {grid.length ? (
        <div className="shop-grid">
          {grid.map((p, i) => <ProductCard key={p.id} p={p} eager={i < 4} />)}
        </div>
      ) : (
        <div className="empty">
          <h3>{q ? `We found nothing for “${q}”.` : 'Nothing matches those filters.'}</h3>
          <p className="muted">{q ? 'Try fewer words, or a type of clothing such as “trousers”.' : 'Try widening the price range or clearing a filter.'}</p>
          <button className="btn ghost small" onClick={clear}>{q ? 'See everything' : 'Clear filters'}</button>
        </div>
      )}
    </div>
  )
}
