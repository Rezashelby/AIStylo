import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import LookBoard from './LookBoard'
import { suggestFor } from '@/lib/sizing'
import { lookKey, usePerson, useProfile, useShop } from '@/store'
import { lookPath } from '@/lib/share'
import { feedbackOptions, feedbackPatch, swapPiece, type LookFeedback } from '@/lib/stylist'
import type { Outfit, Slot } from '@/types'
import './outfit-card.css'

const SLOT_LABEL: Record<string, string> = {
  top: 'Top', bottom: 'Bottom', dress: 'Dress', outerwear: 'Layer',
  shoes: 'Shoes', bag: 'Bag', accessory: 'Finish',
}

interface Props {
  o: Outfit
  /** Position in a list; pictures after the first load as they come near. */
  index?: number
  /**
   * Called after "not for me" feedback has been written to the profile, with
   * a sentence saying what changed. Where omitted, the card shows that
   * sentence itself.
   */
  onFeedback?: (note: string) => void
  /** A look someone shared: no swapping, no feedback. */
  readOnly?: boolean
}

export default function OutfitCard({ o, index = 0, onFeedback, readOnly }: Props) {
  const add = useShop((s) => s.add)
  const toggleLook = useShop((s) => s.toggleLook)
  const [look, setLook] = useState(o)
  // Pieces already shown per slot, so repeated swaps walk the whole list.
  const [tried, setTried] = useState<Partial<Record<Slot, string[]>>>({})
  const [exhausted, setExhausted] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const isSaved = useShop((s) => s.savedLooks.some((l) => lookKey(l) === lookKey(look)))

  // A restyle hands the card a new look; drop edits made to the old one.
  useEffect(() => {
    setLook(o); setTried({}); setExhausted(null); setAsking(false); setNote(null)
  }, [o])

  const person = usePerson()
  const wearer = useProfile((s) => s.profile)
  const has = (id: string) => wearer.owned?.includes(id) ?? false
  const toBuy = look.items.filter((p) => !has(p.id))
  const mine = look.items.length - toBuy.length
  const total = toBuy.reduce((a, p) => a + p.price, 0)
  const swapped = lookKey(look) !== lookKey(o)

  const swap = (id: string, slot: Slot) => {
    const profile = useProfile.getState().profile
    const seen = [...(tried[slot] ?? []), id]
    let next = swapPiece(look, id, seen, profile)
    let history = seen
    if (!next) {
      // Every alternative has been shown; start the cycle again.
      history = [id]
      next = swapPiece(look, id, history, profile)
    }
    if (!next) { setExhausted(id); return }
    setExhausted(null)
    setTried({ ...tried, [slot]: history })
    setLook(next)
  }

  const reject = (reason: LookFeedback) => {
    const { profile, set } = useProfile.getState()
    const { patch, note } = feedbackPatch(look, reason, profile)
    set(patch)
    setAsking(false)
    if (onFeedback) onFeedback(note)
    else setNote(note)
  }

  const [shared, setShared] = useState<'copied' | string | null>(null)
  // A swapped look is a different look, with a different link.
  useEffect(() => setShared(null), [look])
  const share = async () => {
    const url = window.location.origin + lookPath(look)
    // Phones have a proper share sheet; elsewhere a copied link is quicker.
    if ('share' in navigator && window.matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: look.title, url }); return }
      catch (err) { if ((err as Error).name === 'AbortError') return }
    }
    try { await navigator.clipboard.writeText(url); setShared('copied') }
    catch { setShared(url) }
  }

  return (
    <article className="ocard">
      <LookBoard items={look.items} label={look.title} lazy={index > 0} />

      <header className="ocard-head">
        <div>
          <h3 className="ocard-title">{look.title}</h3>
          <p className="ocard-total">
            {toBuy.length
              ? <><span className="price">${total.toLocaleString('en-US')}</span> for {toBuy.length} {toBuy.length === 1 ? 'piece' : 'pieces'}{mine > 0 && `, plus ${mine} ${person ? 'they' : 'you'} own`}</>
              : `${person ? 'They' : 'You'} own all of it`}{swapped && ', edited'}
          </p>
        </div>
        <div className="ocard-tools">
        <button className="ocard-save" onClick={share} aria-label={`Share ${look.title}`} title="Share"><ShareIcon /></button>
        <button
          className={`ocard-save ${isSaved ? 'on' : ''}`}
          onClick={() => toggleLook(look)}
          aria-pressed={isSaved}
          aria-label={isSaved ? `Remove ${look.title} from saved looks` : `Save ${look.title}`}
        >
          <Heart />
        </button>
        </div>
      </header>
      {shared && (
        <p className="ocard-note" role="status">
          {shared === 'copied' ? 'Link copied. Anyone with it can see this look, but not the sizes.'
            : <>Copy this link: <input className="field" readOnly value={shared} aria-label="Link to this look" onFocus={(e) => e.target.select()} /></>}
        </p>
      )}

      <p className="ocard-why">{look.rationale}</p>

      <ul className="ocard-items">
        {look.items.map((p) => {
          // Worked out now, not when the look was made: a saved look may be
          // from before the measurements changed, or for someone else.
          const sized = suggestFor(wearer, p)
          return (
            <li key={p.slot}>
              <Link to={`/product/${p.id}`}>{p.name}</Link>
              {sized && !has(p.id) && (
                <span className="ocard-size" title={`Suggested size, from ${sized.basis}`}>
                  {sized.size}{sized.confidence === 'low' && '?'}
                </span>
              )}
              {has(p.id) ? <span className="ocard-owned">{person ? 'They' : 'You'} own this</span> : <span className="price">${p.price}</span>}
              {!readOnly && <button
                className="ocard-swap"
                onClick={() => swap(p.id, p.slot)}
                aria-label={`Swap the ${p.name} for another ${SLOT_LABEL[p.slot]?.toLowerCase() ?? p.slot}`}
                title={exhausted === p.id ? 'No other piece suits this look and fits' : 'Swap this piece'}
                disabled={exhausted === p.id}
              >
                {exhausted === p.id ? 'No others' : <><SwapIcon /> Swap</>}
              </button>}
            </li>
          )
        })}
      </ul>

      {asking && (
        <div className="ocard-feedback" role="group" aria-label="Why isn't this look right?">
          <p className="ocard-ask">What’s off?</p>
          <div className="ocard-reasons">
            {feedbackOptions(look).map((r) => (
              <button key={r.value} className="ocard-reason" onClick={() => reject(r.value)}>
                {r.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {note && <p className="ocard-note" role="status">{note}</p>}

      <footer className="ocard-foot">
        <div className="ocard-actions">
          {!note && !readOnly && (
            <button className="ocard-pass" onClick={() => setAsking((v) => !v)} aria-expanded={asking}>
              {asking ? 'Never mind' : 'Not for me'}
            </button>
          )}
          {toBuy.length > 0 && (
            <button className="btn" onClick={() => toBuy.forEach((p) => add(p))}>
              {!mine ? 'Add look to bag' : toBuy.length === 1 ? 'Add the missing piece' : `Add the ${toBuy.length} missing pieces`}
            </button>
          )}
        </div>
      </footer>
    </article>
  )
}

function ShareIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 15V4m0 0L8 8m4-4 4 4M5 12.5V20h14v-7.5" />
    </svg>
  )
}

function Heart() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20Z"
        strokeLinejoin="round" />
    </svg>
  )
}

function SwapIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
