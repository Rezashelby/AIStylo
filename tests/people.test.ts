import { describe, expect, it, vi } from 'vitest'
import { catalog } from '@/data/catalog'
import { soundsLikeGift } from '@/lib/gift'
import { nextQuestions } from '@/lib/profileGaps'
import { sizesMayBeOld, suggestFor, USUAL_SIZES } from '@/lib/sizing'
import { LocalOrderProvider } from '@/lib/orders'
import type { User } from '@/lib/auth/provider'
import type { StyleProfile } from '@/types'

const open = () => import('@/store')
const top = catalog.find((p) => p.id === 'maison-verre-silk-charmeuse-blouse')!
const days = (n: number) => vi.setSystemTime(Date.now() + n * 24 * 60 * 60 * 1000)

describe('buying for someone else', () => {
  it('keeps both people’s sizes, taste and closet apart', async () => {
    const { useProfile, personOf } = await open()
    const s = () => useProfile.getState()
    s().set({ chest: 90, lovedColors: ['navy'] }); s().toggleOwned('a')
    s().addPerson('Mum', { usualSize: 'L' })
    expect(personOf(s())?.name).toBe('Mum')
    expect(s().profile).toMatchObject({ usualSize: 'L' })
    expect(s().profile.chest ?? s().profile.lovedColors ?? s().profile.owned).toBeUndefined()
    s().set({ avoidColors: ['red'] })
    const mum = s().forId!
    s().shopFor(null)
    expect(s().profile).toMatchObject({ chest: 90, lovedColors: ['navy'], owned: ['a'] })
    expect(s().profile.avoidColors).toBeUndefined()
    s().shopFor(mum)
    expect(s().profile).toMatchObject({ usualSize: 'L', avoidColors: ['red'] })
    s().removePerson(mum)
    expect(s()).toMatchObject({ forId: null, people: [], profile: { chest: 90 } })
  })
  it('keeps the same piece for two people as two lines, each in their own size', async () => {
    const { useProfile, useShop, profileOf } = await open()
    useProfile.getState().set({ chest: 88 })
    useShop.getState().add(top)
    useProfile.getState().addPerson('Mum', { usualSize: 'XL', shoeSize: 39 })
    useShop.getState().add(top); useShop.getState().add(top)
    const [mine, hers] = useShop.getState().cart
    expect(mine.recipient).toBeUndefined()
    expect(hers).toMatchObject({ qty: 2, size: 'XL', recipient: { name: 'Mum' } })
    useProfile.getState().shopFor(null)
    expect(profileOf(useProfile.getState(), hers.recipient!.id).shoeSize).toBe(39)
    expect(profileOf(useProfile.getState()).chest).toBe(88)
  })
  it('never carries people from one account to another', async () => {
    const { useAuth, useProfile } = await open()
    await useAuth.getState().signIn({ id: 'ada', email: 'ada@example.com' } as User)
    useProfile.getState().addPerson('Mum', {})
    await useAuth.getState().signOut()
    expect(useProfile.getState()).toMatchObject({ forId: null, people: [], me: null })
    await useAuth.getState().signIn({ id: 'ada', email: 'ada@example.com' } as User)
    expect(useProfile.getState().people).toHaveLength(1)
  })
  it('treats a usual size as an estimate, and measurements as better', () => {
    expect(USUAL_SIZES.length).toBeGreaterThan(4)
    expect(suggestFor({ units: 'metric', usualSize: 'L' }, top)).toMatchObject({ size: 'L', confidence: 'low' })
    expect(suggestFor({ units: 'metric', usualSize: 'XL', chest: 88 }, top)?.size).not.toBe('XL')
  })
  it('never asks a gift giver for body measurements', () => {
    const asked = nextQuestions({ units: 'metric' }, undefined, 10, 'Mum')
    expect(asked[0].field).toBe('usualSize')
    expect(asked.some((q) => ['weight', 'height', 'chest', 'waist', 'bodyShape'].includes(q.field))).toBe(false)
  })
  it('notices a gift, but not somebody else’s event', () => {
    expect(['a gift for my boss', 'something nice for my sister', 'birthday present under $100'].every(soundsLikeGift)).toBe(true)
    expect(['a dress for my sister’s wedding', "for my friend's birthday dinner", 'work', undefined].some(soundsLikeGift)).toBe(false)
  })
  it('records the gift message with the order', async () => {
    const order = await new LocalOrderProvider().place({
      lines: [{ product: top, qty: 1, size: 'M' }], delivery: 'standard', idempotencyKey: 'k',
      address: { name: 'Mum', email: 'a@example.com', line1: '1 St', city: 'Toronto', region: 'ON', postcode: 'M5V 3L9', country: 'Canada' },
      gift: { message: 'Happy birthday', hidePrices: true },
    })
    expect(order.gift).toEqual({ message: 'Happy birthday', hidePrices: true })
  })
})

describe('asking whether a size is still right', () => {
  const s = async () => (await open()).useProfile
  it('asks after six months, and not before', async () => {
    const p = await s()
    p.getState().set({ chest: 92 })
    days(170); expect(sizesMayBeOld(p.getState().profile)).toBe(false)
    days(20); expect(sizesMayBeOld(p.getState().profile)).toBe(true)
  })
  it('is not fooled by other changes to the profile', async () => {
    const p = await s()
    p.getState().set({ chest: 92 })
    days(190)
    p.getState().set({ lovedColors: ['navy'] })
    p.getState().set({ units: 'imperial', chest: 36.2 })
    expect(sizesMayBeOld(p.getState().profile)).toBe(true)
  })
  it('stays quiet once confirmed or updated, and for two weeks after “later”', async () => {
    const p = await s()
    const old = () => sizesMayBeOld(p.getState().profile)
    p.getState().set({ chest: 92 }); days(190)
    p.getState().set({ sizeAskedAt: new Date().toISOString() }); expect(old()).toBe(false)
    days(16); expect(old()).toBe(true)
    p.getState().set({ sizedAt: new Date().toISOString() }); expect(old()).toBe(false)
    days(190); expect(old()).toBe(true)
    p.getState().set({ chest: 96 }); expect(old()).toBe(false)
  })
  it('has nothing to ask when only feet, height or taste are known', () => {
    const p: StyleProfile = { units: 'metric', height: 170, shoeSize: 8, fit: 'true' }
    expect(sizesMayBeOld(p)).toBe(false)
  })
  it('counts profiles saved before dates were kept', () => {
    expect(sizesMayBeOld({ units: 'metric', chest: 92, updatedAt: '2026-01-01T00:00:00Z' })).toBe(true)
    expect(sizesMayBeOld({ units: 'metric', chest: 92, updatedAt: '2026-10-01T00:00:00Z' })).toBe(false)
  })
  it('updates sizes we suggested in the bag, but not ones they chose', async () => {
    const { useProfile, useShop } = await open()
    useProfile.getState().set({ chest: 86 })
    const before = suggestFor(useProfile.getState().profile, top)!.size
    useShop.getState().add(top)
    useShop.getState().add(top, 1, 'XXL')
    useProfile.getState().addPerson('Mum', { chest: 86 })
    useShop.getState().add(top)
    useProfile.getState().shopFor(null)
    useProfile.getState().set({ chest: 102 })
    const after = suggestFor(useProfile.getState().profile, top)!.size
    expect(after).not.toBe(before)
    expect(useShop.getState().cart.map((l) => l.size)).toEqual([after, 'XXL', before])
  })
  it('asks for a choice when the suggested piece no longer comes in a size that fits', async () => {
    const { useProfile, useShop } = await open()
    useProfile.getState().set({ chest: 90 })
    useShop.getState().add(top)
    const kept = useShop.getState().cart[0].size
    useProfile.getState().set({ chest: 9 }) // half typed
    expect(useShop.getState().cart[0].size).toBe(kept)
    useProfile.getState().set({ chest: 165 })
    expect(useShop.getState().cart[0].size).toBeUndefined()
  })
})
