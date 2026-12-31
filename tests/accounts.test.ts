import { expect, it } from 'vitest'
import { catalog } from '@/data/catalog'
import type { User } from '@/lib/auth/provider'

const user = (id: string) => ({ id, name: id, email: `${id}@example.com` }) as User
// A fresh copy each time: the stores remember which account is open.
const open = () => import('@/store')

it('carries a guest’s bag, profile and closet into a new account', async () => {
  const { useAuth, useProfile, useShop } = await open()
  useShop.getState().add(catalog[0], 1, 'M')
  useProfile.getState().set({ chest: 92 })
  useProfile.getState().toggleOwned(catalog[1].id)
  await useAuth.getState().signIn(user('ada'))
  expect(useShop.getState().cart).toHaveLength(1)
  expect(useProfile.getState().profile).toMatchObject({ chest: 92, owned: [catalog[1].id] })
  await useAuth.getState().signOut()
  expect(useShop.getState().cart).toEqual([])
  expect(useProfile.getState().profile).toEqual({ units: 'metric' })
})
it('never shows one account another’s things', async () => {
  const { useAuth, useProfile, useShop } = await open()
  await useAuth.getState().signIn(user('ada'))
  useShop.getState().toggleSave(catalog[0].id)
  useShop.getState().view(catalog[2].id)
  useProfile.getState().toggleOwned(catalog[1].id)
  await useAuth.getState().signIn(user('ben'))
  expect(useShop.getState()).toMatchObject({ saved: [], viewed: [], cart: [], savedLooks: [] })
  expect(useProfile.getState().profile.owned).toBeUndefined()
  await useAuth.getState().signIn(user('ada'))
  expect(useShop.getState().saved).toEqual([catalog[0].id])
  expect(useProfile.getState().profile.owned).toEqual([catalog[1].id])
})
it('takes a piece out of the closet again', async () => {
  const { useProfile } = await open()
  const { toggleOwned } = useProfile.getState()
  toggleOwned('a'); toggleOwned('b'); toggleOwned('a')
  expect(useProfile.getState().profile.owned).toEqual(['b'])
})
it('merges two lines of the bag that become the same size', async () => {
  const { useShop, lineKey } = await open()
  useShop.getState().add(catalog[0], 1, 'M')
  useShop.getState().add(catalog[0], 2, 'L')
  useShop.getState().setSize(lineKey(useShop.getState().cart[0]), 'L')
  expect(useShop.getState().cart).toMatchObject([{ size: 'L', qty: 3 }])
})
