import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { USUAL_SIZES } from '@/lib/sizing'
import { usePerson, useProfile } from '@/store'
import type { SizeLabel } from '@/types'
import './size-guide.css'
import './who-for.css'

/** Asks who the clothes are for, so sizes and looks are right for that person. */
export default function WhoFor({ label, onChange }: { label?: string; onChange?: () => void }) {
  const person = usePerson()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="link-btn who-btn" onClick={() => setOpen(true)}>
        {label ?? (person ? `Shopping for ${person.name}` : 'Buying for someone else?')}
      </button>
      {open && <Dialog onClose={() => setOpen(false)} onChange={onChange} />}
    </>
  )
}

/** Under the header while shopping for someone else, so nobody forgets whose sizes these are. */
export function ForBar() {
  const person = usePerson()
  const shopFor = useProfile((s) => s.shopFor)
  if (!person) return null
  return (
    <div className="for-bar" role="status">
      <div className="wrap">
        <p>Shopping for <strong>{person.name}</strong></p>
        <Link to="/profile#measurements">Their sizes</Link>
        <button onClick={() => shopFor(null)}>Back to me</button>
      </div>
    </div>
  )
}

function Dialog({ onClose, onChange }: { onClose: () => void; onChange?: () => void }) {
  const { people, forId, shopFor, addPerson } = useProfile()
  const ref = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState('')
  const [size, setSize] = useState('')
  const [shoe, setShoe] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal() }, [])

  const choose = (id: string | null) => {
    onClose()
    if (id === forId) return
    shopFor(id)
    onChange?.()
  }

  const add = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim().replace(/\s+/g, ' ')
    if (!n) { setError('Enter a name, or what you call them.'); return }
    if (people.some((p) => p.name.toLowerCase() === n.toLowerCase())) { setError(`${n} is already in your list.`); return }
    const feet = Number(shoe.replace(',', '.'))
    if (shoe.trim() && !(feet >= 4 && feet <= 50)) { setError('Enter a shoe size like 8.5 or 39, or leave it empty.'); return }
    onClose()
    addPerson(n, { ...(size && { usualSize: size as SizeLabel }), ...(feet && { shoeSize: feet }) })
    onChange?.()
  }

  return (
    <dialog
      ref={ref} className="sg who" aria-labelledby="who-title"
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="sg-inner">
        <header className="sg-head">
          <h2 id="who-title">Who is it for?</h2>
          <button className="sg-close" onClick={onClose} aria-label="Close">×</button>
        </header>

        <div className="who-list">
          {[{ id: null, name: 'Me' }, ...people].map((p) => (
            <button key={p.id ?? 'me'} type="button" onClick={() => choose(p.id)} aria-pressed={p.id === forId}>{p.name}</button>
          ))}
        </div>

        <form onSubmit={add} noValidate>
          <h3 className="sg-sub">Someone new</h3>
          <p className="sg-lede">Fill in what you know. Their sizes stay separate from yours, in this browser.</p>
          <label>Name
            <input className="field" value={name} maxLength={24} autoComplete="off" placeholder="Mum" onChange={(e) => { setName(e.target.value); setError(null) }} />
          </label>
          <div className="who-two">
            <label>Usual size
              <select className="field" value={size} onChange={(e) => setSize(e.target.value)}>
                <option value="">Not sure</option>
                {USUAL_SIZES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </label>
            <label>Shoe size
              <input className="field" value={shoe} inputMode="decimal" placeholder="8.5 or 39" onChange={(e) => { setShoe(e.target.value); setError(null) }} />
            </label>
          </div>
          {error && <p className="who-error" role="alert">{error}</p>}
          <button className="btn block" type="submit">Shop for them</button>
        </form>
      </div>
    </dialog>
  )
}
