import { catalog } from '@/data/catalog'
import type { Product, Slot } from '@/types'

/**
 * Keyword search over the catalogue, for shoppers who know what they want.
 *
 * Every word has to match somewhere on the product. When nothing matches them
 * all, the closest pieces come back marked `exact: false`, so the page can say
 * so rather than pretend.
 */

/** Words shoppers use for a category that may not be in the product's name. */
const SLOT_WORDS: Record<Slot, string> = {
  top: 'top', bottom: 'bottom', dress: 'dress', outerwear: 'outerwear layer',
  shoes: 'shoe footwear', bag: 'bag handbag purse', accessory: 'accessory',
}

/** Everyday names for the brands' colour names. */
const COLOUR_WORDS: Record<string, string> = {
  'Bone': 'white cream ivory beige', 'Ink': 'navy blue dark', 'Optic White': 'white',
  'Camel': 'tan brown beige', 'Navy': 'blue dark', 'Espresso': 'brown dark', 'Charcoal': 'grey gray dark',
  'Mid Indigo': 'blue', 'Sage': 'green', 'Sand': 'beige cream', 'Oxblood': 'red burgundy wine dark',
  'Chalk': 'white cream', 'Chocolate': 'brown dark', 'Stone': 'beige tan', 'Fog': 'grey gray',
  'Walnut': 'brown dark', 'Off-White': 'white cream', 'Cognac': 'brown tan', 'Rust': 'orange red brown',
  'Gold': 'yellow', 'Tortoise': 'brown', 'Black': 'dark',
}

const SYNONYMS: Record<string, string[]> = {
  pant: ['trouser', 'denim'], trouser: ['pant', 'denim'], slack: ['trouser', 'pant'], jean: ['denim'],
  sweater: ['merino', 'cardigan', 'turtleneck'], jumper: ['merino', 'cardigan', 'turtleneck'], pullover: ['merino', 'turtleneck'],
  knitwear: ['knit', 'merino', 'cardigan'], coat: ['trench'], tshirt: ['tee'], shirt: ['blouse'], gown: ['dress'],
  heel: ['pump'], stiletto: ['pump'], trainer: ['sneaker'], jewellery: ['jewelry'],
  sunny: ['sunglass'], shade: ['sunglass'], glass: ['sunglass'], scarve: ['scarf'],
  office: ['work'], party: ['evening'], fall: ['autumn'], vacation: ['travel'], holiday: ['travel'],
}

const IGNORED = new Set([
  'a', 'an', 'the', 'for', 'and', 'or', 'with', 'in', 'of', 'to', 'my', 'me', 'i', 'want', 'need', 'some',
  'something', 'outfit', 'clothes', 'piece',
])

const words = (s: string) => s.toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/\bt[- ]shirt/g, 'tshirt').replace(/['’]/g, '')
  .split(/[^a-z0-9]+/).filter(Boolean)
  .map((w) => w.replace(/sses$/, 'ss').replace(/ies$/, 'y').replace(/([^s])s$/, '$1'))

/** Each field's words, and how much a match there says about what was meant. */
const fieldsOf = (p: Product): [string[], number][] => [
  [words(p.name), 10],
  [words(SLOT_WORDS[p.slot]), 7],
  [words(p.colorName), 7],
  [words(COLOUR_WORDS[p.colorName] ?? ''), 5],
  [words(p.brand), 6],
  [words(`${p.material} ${p.tags.join(' ')}`), 4],
  [words([...p.occasions, ...p.seasons].join(' ')), 3],
  [words(p.description), 1],
]
const index = catalog.map((p) => ({ p, fields: fieldsOf(p) }))
const vocabulary = new Set(index.flatMap((x) => x.fields.flatMap(([w]) => w)))

/** True when one slip of the finger turns `a` into `b`. */
function nearly(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  const [x, y] = [a.slice(i), b.slice(i)]
  return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1)
    || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2))
}

const known = (w: string) => vocabulary.has(w) || w in SYNONYMS
  || (w.length > 3 && [...vocabulary].some((v) => v.startsWith(w)))

function correct(w: string): string {
  if (w.length < 4 || known(w)) return w
  return [...vocabulary, ...Object.keys(SYNONYMS)].find((v) => v.length > 3 && nearly(w, v)) ?? w
}

/** How well one word matches one product; 0 when it does not. */
function wordScore(w: string, fields: [string[], number][]): number {
  let best = 0
  for (const [list, weight] of fields) {
    if (list.includes(w)) best = Math.max(best, weight)
    // "embroid" should find "embroidered", but "tan" must not find "tank".
    else if (w.length > 3 && list.some((x) => x.startsWith(w))) best = Math.max(best, weight * 0.6)
  }
  return best
}
const termScore = (w: string, fields: [string[], number][]) =>
  Math.max(wordScore(w, fields), ...(SYNONYMS[w] ?? []).map((s) => wordScore(s, fields) * 0.8))

export interface SearchResult {
  /** Best match first. */
  items: Product[]
  /** False when these are only the closest pieces, not true matches. */
  exact: boolean
}

const UNDER = /\b(?:under|below|less than|up to|max)\s*[$€£]?\s*(\d+)/gi
const OVER = /\b(?:over|above|more than|from)\s*[$€£]?\s*(\d+)/gi

export function searchProducts(query: string): SearchResult {
  let text = query.toLowerCase().replace(/(\d),(\d{3})/g, '$1$2')
  let min = 0, max = Infinity
  text = text
    .replace(UNDER, (_, n) => { max = Number(n); return ' ' })
    .replace(OVER, (_, n) => { min = Number(n); return ' ' })
  const unwanted: string[] = []
  text = text.replace(/\b(?:no|not|without)\s+([\w-]+)/g, (_, w) => { unwanted.push(...words(w).map(correct)); return ' ' })

  const terms = words(text).filter((w) => !IGNORED.has(w)).map(correct)
  const priced = (p: Product) => p.price >= min && p.price <= max
  // A description may mention what a piece is not, so it cannot rule one out.
  const wanted = index.filter(({ fields }) => !unwanted.some((w) => termScore(w, fields.slice(0, -1)) > 0))

  if (!terms.length) {
    const asked = max < Infinity || min > 0 || unwanted.length > 0
    const items = asked ? wanted.map((x) => x.p).filter(priced) : []
    return { items, exact: items.length > 0 }
  }

  // Trousers that "sit well over shoes" are not shoes: a description only
  // counts for a word that nothing in the shop is actually called or made of.
  const named = terms.map((t) => index.some((x) => termScore(t, x.fields) > 1))
  const scored = wanted.map(({ p, fields }) => {
    const scores = terms.map((t, i) => termScore(t, named[i] ? fields.slice(0, -1) : fields))
    return { p, hits: scores.filter(Boolean).length, score: scores.reduce((a, b) => a + b, 0) }
  }).filter((x) => x.hits).sort((a, b) => b.hits - a.hits || b.score - a.score)

  const full = scored.filter((x) => x.hits === terms.length)
  const affordable = full.filter((x) => priced(x.p))
  if (affordable.length) return { items: affordable.map((x) => x.p), exact: true }
  // Right kind of piece, wrong price: better to show those than something else.
  if (full.length) return { items: full.map((x) => x.p), exact: false }
  // Close means most of what was asked for, and never just a stray word in a description.
  return { items: scored.filter((x) => priced(x.p) && x.hits * 2 >= terms.length && x.score >= 4).slice(0, 8).map((x) => x.p), exact: false }
}

/** Where a typed search should go: product names to the shop, sentences to the stylist. */
export function searchTarget(query: string): string {
  const q = query.trim()
  if (!q) return '/shop'
  // "Leather boots under $300" is still a product search when boots cost more.
  const plain = q.replace(/(\d),(\d{3})/g, '$1$2').replace(UNDER, ' ').replace(OVER, ' ').trim()
  const sentence = plain.split(/\s+/).length >= 4 && !searchProducts(plain).exact
  return `${sentence ? '/stylist' : '/shop'}?q=${encodeURIComponent(q)}`
}
