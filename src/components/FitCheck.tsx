import { Link } from 'react-router-dom'
import { SAMPLE_MEASUREMENTS } from '@/data/garments'
import { listWords, MEASUREMENT_NAME, type FitResult } from '@/lib/fit'
import { usePerson } from '@/store'
import './fit-check.css'

const MARK = { good: '✓', note: '!', bad: '✕' }
const TONE = { good: 'Good', note: 'Worth knowing', bad: 'Problem' }

/** How the chosen size would fit, part by part, including when it would not. */
export default function FitCheck({ fit, size }: { fit: FitResult; size: string | null }) {
  const shown = fit.sizes.find((s) => s.size === size) ?? fit.sizes.find((s) => s.size === fit.closest)!

  const person = usePerson()
  const who = person?.name ?? 'you'
  const title = !fit.best ? `None of these sizes fit ${who}`
    : shown.size === fit.best ? `${shown.size} is ${person ? `${who}’s` : 'your'} best size`
    : shown.fits ? `${shown.size} is wearable, but ${fit.best} fits better`
    : `${shown.size} won't fit ${who}; choose ${fit.best}`

  return (
    <div className={`fitc ${shown.fits ? '' : 'wont'}`}>
      <div aria-live="polite">
        <p className="fitc-title">{title}</p>
        {!fit.best && (
          <p className="fitc-lede">
            {shown.size === fit.closest ? `${shown.size} is the closest, but` : `In ${shown.size},`}
            {' '}here's what would be wrong. We'd skip this one.
          </p>
        )}
        <ul className="fitc-list">
          {shown.checks.map((c) => (
            <li key={c.part} className={c.tone}>
              <i aria-hidden>{MARK[c.tone]}</i>
              <span><span className="sr-only">{TONE[c.tone]}: </span><strong>{c.part}:</strong> {c.text}</span>
            </li>
          ))}
        </ul>
      </div>
      {!!fit.unchecked.length && (
        <p className="fitc-foot">
          Not checked: {listWords(fit.unchecked)}.{' '}
          <Link to="/profile#measurements">
            Add {person ? 'their' : 'your'} {listWords(fit.unchecked.map((p) => MEASUREMENT_NAME[p]))}
          </Link>
        </p>
      )}
      {SAMPLE_MEASUREMENTS && (
        <p className="fitc-foot">Demo: garment measurements are samples, not from real clothes.</p>
      )}
    </div>
  )
}
