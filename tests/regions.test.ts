import { expect, it } from 'vitest'
import { cityLine, COUNTRIES, countryOf, provinceFor, tidyPostal } from '@/lib/regions'

it('puts Canada first, then the US', () => {
  expect(COUNTRIES.slice(0, 2).map((c) => c.name)).toEqual(['Canada', 'United States'])
  expect(COUNTRIES[0].region?.options).toHaveLength(13)
  expect(COUNTRIES[1].region?.options).toHaveLength(51)
})
it('checks and tidies postal codes', () => {
  expect(tidyPostal(' k1a0b1 ', 'Canada')).toBe('K1A 0B1')
  expect(tidyPostal('k1a-0b1', 'Canada')).toBe('K1A 0B1')
  const ca = countryOf('Canada').format!, us = countryOf('United States').format!
  expect(['K1A 0B1', 'M5V3L9'].every((c) => ca.test(c))).toBe(true)
  expect(['D1A 0B1', 'K1A 0B', '10001'].some((c) => ca.test(c))).toBe(false)
  expect(us.test('10001') && us.test('10001-1234')).toBe(true)
  expect(us.test('1000')).toBe(false)
})
it('knows the province from the code, and stays quiet when it cannot', () => {
  expect(provinceFor('m5v 3l9')).toBe('ON')
  expect(provinceFor('X0A 0H0')).toBeUndefined()
  expect(provinceFor('')).toBeUndefined()
})
it('writes the city line the local way', () => {
  expect(cityLine({ city: 'Toronto', region: 'ON', postcode: 'M5V 3L9', country: 'Canada' })).toBe('Toronto, ON M5V 3L9')
  expect(cityLine({ city: 'Paris', postcode: '75001', country: 'France' })).toBe('75001 Paris')
})
