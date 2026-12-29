import { byId } from '@/data/catalog'
import { describeLook, TITLES } from '@/lib/stylist'
import type { Occasion, Outfit, StyleProfile } from '@/types'

/**
 * Links to a look: `/look?items=a,b,c&for=evening&t=2`.
 *
 * Only product ids, an occasion and the number of one of our own titles go in,
 * never free text, so nobody can put their words on our page. Nothing about
 * the person sharing (sizes, measurements, request) is included.
 */
export function lookPath(o: Outfit): string {
  const t = TITLES[o.occasion].indexOf(o.title)
  // Ids are plain slugs, so the commas can stay readable.
  return `/look?items=${o.items.map((p) => encodeURIComponent(p.id)).join(',')}&for=${o.occasion}${t >= 0 ? `&t=${t}` : ''}`
}

export interface SharedLook {
  look: Outfit
  /** Pieces in the link that we no longer sell. */
  missing: number
}

export function readLook(params: URLSearchParams, profile?: StyleProfile): SharedLook | null {
  const ids = [...new Set((params.get('items') ?? '').split(',').filter(Boolean))].slice(0, 7)
  const items = ids.flatMap((id) => byId(id) ?? [])
    // A look has one piece per slot; ignore extras from an edited link.
    .filter((p, i, all) => all.findIndex((x) => x.slot === p.slot) === i)
  if (items.length < 2) return null

  const asked = params.get('for') ?? ''
  const occasion: Occasion = Object.prototype.hasOwnProperty.call(TITLES, asked) ? (asked as Occasion) : 'weekend'
  const title = TITLES[occasion][Number(params.get('t') ?? 0)] ?? TITLES[occasion][0]
  return {
    look: describeLook(items, occasion, title, profile),
    missing: ids.filter((id) => !byId(id)).length,
  }
}
