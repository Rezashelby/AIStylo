import { useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { GIFT_MESSAGE_MAX, orders, price, type Address } from '@/lib/orders'
import { COUNTRIES, countryOf, provinceFor, tidyPostal } from '@/lib/regions'
import { CURRENCY, DELIVERY, FREE_SHIPPING_FROM, money, shippingFor, subtotalOf, type DeliveryOption } from '@/lib/pricing'
import { listWords } from '@/lib/fit'
import { needsSize } from '@/lib/sizing'
import { usePage } from '@/lib/usePage'
import { lineKey, useAuth, useOrders, useShop } from '@/store'
import './checkout.css'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

type Field = keyof Address
/** In the order they appear, so the first problem is also the topmost. */
const ALWAYS: Field[] = ['email', 'name', 'country', 'line1', 'city', 'region', 'postcode']
const MESSAGES: Partial<Record<Field, string>> = {
  name: 'Enter the name for delivery.',
  email: 'Enter a full email address — we send the confirmation there.',
  line1: 'Enter the street address.',
  city: 'Enter the city or town.',
  country: 'Choose a country.',
}

/**
 * One-page checkout: contact and address, delivery, review. Guest-first —
 * signing in only prefills — and nothing is charged in demo mode, which the
 * page says before the shopper commits.
 */
export default function Checkout() {
  usePage('Checkout', { hidden: true })
  const cart = useShop((s) => s.cart)
  const clear = useShop((s) => s.clear)
  const user = useAuth((s) => s.user)
  const past = useOrders((s) => s.orders)
  const record = useOrders((s) => s.record)
  const navigate = useNavigate()

  // Prefill from the last order, then the account email.
  const [address, setAddress] = useState<Address>(() => {
    const blank: Address = { name: '', email: '', line1: '', city: '', postcode: '', country: COUNTRIES[0].name }
    // A gift went to somebody else's home; never offer that as their own.
    const last = past.find((o) => !o.gift)?.address
    return { ...blank, ...last, email: last?.email ?? user?.email ?? '' }
  })
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({})
  const [delivery, setDelivery] = useState<DeliveryOption['id']>('standard')
  const [gift, setGift] = useState(() => cart.some((l) => l.recipient))
  const [message, setMessage] = useState('')
  const [hidePrices, setHidePrices] = useState(true)
  const names = [...new Set(cart.map((l) => l.recipient?.name ?? 'you'))]
  const [placing, setPlacing] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const idempotencyKey = useRef(crypto.randomUUID?.() ?? String(Date.now()))
  const formRef = useRef<HTMLFormElement>(null)
  // Summary starts open on wide screens, folded on phones (form first).
  const [summaryOpen] = useState(() => !window.matchMedia('(max-width: 760px)').matches)

  const country = countryOf(address.country)
  const required = ALWAYS.filter((f) => f !== 'region' || country.region)

  const errors = useMemo(() => {
    const c = countryOf(address.country)
    const e: Partial<Record<Field, string>> = {}
    for (const f of ALWAYS) if (MESSAGES[f] && !String(address[f] ?? '').trim()) e[f] = MESSAGES[f]
    if (c.region && !address.region) e.region = `Choose a ${c.region.label.toLowerCase()}.`
    const code = tidyPostal(address.postcode, c.name)
    if (!code || (c.format && !c.format.test(code))) {
      e.postcode = `Enter ${/^[AEIOU]/.test(c.postal) ? 'an' : 'a'} ${c.postal === 'Eircode' || c.postal === 'ZIP code' ? c.postal : c.postal.toLowerCase()}${c.example ? `, like ${c.example}` : ''}.`
    }
    if (address.email && !EMAIL.test(address.email.trim())) e.email = MESSAGES.email
    return e
  }, [address])

  const subtotal = subtotalOf(cart)
  const totals = price({ lines: cart, delivery })

  // Nothing to buy, or sizes still missing: back to the bag.
  if (!placing && (!cart.length || cart.some((l) => needsSize(l.product.slot) && !l.size))) {
    return <Navigate to="/cart" replace />
  }

  const set = (f: Field) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setAddress((a) => ({ ...a, [f]: e.target.value }))
  // Provinces and codes of one country mean nothing in another.
  const setCountry = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setAddress((a) => ({ ...a, country: e.target.value, region: undefined, postcode: '' }))
    setTouched((t) => ({ ...t, region: false, postcode: false }))
  }
  const finishPostal = () => {
    setAddress((a) => {
      const postcode = tidyPostal(a.postcode, a.country)
      const guess = a.country === 'Canada' && country.format?.test(postcode) ? provinceFor(postcode) : undefined
      return { ...a, postcode, region: a.region ?? guess }
    })
    setTouched((t) => ({ ...t, postcode: true }))
  }
  const blur = (f: Field) => () => setTouched((t) => ({ ...t, [f]: true }))
  const err = (f: Field) => (touched[f] ? errors[f] : undefined)

  const place = async (e: React.FormEvent) => {
    e.preventDefault()
    if (Object.keys(errors).length) {
      setTouched(Object.fromEntries(required.map((f) => [f, true])))
      // Take the shopper to the first problem rather than leaving them to look.
      const first = required.find((f) => errors[f])
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
      return
    }
    setPlacing(true); setFailed(null)
    try {
      const order = await orders.place({
        lines: cart,
        address: { ...address, email: address.email.trim(), postcode: tidyPostal(address.postcode, address.country) },
        delivery,
        ...(gift && { gift: { message: message.trim() || undefined, hidePrices } }),
        idempotencyKey: idempotencyKey.current,
      })
      record(order)
      clear()
      navigate(`/orders/${order.id}?placed=1`, { replace: true })
    } catch {
      setFailed('We couldn’t place your order. Nothing was charged — please try again.')
      setPlacing(false)
    }
  }

  const input = (f: Field, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, wide = false) => (
    <label className={`co-field ${wide ? 'wide' : ''} ${err(f) ? 'bad' : ''}`}>
      <span>{label}{!required.includes(f) && <em> (optional)</em>}</span>
      <input
        name={f} value={address[f] ?? ''} onChange={set(f)} onBlur={blur(f)}
        aria-invalid={Boolean(err(f))} aria-describedby={err(f) ? `${f}-err` : undefined}
        {...props}
      />
      {err(f) && <small id={`${f}-err`}>{err(f)}</small>}
    </label>
  )

  return (
    <div className="wrap checkout">
      <header className="co-head">
        <Link to="/cart" className="co-back">← Back to bag</Link>
        <h1>Checkout</h1>
      </header>

      <div className="co-layout">
        <form className="co-form" onSubmit={place} noValidate ref={formRef}>
          <section className="co-step">
            <h2><span>1</span>Contact and delivery address</h2>
            {!user && (
              <p className="co-note">
                Checking out as a guest. <Link to="/signin?next=/checkout">Sign in</Link> to save this order to your account.
              </p>
            )}
            <div className="co-grid">
              {input('email', 'Email', { type: 'email', autoComplete: 'email', inputMode: 'email' }, true)}
              {input('name', gift ? 'Full name of whoever receives it' : 'Full name', { autoComplete: 'name' })}
              {input('phone', 'Phone', { type: 'tel', autoComplete: 'tel', inputMode: 'tel' })}
              <label className="co-field wide">
                <span>Country</span>
                <select name="country" value={address.country} onChange={setCountry} autoComplete="country-name">
                  {COUNTRIES.map((c) => <option key={c.name}>{c.name}</option>)}
                </select>
              </label>
              {input('line1', 'Address', { autoComplete: 'address-line1' }, true)}
              {input('line2', 'Apartment, suite', { autoComplete: 'address-line2' })}
              {input('city', 'City or town', { autoComplete: 'address-level2' })}
              {country.region && (
                <label className={`co-field ${err('region') ? 'bad' : ''}`}>
                  <span>{country.region.label}</span>
                  <select name="region" value={address.region ?? ''} onChange={set('region')} onBlur={blur('region')} autoComplete="address-level1"
                    aria-invalid={Boolean(err('region'))} aria-describedby={err('region') ? 'region-err' : undefined}>
                    <option value="" disabled>Choose…</option>
                    {country.region.options.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                  </select>
                  {err('region') && <small id="region-err">{err('region')}</small>}
                </label>
              )}
              {input('postcode', country.postal, { autoComplete: 'postal-code', autoCapitalize: 'characters', onBlur: finishPostal })}
            </div>
          </section>

          <section className="co-step">
            <h2><span>2</span>Delivery</h2>
            <div className="co-gift">
              <label className="co-check">
                <input type="checkbox" checked={gift} onChange={(e) => setGift(e.target.checked)} />
                <span>This is a gift</span>
              </label>
              {gift && (
                <>
                  <label className="co-field">
                    <span>Message<em> (optional)</em></span>
                    <textarea name="message" rows={3} maxLength={GIFT_MESSAGE_MAX} value={message} onChange={(e) => setMessage(e.target.value)} />
                  </label>
                  <label className="co-check">
                    <input type="checkbox" checked={hidePrices} onChange={(e) => setHidePrices(e.target.checked)} />
                    <span>Leave prices off the packing slip</span>
                  </label>
                  {names.length > 1 && (
                    <p className="co-note">
                      Your bag has pieces for {listWords(names)}, and one order goes to one address.
                      To send something straight to someone, <Link to="/cart">take the rest out of the bag</Link> first.
                    </p>
                  )}
                </>
              )}
            </div>
            <div className="co-options" role="radiogroup" aria-label="Delivery speed">
              {DELIVERY.map((d) => {
                const cost = shippingFor(subtotal, d.id)
                return (
                  <label key={d.id} className={`co-option ${delivery === d.id ? 'on' : ''}`}>
                    <input type="radio" name="delivery" checked={delivery === d.id} onChange={() => setDelivery(d.id)} />
                    <span className="co-option-text">
                      <strong>{d.label}</strong>
                      <span>{d.eta}</span>
                    </span>
                    <span className="co-option-price">{cost ? money(cost) : 'Free'}</span>
                  </label>
                )
              })}
            </div>
            {subtotal < FREE_SHIPPING_FROM && (
              <p className="co-note">Standard delivery is free on orders over {money(FREE_SHIPPING_FROM)}.</p>
            )}
          </section>

          <section className="co-step">
            <h2><span>3</span>Review and place order</h2>
            {orders.demo && (
              <p className="co-demo" role="note">
                <strong>Demo store</strong> — no payment is taken and nothing will be shipped.
                Your order is recorded so you can see it in your order history. Sales tax isn’t added yet.
              </p>
            )}
            {failed && <p className="co-error" role="alert">{failed}</p>}
            <button className="co-place" type="submit" disabled={placing}>
              {placing ? 'Placing your order…' : `Place order · ${money(totals.total)}`}
            </button>
            {address.country !== 'Canada' && (
              <p className="co-fine">You pay in Canadian dollars. Import duty or tax may be charged on delivery.</p>
            )}
            <p className="co-fine">Free returns within 30 days. You'll get a confirmation at {address.email || 'your email'}.</p>
          </section>
        </form>

        <aside className="co-summary">
          <details open={summaryOpen} className="co-summary-box">
            <summary>
              <span>Order summary · {cart.reduce((a, l) => a + l.qty, 0)} items</span>
              <strong>{money(totals.total)}</strong>
            </summary>
            <ul className="co-lines">
              {cart.map((l) => (
                <li key={lineKey(l)}>
                  <span className="co-thumb"><img src={l.product.image} alt="" /><i>{l.qty}</i></span>
                  <span className="co-line-text">
                    <strong>{l.product.name}</strong>
                    <span>{[l.recipient && `For ${l.recipient.name}`, l.size, l.product.colorName].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="price">{money(l.qty * l.product.price)}</span>
                </li>
              ))}
            </ul>
            <dl className="co-totals">
              <div><dt>Subtotal</dt><dd>{money(totals.subtotal)}</dd></div>
              <div><dt>Delivery</dt><dd>{totals.shipping ? money(totals.shipping) : 'Free'}</dd></div>
              <div className="total"><dt>Total ({CURRENCY})</dt><dd>{money(totals.total)}</dd></div>
            </dl>
          </details>
        </aside>
      </div>
    </div>
  )
}
