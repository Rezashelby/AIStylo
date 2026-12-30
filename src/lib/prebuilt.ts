import { currentSeason } from '@/lib/intent'

/** Settings in the address that change what a page shows from its first moment. */
const PAGE_QUERY = ['q', 'slot', 'occasion', 'brand', 'fits', 'tab', 'items']

/** Looks follow the season and the footer the year; a page built in another is out of date. */
export const buildStamp = () => `${currentSeason()}-${new Date().getFullYear()}`

/**
 * True when the HTML already in `root` is this very page, as a first-time
 * visitor would see it now. React can then take it over; otherwise the page
 * must be drawn afresh.
 */
export function isPrebuilt(root: HTMLElement, { pathname, search, hash }: Location): boolean {
  const query = new URLSearchParams(search)
  return root.dataset.page === (pathname.replace(/\/+$/, '') || '/')
    && root.dataset.built === buildStamp()
    && !hash
    && !PAGE_QUERY.some((k) => query.has(k))
}
