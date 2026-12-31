import { useState } from 'react'
import { CHANGES, sizesMayBeOld, USUAL_SIZES } from '@/lib/sizing'
import { listWords } from '@/lib/fit'
import { usePerson, useProfile } from '@/store'
import type { SizeLabel, StyleProfile } from '@/types'
import './size-check.css'

const LABEL = { chest: 'chest', waist: 'waist', hips: 'hips', weight: 'weight', usualSize: 'usual size' }

/**
 * Bodies change. Now and then, where a size is about to matter, ask whether
 * the measurements still hold. A plain question: no guess at why, no comment
 * on the direction.
 */
export default function SizeCheck({ onSaved }: { onSaved?: () => void }) {
  const profile = useProfile((s) => s.profile)
  const set = useProfile((s) => s.set)
  const person = usePerson()
  const [draft, setDraft] = useState<Partial<Record<(typeof CHANGES)[number], string>> | null>(null)
  if (!sizesMayBeOld(profile)) return null

  const metric = profile.units === 'metric'
  const unit = (f: string) => (f === 'usualSize' ? '' : f === 'weight' ? (metric ? ' kg' : ' lbs') : metric ? ' cm' : ' in')
  const given = CHANGES.filter((f) => profile[f])
  const at = profile.sizedAt ?? profile.updatedAt
  const when = at && new Date(at).toLocaleDateString('en-CA', { month: 'long', year: 'numeric' })
  const valid = !draft || given.every((f) => f === 'usualSize' || !draft[f] || Number(draft[f]) > 0)

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft || !valid) return
    // Saved together, so half-changed measurements never reach the bag.
    const patch: Partial<StyleProfile> = {}
    for (const f of given) {
      if (f === 'usualSize') patch.usualSize = (draft.usualSize || undefined) as SizeLabel | undefined
      else patch[f] = draft[f] ? Number(draft[f]) : undefined
    }
    setDraft(null)
    set(patch)
    onSaved?.()
  }

  return (
    <div className="size-check">
      <p className="size-check-q">{person ? `Is ${person.name} still this size?` : 'Are these still right?'}</p>
      {!draft ? (
        <>
          <p>
            {when ? `From ${when}: ` : 'On file: '}
            {listWords(given.map((f) => `${LABEL[f]} ${profile[f]}${unit(f)}`))}.
          </p>
          <div className="size-check-row">
            <button className="btn small" onClick={() => set({ sizedAt: new Date().toISOString() })}>Nothing changed</button>
            <button className="btn ghost small" onClick={() => setDraft(Object.fromEntries(given.map((f) => [f, String(profile[f])])))}>Update</button>
            <button className="link-btn" onClick={() => set({ sizeAskedAt: new Date().toISOString() })}>Later</button>
          </div>
        </>
      ) : (
        <form onSubmit={save}>
          <div className="size-check-fields">
            {given.map((f) => (
              <label key={f}>{LABEL[f]}{unit(f) && ` (${unit(f).trim()})`}
                {f === 'usualSize' ? (
                  <select className="field" value={draft[f]} onChange={(e) => setDraft({ ...draft, [f]: e.target.value })}>
                    {USUAL_SIZES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                ) : (
                  <input className="field" type="number" step="any" min="0" inputMode="decimal" value={draft[f] ?? ''} onChange={(e) => setDraft({ ...draft, [f]: e.target.value })} />
                )}
              </label>
            ))}
          </div>
          <div className="size-check-row">
            <button className="btn small" type="submit" disabled={!valid}>Save</button>
            <button className="link-btn" type="button" onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  )
}
