import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { searchTarget } from '@/lib/search'
import './search-form.css'

/** Words go to the shop; a sentence we can't match goes to the stylist. */
export default function SearchForm({ id, className = '' }: { id?: string; className?: string }) {
  const { pathname, search } = useLocation()
  const current = pathname === '/shop' ? new URLSearchParams(search).get('q') ?? '' : ''
  // Keyed by the search on screen, so Back and "Clear" also update the box.
  return <Box key={current} current={current} id={id} className={className} />
}

function Box({ current, id, className }: { current: string; id?: string; className: string }) {
  const [q, setQ] = useState(current)
  const nav = useNavigate()
  return (
    <form role="search" className={`search ${className}`} onSubmit={(e) => { e.preventDefault(); nav(searchTarget(q)) }}>
      <SearchIcon />
      <input
        id={id} type="search" value={q} onChange={(e) => setQ(e.target.value)}
        placeholder="Search" aria-label="Search clothes" enterKeyHint="search" autoComplete="off" maxLength={200}
      />
    </form>
  )
}

export function SearchIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
      <circle cx="11" cy="11" r="6.2" /><path d="m15.8 15.8 4.4 4.4" />
    </svg>
  )
}
