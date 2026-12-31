/**
 * Women's US and Canadian sizes. Both countries use the same numbers, though
 * every brand cuts a little differently, so these are only a general guide.
 *
 * Letters are no help for converting: one shop's S is a 4, another's an 8.
 * Go by the body instead. Clothing follows the Lands' End women's chart
 * (middle of each range), shoes the Zappos women's conversion table.
 */

const IN = 2.54

/** Size, bust and waist in inches. */
const CLOTHES: [string, number, number][] = [
  ['0', 32, 26], ['2', 33, 27], ['4', 34, 28], ['6', 35, 29], ['8', 36, 30], ['10', 37, 31],
  ['12', 38.5, 32.5], ['14', 40, 34], ['16', 42, 35.75], ['18', 44, 37.75], ['20', 46, 39.75],
]
const at = (measure: 'chest' | 'waist') => (measure === 'chest' ? 1 : 2)

/** The numbers whose body falls in a range of cm: "8–10", "14", or "" for none. */
export function usRange(measure: 'chest' | 'waist', from: number, to: number): string {
  const hit = CLOTHES.filter((r) => r[at(measure)] * IN >= from && r[at(measure)] * IN < to).map((r) => r[0])
  return hit.length > 1 ? `${hit[0]}–${hit[hit.length - 1]}` : hit[0] ?? ''
}

/** The number nearest to one body, in cm. */
export const usNearest = (measure: 'chest' | 'waist', cm: number): string =>
  CLOTHES.reduce((a, b) => (Math.abs(b[at(measure)] * IN - cm) < Math.abs(a[at(measure)] * IN - cm) ? b : a))[0]

export const SHOES: { us: string; eu: string; cm: number }[] = [
  ['5', '35–36', 21.6], ['5.5', '36', 22.2], ['6', '36–37', 22.5], ['6.5', '37', 23], ['7', '37–38', 23.5],
  ['7.5', '38', 23.8], ['8', '38–39', 24.1], ['8.5', '39', 24.6], ['9', '39–40', 25.1], ['9.5', '40', 25.4],
  ['10', '40–41', 25.9], ['10.5', '41', 26.2], ['11', '41–42', 26.7], ['11.5', '42', 27.1], ['12', '42–43', 27.6],
].map(([us, eu, cm]) => ({ us, eu, cm }) as { us: string; eu: string; cm: number })
