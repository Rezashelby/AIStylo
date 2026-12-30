import { create } from 'zustand'
import { catalog } from '@/data/catalog'
import type { Product } from '@/types'
import { can, type Brand, type Member } from './access'
import { check, num, type Draft, type ProductStatus } from './draft'

export type { ProductStatus } from './draft'

/**
 * Products added in the admin.
 *
 * DEMO: kept in this browser (IndexedDB, because photos do not fit in
 * localStorage) and not shown in the shop. The server will store photos as
 * files and apply the same rules as `save`.
 */

export const STATUS: Record<ProductStatus, { label: string; pill: string }> = {
  draft:    { label: 'Draft', pill: 'draft' },
  review:   { label: 'Waiting for approval', pill: 'pending' },
  returned: { label: 'Changes needed', pill: 'refunded' },
  live:     { label: 'Approved', pill: 'live' },
}

function table<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('aistylo-admin', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('products', { keyPath: 'id' })
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('products', mode)
      const request = run(tx.objectStore('products'))
      // Only the finished transaction means it is really stored.
      tx.oncomplete = () => { db.close(); resolve(request.result) }
      tx.onabort = tx.onerror = () => { db.close(); reject(tx.error) }
    }
  })
}

/** Who is acting, and the brands they may work on. */
interface Who { me: Member; brands: Brand[] }

interface ProductsState {
  items: Draft[]
  status: 'loading' | 'ready' | 'failed'
  load: () => Promise<void>
  /** Null when saved, otherwise why not. */
  save: (who: Who, d: Draft, to: ProductStatus) => Promise<string | null>
  remove: (who: Who, id: string) => Promise<string | null>
}

const refused = ({ me, brands }: Who, brandId: string) =>
  can(me, 'products.edit') && brands.some((b) => b.id === brandId) ? null : 'You can’t change products of this brand.'

export const useProducts = create<ProductsState>((set, get) => ({
  items: [],
  status: 'loading',

  load: async () => {
    try {
      const items = await table<Draft[]>('readonly', (s) => s.getAll())
      // Drafts saved before there were tags have none.
      set({ items: items.map((d) => ({ ...d, tags: d.tags ?? [] })).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), status: 'ready' })
    } catch { set({ status: 'failed' }) }
  },

  save: async (who, d, to) => {
    const before = get().items.find((x) => x.id === d.id)
    const no = refused(who, d.brandId) ?? (before ? refused(who, before.brandId) : null)
    if (no) return no
    const deciding = to === 'live' || to === 'returned'
    if (deciding && !can(who.me, 'products.approve')) return 'Only the AIStylo team can approve products.'
    if (to === 'returned' && !d.note.trim()) return 'Say what needs to change.'
    if ((to === 'review' || to === 'live') && check(d).some((i) => i.level === 'fix')) return 'Some details still need fixing.'

    const saved: Draft = {
      ...d, name: d.name.trim(), status: to, note: to === 'returned' ? d.note.trim() : to === 'draft' ? d.note : '',
      updatedAt: new Date().toISOString(), updatedBy: who.me.name,
    }
    try { await table('readwrite', (s) => s.put(saved)) }
    catch { return 'This browser couldn’t save it. It may be out of space or in private mode.' }
    set((s) => ({ items: [saved, ...s.items.filter((x) => x.id !== d.id)] }))
    return null
  },

  remove: async (who, id) => {
    const d = get().items.find((x) => x.id === id)
    if (!d) return null
    const no = refused(who, d.brandId)
    if (no) return no
    if (d.status === 'live' && !can(who.me, 'products.approve')) return 'Only the AIStylo team can delete an approved product.'
    try { await table('readwrite', (s) => s.delete(id)) }
    catch { return 'This browser couldn’t delete it. Try again.' }
    set((s) => ({ items: s.items.filter((x) => x.id !== id) }))
    return null
  },
}))

export const stockOf = (d: Draft) => d.rows.reduce((a, r) => a + (num(r.stock) || 0), 0)

/** A draft in the shape the shop uses, for lists and the preview. */
export const asProduct = (d: Draft, brand: string): Product => ({
  id: d.id, name: d.name || 'Untitled product', brand, price: num(d.price) || 0, slot: d.slot,
  formality: d.formality, seasons: d.seasons, occasions: d.occasions, color: d.color, colorName: d.colorName,
  tags: d.tags, material: d.material, image: d.photos[0]?.src ?? '', description: d.description,
})

/** Products of a brand, including ones still being added. */
export const productCount = ({ id, name }: Pick<Brand, 'id' | 'name'>) =>
  catalog.filter((p) => p.brand === name).length + useProducts.getState().items.filter((d) => d.brandId === id).length
