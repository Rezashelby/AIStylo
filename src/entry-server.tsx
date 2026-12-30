import React from 'react'
import { StaticRouter } from 'react-router-dom/server'
import App from './App'
import { catalog } from '@/data/catalog'
import { buildStamp } from '@/lib/prebuilt'
import { serverPage } from '@/lib/usePage'

/**
 * Pages built ahead of time, and the source file each one's code starts from.
 * Personal pages (bag, profile, orders) and Style Shuffle, which is in a
 * random order, are different for everyone and are left out.
 */
export const pages: { path: string; source?: string }[] = [
  { path: '/' },
  { path: '/shop', source: 'src/pages/Shop.tsx' },
  { path: '/stylist', source: 'src/pages/Stylist.tsx' },
  { path: '/lookbook', source: 'src/pages/Lookbook.tsx' },
  ...catalog.map((p) => ({ path: `/product/${p.id}`, source: 'src/pages/Product.tsx' })),
]

export const stamp = buildStamp()

/** One page, as a first-time visitor gets it. */
export const pageAt = (path: string) => (
  <React.StrictMode>
    <StaticRouter location={path}><App /></StaticRouter>
  </React.StrictMode>
)

export { serverPage }
