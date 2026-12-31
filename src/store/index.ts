import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { CartLine, ChatMessage, Outfit, Product, StyleProfile } from '@/types'
import type { User } from '@/lib/auth/provider'
import { byId } from '@/data/catalog'
import { nothingFits } from '@/lib/fit'
import { resizes, suggestFor } from '@/lib/sizing'
import type { Order } from '@/lib/orders'

// ── Per-account storage ───────────────────────────────────────────────────
//
// The bag, saved items and style profile belong to whoever is signed in.
// Each is stored under `<name>:<account id>` (or `:guest`), so two people
// sharing a browser never see each other's data. The session is read before
// any store is created, so the first hydration already uses the right key.

const SESSION_KEY = 'aistylo-session'

function readSession(): User | null {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null')?.state?.user ?? null }
  catch { return null }
}

let scope = readSession()?.id ?? 'guest'
/** While switching accounts, the stores are cleared; that must not be saved. */
let writesPaused = false
const scopedKey = (name: string, id = scope) => `${name}:${id}`

const scoped = createJSONStorage(() => ({
  getItem: (name) => {
    try {
      // Data saved before accounts existed belongs to the guest.
      return localStorage.getItem(scopedKey(name))
        ?? (scope === 'guest' ? localStorage.getItem(name) : null)
    } catch { return null }
  },
  setItem: (name, value) => {
    if (writesPaused) return
    try { localStorage.setItem(scopedKey(name), value) } catch { /* full or blocked */ }
  },
  removeItem: (name) => { try { localStorage.removeItem(scopedKey(name)) } catch { /* blocked */ } },
}))

const SHOP_KEY = 'aistylo-shop'
const PROFILE_KEY = 'aistylo-profile'
const ORDERS_KEY = 'aistylo-orders'

/**
 * Identity of a look by its pieces. Engine ids ("look-1") repeat across
 * requests, so they cannot tell two saved looks apart.
 */
export const lookKey = (o: Outfit) => o.items.map((p) => p.id).sort().join('|')

/** A cart line is a product in a size, for one person: the same piece in M and L is two lines. */
export const lineKey = (l: Pick<CartLine, 'product' | 'size' | 'recipient'>) =>
  `${l.product.id}::${l.size ?? ''}${l.recipient ? `::${l.recipient.id}` : ''}`

interface ShopState {
  cart: CartLine[]
  saved: string[]
  savedLooks: Outfit[]
  /** Product pages opened lately, newest first. */
  viewed: string[]
  /**
   * Without a size, a sized product takes the profile's suggestion when there
   * is one (marked `suggested`), otherwise it waits for a choice in the bag.
   */
  add: (p: Product, qty?: number, size?: string) => void
  remove: (key: string) => void
  setQty: (key: string, qty: number) => void
  setSize: (key: string, size: string) => void
  /** Redo the sizes we suggested, for the person whose measurements changed. */
  resuggest: () => void
  clear: () => void
  toggleSave: (id: string) => void
  toggleLook: (o: Outfit) => void
  view: (id: string) => void
  forgetViewed: () => void
  count: () => number
  subtotal: () => number
}

// Bags and orders store whole products. Take the picture from the catalogue
// again on load, so old ones never show outdated art; the price paid stays.
const fresh = (p: Product): Product => {
  const now = byId(p.id)
  return now ? { ...p, image: now.image, marks: now.marks } : p
}
const freshLine = <T extends { product: Product }>(l: T): T => ({ ...l, product: fresh(l.product) })

export const useShop = create<ShopState>()(
  persist(
    (set, get) => ({
      cart: [],
      saved: [],
      savedLooks: [],
      viewed: [],
      add: (p, qty = 1, size) =>
        set((s) => {
          const { profile } = useProfile.getState()
          const suggestion = suggestFor(profile, p)?.size
          const person = personOf(useProfile.getState())
          // Leaving the suggested size selected is taking the suggestion too.
          const next: CartLine = {
            product: p, qty, size: size ?? suggestion, suggested: !!suggestion && (!size || size === suggestion),
            ...(person && { recipient: { id: person.id, name: person.name } }),
          }
          const key = lineKey(next)
          const line = s.cart.find((l) => lineKey(l) === key)
          return line
            ? { cart: s.cart.map((l) => (lineKey(l) === key ? { ...l, qty: l.qty + qty } : l)) }
            : { cart: [...s.cart, next] }
        }),
      remove: (key) => set((s) => ({ cart: s.cart.filter((l) => lineKey(l) !== key) })),
      setQty: (key, qty) =>
        set((s) => ({
          cart: qty <= 0
            ? s.cart.filter((l) => lineKey(l) !== key)
            : s.cart.map((l) => (lineKey(l) === key ? { ...l, qty } : l)),
        })),
      setSize: (key, size) =>
        set((s) => {
          const line = s.cart.find((l) => lineKey(l) === key)
          if (!line) return s
          const moved: CartLine = { ...line, size, suggested: false }
          // Changing to a size already in the bag merges the two lines.
          const twin = s.cart.find((l) => l !== line && lineKey(l) === lineKey(moved))
          return {
            cart: twin
              ? s.cart.filter((l) => l !== line).map((l) => (l === twin ? { ...l, qty: l.qty + line.qty } : l))
              : s.cart.map((l) => (l === line ? moved : l)),
          }
        }),
      resuggest: () =>
        set((s) => {
          const { profile, forId } = useProfile.getState()
          const cart = s.cart.map((l) => {
            if (!l.suggested || (l.recipient?.id ?? null) !== forId) return l
            const size = suggestFor(profile, l.product)?.size
            // Known not to fit: they choose. Nothing known (a number half typed): leave it.
            return size ? { ...l, size } : nothingFits(profile, l.product) ? { ...l, size: undefined } : l
          })
          const seen = new Map<string, CartLine>()
          for (const l of cart) {
            const twin = seen.get(lineKey(l))
            seen.set(lineKey(l), twin ? { ...twin, qty: twin.qty + l.qty } : l)
          }
          return { cart: [...seen.values()] }
        }),
      clear: () => set({ cart: [] }),
      toggleSave: (id) =>
        set((s) => ({
          saved: s.saved.includes(id) ? s.saved.filter((x) => x !== id) : [...s.saved, id],
        })),
      toggleLook: (o) =>
        set((s) => {
          const key = lookKey(o)
          return s.savedLooks.some((l) => lookKey(l) === key)
            ? { savedLooks: s.savedLooks.filter((l) => lookKey(l) !== key) }
            : { savedLooks: [{ ...o, id: `saved-${key}` }, ...s.savedLooks] }
        }),
      view: (id) => set((s) => ({ viewed: [id, ...s.viewed.filter((x) => x !== id)].slice(0, 13) })),
      forgetViewed: () => set({ viewed: [] }),
      count: () => get().cart.reduce((a, l) => a + l.qty, 0),
      subtotal: () => get().cart.reduce((a, l) => a + l.qty * l.product.price, 0),
    }),
    {
      name: SHOP_KEY, storage: scoped,
      merge: (saved, now) => {
        const s = { ...now, ...(saved as Partial<ShopState>) }
        return {
          ...s,
          cart: s.cart.map(freshLine),
          savedLooks: s.savedLooks.map((l) => ({ ...l, items: l.items.map(fresh) })),
        }
      },
    },
  ),
)

// ── Style profile ─────────────────────────────────────────────────────────

/** Someone the shopper buys for, with their own sizes and taste. */
export interface Person { id: string; name: string; profile: StyleProfile; skipped: string[] }

interface ProfileState {
  /**
   * Whoever is being shopped for right now: the shopper, or one of `people`.
   * Everything that sizes or styles reads this, so it is right for both.
   */
  profile: StyleProfile
  /** The person being shopped for; null for the shopper. */
  forId: string | null
  people: Person[]
  /** The shopper's own profile, kept aside while they shop for someone else. */
  me: Pick<Person, 'profile' | 'skipped'> | null
  /** Questions the shopper explicitly skipped; never asked again this session. */
  skipped: string[]
  set: (patch: Partial<StyleProfile>) => void
  skip: (questionId: string) => void
  /** Put a piece in the closet, or take it out. */
  toggleOwned: (id: string) => void
  shopFor: (id: string | null) => void
  /** Add someone and start shopping for them. */
  addPerson: (name: string, about: Partial<StyleProfile>) => void
  removePerson: (id: string) => void
  reset: () => void
}

const EMPTY_PROFILE: StyleProfile = { units: 'metric' }
const NOBODY_ELSE = { forId: null, people: [], me: null }

/** The person being shopped for, or null for the shopper. */
export const personOf = (s: Pick<ProfileState, 'forId' | 'people'>): Person | null =>
  (s.forId && s.people.find((p) => p.id === s.forId)) || null
export const usePerson = () => useProfile(personOf)

/** The profile of whoever a bag line is for, whether or not they are being shopped for now. */
export const profileOf = (s: Pick<ProfileState, 'forId' | 'people' | 'me' | 'profile'>, id?: string): StyleProfile =>
  (id ?? null) === s.forId ? s.profile
    : (id ? s.people.find((p) => p.id === id)?.profile : s.me?.profile) ?? EMPTY_PROFILE

export const useProfile = create<ProfileState>()(
  persist(
    (set, get) => ({
      profile: EMPTY_PROFILE,
      skipped: [],
      ...NOBODY_ELSE,
      set: (patch) => {
        const now = new Date().toISOString()
        // The date moves only for news about the body, so liking a colour
        // never makes old measurements look recent.
        set((s) => ({
          profile: { ...s.profile, sizedAt: s.profile.sizedAt ?? s.profile.updatedAt, ...(resizes(patch) && { sizedAt: now }), ...patch, updatedAt: now },
        }))
        if (resizes(patch) || 'fit' in patch) useShop.getState().resuggest()
      },
      skip: (id) => set((s) => (s.skipped.includes(id) ? s : { skipped: [...s.skipped, id] })),
      toggleOwned: (id) =>
        set((s) => {
          const owned = s.profile.owned ?? []
          return { profile: { ...s.profile, owned: owned.includes(id) ? owned.filter((x) => x !== id) : [...owned, id] } }
        }),
      shopFor: (id) => {
        const s = get()
        if (id === s.forId || (id && !s.people.some((p) => p.id === id))) return
        const open = { profile: s.profile, skipped: s.skipped }
        const people = s.people.map((p) => (p.id === s.forId ? { ...p, ...open } : p))
        const me = s.forId ? s.me : open
        const next = (id ? people.find((p) => p.id === id) : me) ?? { profile: EMPTY_PROFILE, skipped: [] }
        set({ people, forId: id, me: id ? me : null, profile: next.profile, skipped: next.skipped })
        // Looks on screen were chosen and sized for somebody else.
        useChat.getState().reset()
      },
      addPerson: (name, about) => {
        const id = Math.random().toString(36).slice(2, 10)
        const now = new Date().toISOString()
        set((s) => ({
          people: [...s.people, { id, name, skipped: [], profile: { units: s.profile.units, ...about, sizedAt: now, updatedAt: now } }],
        }))
        get().shopFor(id)
      },
      removePerson: (id) => {
        if (get().forId === id) get().shopFor(null)
        set((s) => ({ people: s.people.filter((p) => p.id !== id) }))
      },
      reset: () => set({ profile: EMPTY_PROFILE, skipped: [] }),
    }),
    { name: PROFILE_KEY, storage: scoped },
  ),
)

interface ChatState {
  messages: ChatMessage[]
  busy: boolean
  push: (m: ChatMessage) => void
  update: (id: string, patch: Partial<ChatMessage>) => void
  setBusy: (b: boolean) => void
  reset: () => void
}

export const useChat = create<ChatState>((set) => ({
  messages: [],
  busy: false,
  push: (m) => set((s) => ({ messages: [...s.messages, m] })),
  update: (id, patch) =>
    set((s) => ({ messages: s.messages.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
  setBusy: (busy) => set({ busy }),
  reset: () => set({ messages: [], busy: false }),
}))

// ── Orders ────────────────────────────────────────────────────────────────

interface OrdersState {
  /** Newest first. */
  orders: Order[]
  record: (o: Order) => void
}

/**
 * Orders the shopper has placed. With a real backend this becomes a cache of
 * the server's list; in local mode it is the list.
 */
export const useOrders = create<OrdersState>()(
  persist(
    (set) => ({
      orders: [],
      record: (o) => set((s) => ({ orders: [o, ...s.orders.filter((x) => x.id !== o.id)] })),
    }),
    {
      name: ORDERS_KEY, storage: scoped,
      merge: (saved, now) => {
        const s = { ...now, ...(saved as Partial<OrdersState>) }
        return { ...s, orders: s.orders.map((o) => ({ ...o, lines: o.lines.map(freshLine) })) }
      },
    },
  ),
)

// ── Session ───────────────────────────────────────────────────────────────

interface AuthState {
  user: User | null
  signIn: (user: User) => Promise<void>
  signOut: () => Promise<void>
}

/**
 * Point every per-account store at another account's data.
 *
 * Signing in from a guest session carries the guest's bag and profile into
 * the account when the account has none yet — the shopper should not lose
 * what they just did — and then clears the guest copy, so the next person
 * on this device starts clean.
 */
async function switchScope(next: string) {
  const prev = scope
  if (prev === next) return
  for (const name of [SHOP_KEY, PROFILE_KEY, ORDERS_KEY]) {
    try {
      const guest = localStorage.getItem(scopedKey(name, 'guest')) ?? localStorage.getItem(name)
      if (prev === 'guest' && guest && !localStorage.getItem(scopedKey(name, next))) {
        localStorage.setItem(scopedKey(name, next), guest)
      }
      if (prev === 'guest') { localStorage.removeItem(scopedKey(name, 'guest')); localStorage.removeItem(name) }
    } catch { /* storage blocked: nothing to carry */ }
  }

  // Clear what is on screen first: rehydrating from an empty key would
  // otherwise leave the previous account's data showing. The clear itself
  // must not be saved, or it would overwrite one account or the other.
  writesPaused = true
  scope = next
  useShop.setState({ cart: [], saved: [], savedLooks: [], viewed: [] })
  useProfile.setState({ profile: EMPTY_PROFILE, skipped: [], ...NOBODY_ELSE })
  useOrders.setState({ orders: [] })
  writesPaused = false
  await Promise.all([
    useShop.persist.rehydrate(), useProfile.persist.rehydrate(), useOrders.persist.rehydrate(),
  ])
  useChat.getState().reset()
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      // The saved session replaces this at once. Pages built ahead of time are
      // built signed out, so the starting point has to be signed out too.
      user: null,
      signIn: async (user) => {
        await switchScope(user.id)
        set({ user })
      },
      signOut: async () => {
        await switchScope('guest')
        set({ user: null })
      },
    }),
    { name: SESSION_KEY, partialize: (s) => ({ user: s.user }) },
  ),
)
