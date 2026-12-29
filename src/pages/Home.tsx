import { Link, useNavigate } from 'react-router-dom'
import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import FitDemo from '@/components/FitDemo'
import LookBoard from '@/components/LookBoard'
import ProductCard from '@/components/ProductCard'
import { catalog } from '@/data/catalog'
import { styleRequest } from '@/lib/stylist'
import './home.css'

/** Short label on the tab; the full brief is what the stylist receives. */
const PROMPTS = [
  { label: 'New office', brief: 'A first day at a new office, and I want to look considered' },
  { label: 'Dinner', brief: 'Dinner somewhere dark and good, early autumn' },
  { label: 'Long flight', brief: 'Ten hours on a plane, arriving straight into a meeting' },
  { label: 'Spring wedding', brief: 'A spring wedding — guest, not wedding party' },
]

const FEATURED = [
  'Relaxed Trench', 'Striped Breton Tee', 'Pleated Midi Skirt', 'Ankle Boot',
  'Bias-Cut Slip Dress', 'Straight Selvedge Denim', 'Boiled Wool Cardigan', 'Structured Top-Handle',
]

/** How long each example look stays up before the next. */
const EXAMPLE_MS = 5200

export default function Home() {
  const [q, setQ] = useState('')
  const nav = useNavigate()
  const featured = catalog.filter((p) => FEATURED.includes(p.name))

  // Real engine output, not a mock-up: the hero shows what the stylist does.
  const examples = useMemo(
    () => PROMPTS.map((p) => ({ ...p, look: styleRequest(p.brief, 1).outfits[0] }))
      .filter((e) => e.look),
    [],
  )
  const [shown, setShown] = useState(0)
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (paused || still || examples.length < 2) return
    const t = setTimeout(() => setShown((i) => (i + 1) % examples.length), EXAMPLE_MS)
    return () => clearTimeout(t)
  }, [shown, paused, examples.length])
  // The tab responds at once; the board follows a frame later.
  const laid = useDeferredValue(shown)
  const ex = examples[laid]

  const go = (text: string) => {
    const v = text.trim()
    if (v) nav(`/stylist?q=${encodeURIComponent(v)}`)
  }

  return (
    <>
      <section className="hero">
        <div className="wrap hero-inner">
          <div className="hero-copy">
            <h1 className="hero-title">Where are you going?</h1>
            <p className="lede">
              Say it in a sentence. You get whole outfits, in sizes checked
              against your measurements.
            </p>
            <form className="hero-ask" onSubmit={(e) => { e.preventDefault(); go(q) }}>
              <input
                className="hero-input" value={q} onChange={(e) => setQ(e.target.value)}
                placeholder="Dinner, somewhere dark" aria-label="Where are you going?"
              />
              <button className="hero-go" type="submit">Style me</button>
            </form>
          </div>

          {ex && (
            <div
              className="hero-look"
              onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
              onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
            >
              <div className="hero-tabs" role="group" aria-label="Example occasions">
                {examples.map((e, i) => (
                  <button key={e.label} aria-pressed={i === shown} onClick={() => setShown(i)}>{e.label}</button>
                ))}
              </div>
              <LookBoard key={laid} items={ex.look.items} label={`Outfit for: ${ex.brief}`} />
              <Link to={`/stylist?q=${encodeURIComponent(ex.brief)}`} className="hero-more">
                <span>{ex.look.items.length} pieces, ${ex.look.items.reduce((a, p) => a + p.price, 0).toLocaleString()}</span>
                <strong>See more looks like this <Arrow /></strong>
              </Link>
            </div>
          )}
        </div>
      </section>

      <FitDemo />

      <section className="wrap home-shop">
        <header className="row-head">
          <h2 className="section-title">Start with one good piece</h2>
          <Link to="/shop" className="btn ghost small">Shop everything</Link>
        </header>
        <div className="grid-4">
          {featured.map((p) => <ProductCard key={p.id} p={p} />)}
        </div>
      </section>
    </>
  )
}

function Arrow() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
