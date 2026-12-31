import { describe, expect, it } from 'vitest'
import { searchProducts, searchTarget } from '@/lib/search'

const find = (q: string) => searchProducts(q)

describe('search', () => {
  it('understands other words for the same thing', () => {
    expect(find('handbag').items.every((p) => p.slot === 'bag')).toBe(true)
    expect(find('jeans')).toMatchObject({ exact: true })
  })
  it('forgives a small typo', () => {
    expect(find('blosue').items.map((p) => p.id)).toEqual(find('blouse').items.map((p) => p.id))
    expect(find('blouse').items.length).toBeGreaterThan(0)
  })
  it('keeps to a price', () => {
    const { items } = find('under $200')
    expect(items.length).toBeGreaterThan(0)
    expect(items.every((p) => p.price <= 200)).toBe(true)
  })
  it('leaves out what was ruled out', () => {
    const all = find('shoes').items.map((p) => p.name)
    const flat = find('shoes no heels').items.map((p) => p.name)
    expect(all.some((n) => /pump/i.test(n))).toBe(true)
    expect(flat.length).toBeGreaterThan(0)
    expect(flat.some((n) => /pump/i.test(n))).toBe(false)
  })
  it('admits when nothing matches', () => {
    expect(find('snorkel').exact).toBe(false)
  })
  it('sends sentences to the stylist and products to the shop', () => {
    expect(searchTarget('Dinner somewhere dark and good')).toMatch(/^\/stylist/)
    expect(searchTarget('leather boots under $300')).toMatch(/^\/shop/)
    expect(searchTarget('  ')).toBe('/shop')
  })
})
