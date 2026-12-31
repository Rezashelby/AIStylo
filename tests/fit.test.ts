import { describe, expect, it } from 'vitest'
import { fitSpec, nothingFits, checkFit } from '@/lib/fit'
import { shoeSystem, sizeOptions, suggestFor, suggestSize } from '@/lib/sizing'
import { SHOES, usNearest, usRange } from '@/data/us-sizes'
import { catalog } from '@/data/catalog'
import type { GarmentSpec } from '@/data/garments'
import type { StyleProfile } from '@/types'

const top: GarmentSpec = { parts: { chest: { cm: [90, 96, 102], room: 8 }, sleeve: { cm: [58, 60, 62], room: 0 } } }
const fit = (p: Partial<StyleProfile>) => fitSpec({ units: 'metric', ...p }, 'top', top, ['S', 'M', 'L'])

describe('fit check', () => {
  it('picks the size whose room matches the design', () => {
    expect(fit({ chest: 88, arm: 60 })?.best).toBe('M')
  })
  it('says no size fits instead of guessing', () => {
    const r = fit({ chest: 130 })!
    expect(r.best).toBeNull()
    expect(r.closest).toBe('L')
  })
  it('gives no answer without the measurement that decides the size', () => {
    expect(fit({ arm: 60 })).toBeNull()
    expect(fit({ chest: 8 })).toBeNull()
  })
  it('names the parts it could not check', () => {
    expect(fit({ chest: 88 })?.unchecked).toEqual(['sleeve'])
  })
  it('answers the same in inches and centimetres', () => {
    expect(fit({ units: 'imperial', chest: 88 / 2.54, arm: 60 / 2.54 })?.best).toBe('M')
  })
  it('sizes up for someone who likes clothes looser', () => {
    expect(fit({ chest: 88, fit: 'relaxed' })?.best).toBe('L')
  })
  it('never suggests a size for a piece it says does not fit', () => {
    for (const chest of [70, 85, 100, 125, 150]) for (const p of catalog) {
      const me: StyleProfile = { units: 'metric', chest, waist: chest - 18, hips: chest + 6 }
      if (nothingFits(me, p)) expect(suggestFor(me, p), p.id).toBeNull()
      else if (checkFit(me, p)) expect(suggestFor(me, p)?.size, p.id).toBe(checkFit(me, p)!.best)
    }
  })
})

describe('sizes', () => {
  it('tells US and Canadian shoe sizes from EU ones by the number', () => {
    expect(shoeSystem({ units: 'metric' })).toBe('US')
    expect(shoeSystem({ units: 'metric', shoeSize: 8.5 })).toBe('US')
    expect(shoeSystem({ units: 'imperial', shoeSize: 39 })).toBe('EU')
    expect(sizeOptions('shoes')?.[0]).toBe('US 5')
    expect(sizeOptions('shoes', 'EU')).toContain('EU 39')
    expect(sizeOptions('bag')).toBeNull()
  })
  it('lists shoes from small to large in every system', () => {
    SHOES.slice(1).forEach((s, i) => {
      expect(Number(s.us)).toBeGreaterThan(Number(SHOES[i].us))
      expect(s.cm).toBeGreaterThan(SHOES[i].cm)
    })
  })
  it('gets US clothing sizes from the body', () => {
    expect(usNearest('chest', 36 * 2.54)).toBe('8')
    expect(usRange('chest', 90, 95)).toBe('8–10')
    expect(usRange('chest', 200, 210)).toBe('')
  })
  it('marks a guess from height and weight as low confidence', () => {
    expect(suggestSize({ units: 'metric', height: 170, weight: 65 }, 'top')?.confidence).toBe('low')
    expect(suggestSize({ units: 'metric' }, 'top')).toBeNull()
  })
})
