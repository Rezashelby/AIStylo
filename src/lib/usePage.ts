import { useEffect } from 'react'

const DESCRIPTION = 'Say where you’re going and get whole outfits, in sizes checked against your measurements.'

/** What the page being built ahead of time asked for (`entry-server.tsx`). */
export const serverPage = { title: '', description: '' }

const meta = (name: string) => {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.name = name
    document.head.append(el)
  }
  return el
}

/**
 * The page's own title and description. `hidden` keeps personal and one-off
 * pages (bag, orders, search results) out of search engines.
 */
export function usePage(title: string, { description = DESCRIPTION, hidden = false } = {}) {
  const full = title.includes('AIStylo') ? title : `${title} | AIStylo`
  if (import.meta.env.SSR) Object.assign(serverPage, { title: full, description })
  useEffect(() => {
    document.title = full
    meta('description').content = description
    meta('robots').content = hidden ? 'noindex' : 'index, follow'
  }, [full, description, hidden])
}
