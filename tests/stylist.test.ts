import { describe, expect, it } from 'vitest'
import { closetLooks, completeLook, owns, relevance, styleRequest, swapPiece, wornWith } from '@/lib/stylist'
import { lookPath, readLook } from '@/lib/share'
import { nothingFits } from '@/lib/fit'
import { catalog } from '@/data/catalog'
import { TAG_GROUPS } from '@/data/tags'
import type { Product, StyleProfile } from '@/types'

const me: StyleProfile = { units: 'metric' }
const ids = (l: Product[]) => l.map((p) => p.id)
const ASKS = ['work', 'dinner date', 'weekend brunch', 'black tie gala', 'a trip to the city']

describe('stylist', () => {
  it('gives the same looks for the same request', () => {
    expect(styleRequest('work', 4, me)).toEqual(styleRequest('work', 4, me))
  })
  it('puts one piece per slot in a look', () => {
    for (const q of ASKS) for (const o of styleRequest(q, 4).outfits) {
      expect(new Set(o.items.map((p) => p.slot)).size).toBe(o.items.length)
    }
  })
  it('leaves out kinds of clothes the shopper avoids', () => {
    const { outfits } = styleRequest('evening', 4, { ...me, avoidSlots: ['dress'] })
    expect(outfits.length).toBeGreaterThan(0)
    expect(outfits.flatMap((o) => o.items).some((p) => p.slot === 'dress')).toBe(false)
  })
  it('never offers something no size of which fits', () => {
    const body: StyleProfile = { ...me, chest: 118, waist: 100, hips: 124 }
    for (const q of ASKS) for (const p of styleRequest(q, 4, body).outfits.flatMap((o) => o.items)) {
      expect(nothingFits(body, p), p.id).toBe(false)
    }
  })
  it('swaps one piece and leaves the rest', () => {
    const look = styleRequest('work', 1).outfits[0]
    const out = look.items[0]
    const next = swapPiece(look, out.id, [out.id])!
    expect(next.items[0].slot).toBe(out.slot)
    expect(next.items[0].id).not.toBe(out.id)
    expect(ids(next.items.slice(1))).toEqual(ids(look.items.slice(1)))
  })
  it('uses every tag a brand can choose', () => {
    const intent = (keywords: string[]) => ({ keywords })
    for (const g of TAG_GROUPS) for (const t of g.tags) {
      const plain = { ...catalog[0], tags: [] }
      const words = t.id.split(/[\s-]+/)
      expect(relevance({ ...plain, tags: [t.id] }, intent(words), 'summer'), t.id)
        .toBeGreaterThan(relevance(plain, intent(words), 'summer'))
    }
  })
})

describe('my closet', () => {
  const plainLooks = styleRequest('work', 4, me).outfits

  it('changes nothing while it is empty', () => {
    expect(styleRequest('work', 4, { ...me, owned: [] }).outfits).toEqual(plainLooks)
  })
  it('brings owned pieces into looks more often', () => {
    const uses = (p: Product, owned?: string[]) => ASKS
      .flatMap((q) => styleRequest(q, 4, { ...me, owned }).outfits)
      .filter((o) => o.items.some((x) => x.id === p.id)).length
    let before = 0, after = 0
    for (const p of catalog) { before += uses(p); after += uses(p, [p.id]) }
    expect(after).toBeGreaterThan(before)
  })
  it('still dresses for the occasion', () => {
    const sporty = catalog.filter((p) => p.formality === 1).map((p) => p.id)
    const formal = styleRequest('black tie gala', 1, { ...me, owned: sporty }).outfits[0]
    expect(formal.items.some((p) => p.formality === 1)).toBe(false)
  })
  it('keeps an owned piece even when our sizes say it would not fit', () => {
    const body: StyleProfile = { ...me, chest: 150, waist: 135, hips: 160 }
    const misfits = catalog.filter((p) => nothingFits(body, p)).map((p) => p.id)
    const worn = (owned?: string[]) => styleRequest('work', 4, { ...body, owned }).outfits.flatMap((o) => ids(o.items)).filter((id) => misfits.includes(id))
    expect(worn()).toEqual([])
    expect(worn(misfits).length).toBeGreaterThan(0)
  })
  it('does not suggest a size for, or sell, something they have', () => {
    const body: StyleProfile = { ...me, chest: 90, waist: 72, hips: 98, shoeSize: 8 }
    const owned = catalog.map((p) => p.id)
    expect(styleRequest('work', 4, { ...body, owned }).outfits.flatMap((o) => o.sizes ?? [])).toEqual([])
    expect(completeLook(catalog[0], 3, { ...body, owned })).toEqual([])
  })
  it('counts only pieces that would be worn together', () => {
    const owned = catalog.map((p) => p.id)
    for (const p of catalog) {
      const w = wornWith(p, { ...me, owned })
      expect(w.some((x) => x.id === p.id || x.slot === p.slot)).toBe(false)
      if (p.slot === 'dress') expect(w.some((x) => x.slot === 'top' || x.slot === 'bottom')).toBe(false)
    }
    expect(wornWith(catalog[0], me)).toEqual([])
  })
  it('builds looks around it, fewest to buy first', () => {
    expect(closetLooks(me)).toEqual([])
    for (const p of catalog) {
      const mine = { ...me, owned: [p.id] }
      for (const o of closetLooks(mine)) expect(o.items.some((x) => owns(mine, x))).toBe(true)
    }
    const mine = { ...me, owned: catalog.filter((_, i) => i % 2).map((p) => p.id) }
    const buy = closetLooks(mine).map((o) => o.items.filter((p) => !owns(mine, p)).length)
    expect(buy.length).toBeGreaterThan(1)
    expect(buy).toEqual([...buy].sort((a, b) => a - b))
  })
  it('is never in a shared link', () => {
    const [look] = styleRequest('work', 1, me).outfits
    const again = readLook(new URLSearchParams(lookPath(look).split('?')[1]))!
    expect(ids(again.look.items)).toEqual(ids(look.items))
    expect(lookPath({ ...look, intent: undefined, sizes: undefined })).toBe(lookPath(look))
    expect([...new URLSearchParams(lookPath(look).split('?')[1]).keys()].filter((k) => !['items', 'for', 't'].includes(k))).toEqual([])
  })
})
