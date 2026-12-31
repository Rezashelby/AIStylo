/**
 * Where we deliver, and how an address is written there.
 *
 * The order is the business priority: Canada, then the US, then Europe. The
 * first country is the default.
 */
export interface Country {
  name: string
  /** What the postal code is called locally. */
  postal: string
  /** Checked only where the format is simple enough to be sure about. */
  format?: RegExp
  example?: string
  /** Province or state; left out where addresses don't use one. */
  region?: { label: string; options: [code: string, name: string][] }
}

const PROVINCES: [string, string][] = [
  ['AB', 'Alberta'], ['BC', 'British Columbia'], ['MB', 'Manitoba'], ['NB', 'New Brunswick'],
  ['NL', 'Newfoundland and Labrador'], ['NT', 'Northwest Territories'], ['NS', 'Nova Scotia'], ['NU', 'Nunavut'],
  ['ON', 'Ontario'], ['PE', 'Prince Edward Island'], ['QC', 'Quebec'], ['SK', 'Saskatchewan'], ['YT', 'Yukon'],
]
const STATES = ('AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|'
  + 'FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|'
  + 'MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|'
  + 'NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|'
  + 'SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming')
  .split('|').map((s): [string, string] => [s.slice(0, 2), s.slice(3)])

export const COUNTRIES: Country[] = [
  {
    name: 'Canada', postal: 'Postal code', example: 'K1A 0B1',
    format: /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] ?\d[ABCEGHJ-NPRSTV-Z]\d$/i,
    region: { label: 'Province or territory', options: PROVINCES },
  },
  {
    name: 'United States', postal: 'ZIP code', example: '10001', format: /^\d{5}(-\d{4})?$/,
    region: { label: 'State', options: STATES },
  },
  { name: 'France', postal: 'Postal code' },
  { name: 'Germany', postal: 'Postal code' },
  { name: 'Ireland', postal: 'Eircode' },
  { name: 'Netherlands', postal: 'Postal code' },
  { name: 'United Kingdom', postal: 'Postcode' },
  { name: 'Australia', postal: 'Postcode' },
]

export const countryOf = (name: string): Country =>
  COUNTRIES.find((c) => c.name === name) ?? { name, postal: 'Postal code' }

/** "k1a0b1" → "K1A 0B1"; other countries are only trimmed. */
export function tidyPostal(code: string, country: string): string {
  const t = code.trim()
  if (country !== 'Canada') return t
  const c = t.replace(/[\s-]/g, '').toUpperCase()
  return c.length === 6 ? `${c.slice(0, 3)} ${c.slice(3)}` : t.toUpperCase()
}

/** The first letter of a Canadian postal code gives the province, except X, which two territories share. */
const BY_LETTER: Record<string, string> = {
  A: 'NL', B: 'NS', C: 'PE', E: 'NB', G: 'QC', H: 'QC', J: 'QC', K: 'ON', L: 'ON', M: 'ON', N: 'ON', P: 'ON',
  R: 'MB', S: 'SK', T: 'AB', V: 'BC', Y: 'YT',
}
export const provinceFor = (code: string): string | undefined => BY_LETTER[code.trim()[0]?.toUpperCase()]

/** The city line of an address, as it is written in that country. */
export function cityLine(a: { city: string; region?: string; postcode: string; country: string }): string {
  if (a.region) return `${a.city}, ${a.region} ${a.postcode}`
  return a.country === 'France' || a.country === 'Germany' || a.country === 'Netherlands' ? `${a.postcode} ${a.city}` : `${a.city} ${a.postcode}`
}
