import { useEffect, useMemo, useState, type ClipboardEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { SAMPLE_BODIES, type Part } from '@/data/garments'
import { catalog } from '@/data/catalog'
import { tagGroupsFor } from '@/data/tags'
import { SHOES as SHOE_SIZES, usNearest } from '@/data/us-sizes'
import { fitSpec, isLength, listWords } from '@/lib/fit'
import type { Formality, Occasion, Season, Slot } from '@/types'
import {
  MEASURED, PART_LABEL, cellId, check, num, partsOf, toSpec, type Draft, type Issue, type ProductStatus, type SizeRow,
} from '../draft'
import { PhotoError, SMALLEST, readPhoto } from '../photo'
import { STATUS, useProducts } from '../products'
import { useAccess, useTeam } from '../team'
import { money } from '../data'

const SLOTS: Record<Slot, string> = { top: 'Top', bottom: 'Trousers or skirt', dress: 'Dress', outerwear: 'Coat or jacket', shoes: 'Shoes', bag: 'Bag', accessory: 'Accessory' }
const OCCASIONS: Occasion[] = ['work', 'evening', 'weekend', 'travel', 'formal', 'active']
const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter']
const DRESS_CODE = ['Very casual', 'Casual', 'Smart casual', 'Smart', 'Formal']
const PRESETS: Record<string, string[]> = {
  'XS–XXL': ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
  'US/Canada 0–14': ['0', '2', '4', '6', '8', '10', '12', '14'],
  'US/Canada plus 14–26': ['14', '16', '18', '20', '22', '24', '26'],
  'EU 34–44': ['34', '36', '38', '40', '42', '44'],
  'UK 6–16': ['6', '8', '10', '12', '14', '16'],
}
/** Jeans and many trousers are sold by waist in inches. */
const WAISTS = { 'Waist 24–32': ['24', '25', '26', '27', '28', '29', '30', '31', '32'] }
const SHOES = { 'US/Canada 5–11': SHOE_SIZES.map((s) => s.us).filter((n) => Number(n) <= 11), 'EU 36–41': ['36', '37', '38', '39', '40', '41'], 'EU 40–45': ['40', '41', '42', '43', '44', '45'] }
const STRETCH: [number, string][] = [[0, 'None: woven cotton, linen, wool'], [0.05, 'A little: heavy jersey, stretch denim'], [0.12, 'Stretchy: fine knit, jersey'], [0.2, 'Very stretchy: rib knit']]
const HOW: Record<Part, string> = {
  chest: 'Straight across, armpit to armpit.',
  waist: 'Straight across the waist.',
  hips: 'Straight across the widest part, about 20 cm (8 in) below the waist.',
  sleeve: 'From the shoulder seam to the end of the cuff.',
  inseam: 'From the crotch seam down to the hem.',
}
const EXTRA: Partial<Record<Part, string>> = {
  sleeve: 'It has long sleeves', waist: 'It’s shaped at the waist', hips: 'It’s fitted at the hips', inseam: 'It has long legs',
}
/** A drawn piece of each kind, to show where to measure. */
const GUIDE: Partial<Record<Slot, string>> = {
  top: 'studio-lin-poplin-oversized-shirt', outerwear: 'studio-lin-relaxed-trench',
  dress: 'atelier-nord-knitted-column-dress', bottom: 'atelier-nord-wide-leg-wool-trouser',
}

const row = (size: string): SizeRow => ({ size, stock: '', parts: {} })
const blank = (brandId: string): Draft => ({
  id: `new-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  brandId, name: '', slot: 'top', price: '', color: '', colorName: '', material: '', description: '',
  occasions: [], seasons: [], formality: 3, tags: [], photos: [], rows: PRESETS['XS–XXL'].map(row),
  unmeasured: false, unit: 'cm', extras: ['sleeve'], madeFor: { size: 'M', parts: {} },
  stretch: 0, hem: false, drawstring: false, status: 'draft', note: '', updatedAt: '', updatedBy: '',
})

export default function ProductEditor() {
  const { id } = useParams()
  const { items, status } = useProducts()
  const { brands } = useAccess()
  if (status === 'loading') return <p className="aempty" role="status">Loading…</p>
  if (id === 'new') {
    return brands.length ? <Editor key="new" start={blank(brands.length === 1 ? brands[0].id : '')} isNew />
      : <p className="aempty">Products belong to a brand, and none is assigned to you yet.</p>
  }
  const found = items.find((d) => d.id === id && brands.some((b) => b.id === d.brandId))
  return found ? <Editor key={found.id} start={found} /> : <Navigate to="/admin/products" replace />
}

function Editor({ start, isNew }: { start: Draft; isNew?: boolean }) {
  const { me, brands, can } = useAccess()
  const { save, remove } = useProducts()
  const record = useTeam((s) => s.record)
  const navigate = useNavigate()
  const [d, setD] = useState(start)
  const [tried, setTried] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [active, setActive] = useState<Part | null>(null)
  const [returning, setReturning] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const set = (change: Partial<Draft>) => { setD((x) => ({ ...x, ...change })); setError(null) }
  const changed = d !== start
  useEffect(() => {
    if (!changed) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [changed])

  const issues = useMemo(() => check(d), [d])
  const shown = issues.filter((i) => tried || !i.empty)
  const blocking = issues.filter((i) => i.level === 'fix')
  const issue = (field: string) => shown.find((i) => i.field === field)
  const parts = partsOf(d)
  const measured = parts.length > 0 && !d.unmeasured
  const approver = can('products.approve')

  const finish = async (to: ProductStatus) => {
    if ((to === 'review' || to === 'live') && blocking.length) {
      setTried(true)
      // After the messages are on the page.
      setTimeout(() => {
        const el = document.getElementById(blocking[0].field)
        el?.scrollIntoView({ block: 'center' })
        el?.focus({ preventScroll: true })
      })
      return
    }
    setBusy(true)
    const refusal = await save({ me, brands }, d, to)
    setBusy(false)
    if (refusal) { setError(refusal); return }
    const did = { draft: 'saved a draft of', review: 'sent for approval:', live: 'approved', returned: 'asked for changes to' }[to]
    record(`${did} ${d.name.trim() || 'an untitled product'}`, brands.find((b) => b.id === d.brandId)!.companyId)
    navigate('/admin/products')
  }

  const setRow = (i: number, change: Partial<SizeRow>) =>
    set({
      rows: d.rows.map((r, j) => (j === i ? { ...r, ...change } : r)),
      // Renaming the size the body belongs to must not lose the link.
      ...(change.size !== undefined && d.rows[i].size === d.madeFor.size ? { madeFor: { ...d.madeFor, size: change.size } } : {}),
    })
  const setSizes = (sizes: string[]) => set({
    // Numbers already typed stay with a size of the same name.
    rows: sizes.map((s) => d.rows.find((r) => r.size === s) ?? row(s)),
    madeFor: { ...d.madeFor, size: sizes.includes(d.madeFor.size) ? d.madeFor.size : sizes[Math.min(2, sizes.length - 1)] },
  })
  const setSlot = (slot: Slot) => {
    const m = MEASURED[slot]
    const one = slot === 'bag' || slot === 'accessory'
    const sizes = one ? ['One size'] : slot === 'shoes' ? SHOES['US/Canada 5–11'] : PRESETS['XS–XXL']
    const sameKind = !!m && !!MEASURED[d.slot]
    set({
      slot,
      // Drop answers to questions this kind of product isn't asked.
      tags: d.tags.filter((t) => tagGroupsFor(slot).some((g) => g.tags.some((x) => x.id === t))),
      extras: m?.maybe.includes('sleeve') ? ['sleeve'] : m?.maybe.includes('inseam') ? ['inseam'] : [],
      ...(sameKind ? {} : { rows: sizes.map(row), madeFor: { size: sizes[Math.min(2, sizes.length - 1)], parts: {} } }),
    })
  }

  /** Paste a block copied from a spreadsheet, starting at this cell. */
  const columns: ('stock' | Part)[] = ['stock', ...(measured ? parts : [])]
  const paste = (e: ClipboardEvent, at: number, column: 'stock' | Part) => {
    const grid = e.clipboardData.getData('text').replace(/\r?\n$/, '').split(/\r?\n/).map((l) => l.split('\t'))
    if (grid.length < 2 && grid[0].length < 2) return
    e.preventDefault()
    const from = columns.indexOf(column)
    set({
      rows: d.rows.map((r, i) => {
        const cells = grid[i - at]
        if (!cells) return r
        const next = { ...r, parts: { ...r.parts } }
        cells.forEach((v, j) => {
          const c = columns[from + j]
          if (c === 'stock') next.stock = v.trim()
          else if (c) next.parts[c] = v.trim()
        })
        return next
      }),
    })
  }

  return (
    <form className="aedit" onSubmit={(e) => { e.preventDefault(); void finish(approver ? 'live' : 'review') }} noValidate>
      <header className="apage-head">
        <div>
          <Link className="asmall" to="/admin/products" onClick={(e) => { if (changed && !window.confirm('Leave without saving your changes?')) e.preventDefault() }}>← Products</Link>
          <h1 className="apage-title">{isNew ? 'Add product' : start.name || 'Untitled product'}</h1>
          <p className="apage-sub">
            {isNew ? 'You can save a draft at any point and finish later.'
              : <><span className={`pill ${STATUS[start.status].pill}`}>{STATUS[start.status].label}</span> Last changed by {start.updatedBy}</>}
          </p>
        </div>
      </header>
      {start.status === 'returned' && <div className="gap-note"><div><strong>AIStylo asked for changes</strong>{start.note}</div></div>}

      <div className="aedit-cols">
        <div className="stack" style={{ gap: 16 }}>
          <Photos d={d} set={set} issue={issue('photos')} />

          <section className="apanel aform">
            <h2 className="apanel-title">Details</h2>
            <div className="agrid">
              <Field id="name" label="Product name" issue={issue('name')} wide><input id="name" className="afield" value={d.name} onChange={(e) => set({ name: e.target.value })} {...bad(issue('name'))} /></Field>
              <Field id="brand" label="Brand" issue={issue('brand')}>
                <select id="brand" className="afield" value={d.brandId} onChange={(e) => set({ brandId: e.target.value })} {...bad(issue('brand'))}>
                  <option value="" disabled>Choose…</option>
                  {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </Field>
              <Field id="slot" label="Type">
                <select id="slot" className="afield" value={d.slot} onChange={(e) => setSlot(e.target.value as Slot)}>
                  {(Object.keys(SLOTS) as Slot[]).map((s) => <option key={s} value={s}>{SLOTS[s]}</option>)}
                </select>
              </Field>
              <Field id="price" label="Price (Canadian dollars)" issue={issue('price')}><input id="price" className="afield" inputMode="decimal" value={d.price} onChange={(e) => set({ price: e.target.value })} {...bad(issue('price'))} /></Field>
              <Field id="material" label="Material (optional)"><input id="material" className="afield" value={d.material} onChange={(e) => set({ material: e.target.value })} /></Field>
              <Field id="colorName" label="Colour name" issue={issue('colorName')}><input id="colorName" className="afield" value={d.colorName} onChange={(e) => set({ colorName: e.target.value })} {...bad(issue('colorName'))} /></Field>
              <Field id="color" label="Closest colour, for matching outfits" issue={issue('color')}><input id="color" type="color" className="afield acolor" value={d.color || '#ffffff'} onChange={(e) => set({ color: e.target.value })} {...bad(issue('color'))} /></Field>
              <Field id="description" label="Description" issue={issue('description')} wide><textarea id="description" className="afield" rows={3} value={d.description} onChange={(e) => set({ description: e.target.value })} {...bad(issue('description'))} /></Field>
            </div>
          </section>

          <section className="apanel aform">
            <h2 className="apanel-title">What it’s good for</h2>
            <p className="asmall">The stylist uses these to match it to what shoppers ask for. Choose what it suits best, not everything it could do.</p>
            <Chips id="occasions" legend="Occasions" all={OCCASIONS.map(named)} on={d.occasions} set={(occasions) => set({ occasions })} issue={issue('occasions')} />
            <Chips id="seasons" legend="Seasons" all={SEASONS.map(named)} on={d.seasons} set={(seasons) => set({ seasons })} issue={issue('seasons')} />
            <Field id="formality" label="Dress code">
              <select id="formality" className="afield" value={d.formality} onChange={(e) => set({ formality: Number(e.target.value) as Formality })}>
                {DRESS_CODE.map((x, i) => <option key={x} value={i + 1}>{x}</option>)}
              </select>
            </Field>
            {tagGroupsFor(d.slot).map((g) => {
              const own = g.tags.map((t) => t.id)
              return (
                <Chips key={g.id} id={`tags-${g.id}`} legend={g.label} all={g.tags} most={g.most} issue={issue(`tags-${g.id}`)}
                  on={d.tags.filter((t) => own.includes(t))} set={(v) => set({ tags: [...d.tags.filter((t) => !own.includes(t)), ...v] })} />
              )
            })}
          </section>

          <section className="apanel aform">
            <h2 className="apanel-title">{parts.length ? 'Sizes, stock and measurements' : 'Sizes and stock'}</h2>
            {parts.length > 0 && (
              <>
                <p>Size advice is calculated from these numbers, so they decide whether shoppers get the right size.</p>
                <label className="achoice">
                  <input type="checkbox" checked={d.unmeasured} onChange={(e) => set({ unmeasured: e.target.checked })} />
                  <span><strong>We don’t have measurements</strong>You can still sell it, but it shows no size advice.</span>
                </label>
              </>
            )}

            {measured && (
              <>
                <div className="aguide">
                  <Guide slot={d.slot} parts={parts} active={active} />
                  <div>
                    <strong>Lay it flat, buttoned and smoothed out</strong>
                    <ul>{parts.map((p) => <li key={p} className={active === p ? 'on' : ''}><strong>{PART_LABEL[p]}:</strong> {HOW[p]}</li>)}</ul>
                    <p className="asmall">Enter widths exactly as measured flat. We double them.</p>
                  </div>
                </div>
                <fieldset className="arow">
                  <legend>This piece</legend>
                  {MEASURED[d.slot]!.maybe.map((p) => (
                    <label key={p} className="achoice">
                      <input type="checkbox" checked={d.extras.includes(p)} onChange={(e) => set({ extras: e.target.checked ? [...d.extras, p] : d.extras.filter((x) => x !== p) })} />
                      <span><strong>{EXTRA[p]}</strong></span>
                    </label>
                  ))}
                  {(d.extras.includes('sleeve') || d.extras.includes('inseam')) && (
                    <label className="achoice"><input type="checkbox" checked={d.hem} onChange={(e) => set({ hem: e.target.checked })} /><span><strong>A tailor can shorten it</strong></span></label>
                  )}
                  {d.slot === 'bottom' && (
                    <label className="achoice"><input type="checkbox" checked={d.drawstring} onChange={(e) => set({ drawstring: e.target.checked })} /><span><strong>The waist has a drawstring</strong></span></label>
                  )}
                </fieldset>
                <div className="agrid">
                  <Field id="unit" label="Measured in">
                    <select id="unit" className="afield" value={d.unit} onChange={(e) => set({ unit: e.target.value as Draft['unit'] })}>
                      <option value="cm">Centimetres</option><option value="in">Inches</option>
                    </select>
                  </Field>
                  <Field id="stretch" label="Stretch">
                    <select id="stretch" className="afield" value={d.stretch} onChange={(e) => set({ stretch: Number(e.target.value) })}>
                      {STRETCH.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </Field>
                </div>
              </>
            )}

            {d.slot !== 'bag' && d.slot !== 'accessory' && (
              <div className="apresets" role="group" aria-label="Fill in sizes">
                <span className="asmall">Fill in:</span>
                {Object.entries(d.slot === 'shoes' ? SHOES : d.slot === 'bottom' ? { ...PRESETS, ...WAISTS } : PRESETS).map(([k, v]) => <button key={k} type="button" className="abtn ghost" onClick={() => setSizes(v)}>{k}</button>)}
              </div>
            )}

            <div id="sizes" tabIndex={-1}>
              <table className="atable asizes">
                <caption className="sr-only">Smallest size first</caption>
                <thead>
                  <tr>
                    <th>Size</th><th>Stock</th>
                    {measured && parts.map((p) => <th key={p}>{PART_LABEL[p]}{!isLength(p) && ', flat'} ({d.unit})</th>)}
                    <th><span className="sr-only">Remove</span></th>
                  </tr>
                </thead>
                <tbody>
                  {d.rows.map((r, i) => (
                    <tr key={i}>
                      <Cell id={cellId(i, 'size')} label="Size" name={`Size ${i + 1}`} value={r.size} text onChange={(size) => setRow(i, { size })} issue={issue(cellId(i, 'size'))} />
                      <Cell id={cellId(i, 'stock')} label="Stock" name={`Stock, ${r.size}`} value={r.stock} onChange={(stock) => setRow(i, { stock })} onPaste={(e) => paste(e, i, 'stock')} issue={issue(cellId(i, 'stock'))} />
                      {measured && parts.map((p) => (
                        <Cell
                          key={p} id={cellId(i, p)} label={`${PART_LABEL[p]}${isLength(p) ? '' : ', flat'} (${d.unit})`} name={`${PART_LABEL[p]}, ${r.size}`}
                          value={r.parts[p] ?? ''} onChange={(v) => setRow(i, { parts: { ...r.parts, [p]: v } })}
                          onPaste={(e) => paste(e, i, p)} onFocus={() => setActive(p)} issue={issue(cellId(i, p))}
                        />
                      ))}
                      <td data-label="" className="acell-x">
                        <button type="button" className="abtn ghost" aria-label={`Remove size ${r.size || i + 1}`} onClick={() => set({ rows: d.rows.filter((_, j) => j !== i) })}>✕</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {issue('sizes') && <p className="aerror">{issue('sizes')!.text}</p>}
            </div>
            <div className="apresets">
              <button type="button" className="abtn ghost" onClick={() => set({ rows: [...d.rows, row('')] })}>Add a size</button>
              <span className="asmall">Smallest first. You can paste columns from a spreadsheet.</span>
            </div>

            {measured && (
              <fieldset>
                <legend>Whose body is it made for?</legend>
                <p className="asmall">Pick one size and give the body it’s designed to fit. This tells us how loose the piece is meant to be. Measure widths all the way round the body.</p>
                <div className="agrid tight">
                  <Field id="madeFor" label="Size" issue={issue('madeFor')}>
                    <select id="madeFor" className="afield" value={d.madeFor.size} onChange={(e) => set({ madeFor: { ...d.madeFor, size: e.target.value } })}>
                      {!d.rows.some((r) => r.size === d.madeFor.size) && <option value={d.madeFor.size}>Choose…</option>}
                      {d.rows.filter((r) => r.size.trim()).map((r, i) => <option key={i} value={r.size}>{r.size}</option>)}
                    </select>
                  </Field>
                  {parts.map((p) => (
                    <Field key={p} id={`body-${p}`} label={`${p === 'sleeve' ? 'Arm' : PART_LABEL[p]} (${d.unit})`} issue={issue(`body-${p}`)}>
                      <input id={`body-${p}`} className="afield" inputMode="decimal" value={d.madeFor.parts[p] ?? ''} onChange={(e) => set({ madeFor: { ...d.madeFor, parts: { ...d.madeFor.parts, [p]: e.target.value } } })} {...bad(issue(`body-${p}`))} />
                    </Field>
                  ))}
                </div>
              </fieldset>
            )}
          </section>
        </div>

        <aside className="aedit-side">
          <Preview d={d} brand={brands.find((b) => b.id === d.brandId)?.name ?? 'Brand'} measured={measured} />
        </aside>
      </div>

      <div className="aedit-bar">
        {returning ? (
          <div className="areturn">
            <label>What needs to change?<textarea className="afield" rows={2} autoFocus value={d.note} onChange={(e) => set({ note: e.target.value })} /></label>
            <div className="aactions">
              <button type="button" className="abtn ghost" onClick={() => setReturning(false)}>Cancel</button>
              <button type="button" className="abtn" disabled={busy} onClick={() => void finish('returned')}>Send back</button>
            </div>
          </div>
        ) : (
          <>
            <p role="status">
              {tried && blocking.length ? <span className="aerror">{blocking.length} {blocking.length === 1 ? 'thing' : 'things'} to fix before you can {approver ? 'approve it' : 'send it'}.</span>
                : <span className="asmall">{approver ? 'Demo: approved products aren’t shown in the shop yet.' : 'AIStylo checks every product before it goes on sale.'}</span>}
            </p>
            <div className="aactions">
              {!isNew && (start.status !== 'live' || approver) && (
                <button type="button" className="abtn ghost bad" disabled={busy} onClick={async () => {
                  if (!deleting) { setDeleting(true); return }
                  const refusal = await remove({ me, brands }, start.id)
                  if (refusal) { setError(refusal); return }
                  record(`deleted ${start.name || 'an untitled product'}`, brands.find((b) => b.id === start.brandId)!.companyId)
                  navigate('/admin/products')
                }}>{deleting ? 'Yes, delete it' : 'Delete'}</button>
              )}
              {approver && start.status === 'review'
                ? <button type="button" className="abtn ghost" onClick={() => setReturning(true)}>Ask for changes</button>
                : <button type="button" className="abtn ghost" disabled={busy || !d.brandId} title={d.brandId ? undefined : 'Choose a brand first'} onClick={() => void finish('draft')}>Save draft</button>}
              <button className="abtn" disabled={busy}>{approver ? 'Approve' : 'Send for approval'}</button>
            </div>
          </>
        )}
        {error && <p className="aerror" role="alert">{error}</p>}
      </div>
    </form>
  )
}

const bad = (i?: Issue) => (i ? { 'aria-invalid': i.level === 'fix', 'aria-describedby': `${i.field}-issue` } : {})

function Note({ issue }: { issue?: Issue }) {
  return issue ? <span id={`${issue.field}-issue`} className={issue.level === 'fix' ? 'aerror' : 'alook'}>{issue.text}</span> : null
}

function Field({ id, label, issue, wide, children }: { id: string; label: string; issue?: Issue; wide?: boolean; children: ReactNode }) {
  return <div className={`afieldset ${wide ? 'wide' : ''}`}><label htmlFor={id}>{label}</label>{children}<Note issue={issue} /></div>
}

function Cell({ id, label, name, value, text, onChange, onPaste, onFocus, issue }: {
  id: string; label: string; name: string; value: string; text?: boolean; issue?: Issue
  onChange: (v: string) => void; onPaste?: (e: ClipboardEvent) => void; onFocus?: () => void
}) {
  return (
    <td data-label={label}>
      <div className="acell">
        <input id={id} className="afield" aria-label={name} inputMode={text ? undefined : 'decimal'} autoComplete="off"
          value={value} onChange={(e) => onChange(e.target.value)} onPaste={onPaste} onFocus={onFocus} {...bad(issue)} />
        <Note issue={issue} />
      </div>
    </td>
  )
}

const named = <T extends string>(id: T) => ({ id, label: id[0].toUpperCase() + id.slice(1) })

function Chips<T extends string>({ id, legend, all, on, set, most, issue }: {
  id: string; legend: string; all: { id: T; label: string }[]; on: T[]; set: (v: T[]) => void; most?: number; issue?: Issue
}) {
  const full = !!most && on.length >= most
  return (
    <fieldset id={id} tabIndex={-1}>
      <legend>{legend}{most && <span className="asmall"> {on.length} of up to {most}</span>}</legend>
      <div className="achips">
        {all.map((x) => (
          <button key={x.id} type="button" className={`abtn ${on.includes(x.id) ? '' : 'ghost'}`} aria-pressed={on.includes(x.id)}
            disabled={full && !on.includes(x.id)}
            onClick={() => set(on.includes(x.id) ? on.filter((y) => y !== x.id) : [...on, x.id])}>{x.label}</button>
        ))}
      </div>
      <Note issue={issue} />
    </fieldset>
  )
}

const MOST_PHOTOS = 6

function Photos({ d, set, issue }: { d: Draft; set: (c: Partial<Draft>) => void; issue?: Issue }) {
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)

  const add = async (files: FileList | null) => {
    if (!files?.length || busy) return
    setBusy(true)
    const free = MOST_PHOTOS - d.photos.length
    const results = await Promise.allSettled([...files].slice(0, free).map(readPhoto))
    const failed = results.flatMap((r) => (r.status === 'rejected' ? [r.reason instanceof PhotoError ? r.reason.message : 'A photo couldn’t be read.'] : []))
    if (files.length > free) failed.push(`Up to ${MOST_PHOTOS} photos per product; the rest were left out.`)
    set({ photos: [...d.photos, ...results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))] })
    setErrors(failed)
    setBusy(false)
  }

  return (
    <section
      className={`apanel aform aphotos ${over ? 'over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); void add(e.dataTransfer.files) }}
    >
      <h2 className="apanel-title">Photos</h2>
      <p className="asmall">
        Main photo: the whole garment from the front, straight on, plain background. At least {SMALLEST.w} × {SMALLEST.h} pixels.
        Then add other angles, details or someone wearing it.
      </p>
      <div className="aphoto-list">
        {d.photos.map((p, i) => (
          <figure key={p.src.slice(-60) + i}>
            <img src={p.src} alt={i ? `Photo ${i + 1}` : 'Main photo'} />
            <figcaption>
              {i ? <button type="button" className="alink" onClick={() => set({ photos: [p, ...d.photos.filter((x) => x !== p)] })}>Make main</button> : <strong>Main</strong>}
              <button type="button" className="alink" aria-label={`Remove photo ${i + 1}`} onClick={() => set({ photos: d.photos.filter((x) => x !== p) })}>Remove</button>
            </figcaption>
          </figure>
        ))}
        {d.photos.length < MOST_PHOTOS && (
          <label className="aphoto-add">
            <input id="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} className="sr-only"
              onChange={(e) => { void add(e.target.files); e.target.value = '' }} {...bad(issue)} />
            <span>{busy ? 'Preparing…' : d.photos.length ? 'Add photos' : 'Choose photos'}</span>
            <span className="asmall">or drop them here</span>
          </label>
        )}
      </div>
      {d.photos[0]?.warn && <p className="alook">Main photo: {d.photos[0].warn} You can still use it.</p>}
      {errors.map((x) => <p key={x} className="aerror" role="alert">{x}</p>)}
      <Note issue={issue} />
    </section>
  )
}

function Guide({ slot, parts, active }: { slot: Slot; parts: Part[]; active: Part | null }) {
  const piece = catalog.find((p) => p.id === GUIDE[slot])
  if (!piece?.marks) return null
  return (
    <svg viewBox="0 0 400 500" className="aguide-art" role="img" aria-label={`Where to measure: ${listWords(parts.map((p) => PART_LABEL[p].toLowerCase()))}`}>
      <image href={piece.image} width="400" height="500" opacity=".45" />
      {parts.filter((p) => piece.marks![p]).map((p) => {
        const [x1, y1, x2, y2] = piece.marks![p]!
        return (
          <g key={p} className={active && active !== p ? 'dim' : ''}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} />
            <circle cx={x1} cy={y1} r="5" /><circle cx={x2} cy={y2} r="5" />
            <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 10} textAnchor="middle">{PART_LABEL[p]}</text>
          </g>
        )
      })}
    </svg>
  )
}

/** The card as shoppers see it, and what the fit check would tell them. */
function Preview({ d, brand, measured }: { d: Draft; brand: string; measured: boolean }) {
  const advice = useMemo(() => {
    const spec = toSpec(d)
    if (!spec) return null
    const parts = partsOf(d)
    const names = d.rows.map((r) => r.size)
    return SAMPLE_BODIES.map(({ name, cm }) => {
      const inch = d.unit === 'in'
      const v = (p: Part) => (inch ? cm[p] / 2.54 : cm[p])
      const fit = fitSpec({ units: inch ? 'imperial' : 'metric', chest: v('chest'), waist: v('waist'), hips: v('hips'), arm: v('sleeve'), inseam: v('inseam') }, d.slot, spec, names)!
      const size = fit.sizes.find((s) => s.size === fit.closest)!
      const said = size.checks.filter((c) => c.tone !== 'good').map((c) => `${PART_LABEL[c.part].toLowerCase()} ${c.text}`)
      return {
        name: `${name}, about US/Canada ${d.slot === 'bottom' ? usNearest('waist', cm.waist) : usNearest('chest', cm.chest)}`, body: parts.map((p) => `${p === 'sleeve' ? 'arm' : PART_LABEL[p].toLowerCase()} ${Math.round(v(p))}`).join(', '),
        best: fit.best, closest: fit.closest, said: said.join('; '),
      }
    })
  }, [d])

  return (
    <>
      <section className="apanel">
        <h2 className="apanel-title">In the shop</h2>
        <div className="apreview-img">{d.photos[0] ? <img src={d.photos[0].src} alt="" /> : <span className="asmall">Your main photo</span>}</div>
        <p className="apreview-name">{d.name || 'Product name'}</p>
        <p className="asmall">{brand}{d.colorName && `, ${d.colorName.toLowerCase()}`}</p>
        <p>{num(d.price) ? money(num(d.price)!) : '$'}</p>
      </section>
      <section className="apanel follows" tabIndex={0} aria-label="Size advice">
        <h2 className="apanel-title">Size advice</h2>
        {!MEASURED[d.slot] ? <p className="asmall">Size advice covers clothes only.</p>
          : !measured ? <p className="asmall">None: this product has no measurements.</p>
          : !advice ? <p className="asmall">Fill in the measurements to see which size different shoppers would be told to buy.</p>
          : (
            <>
              <p className="asmall">What example shoppers would be told ({d.unit}). If something looks wrong, check the numbers.</p>
              <ul className="aadvice">
                {advice.map((a) => (
                  <li key={a.name}>
                    <div><strong>{a.name}</strong><span className="asmall">{a.body}</span></div>
                    <b className={a.best ? '' : 'none'}>{a.best ?? 'None fit'}</b>
                    {a.said && <span className="asmall said">{a.best ? '' : `Closest is ${a.closest}: `}{a.said}</span>}
                  </li>
                ))}
              </ul>
            </>
          )}
      </section>
    </>
  )
}
