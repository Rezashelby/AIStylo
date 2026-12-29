import { memo, useState } from 'react'
import { Link } from 'react-router-dom'
import GarmentFit from './GarmentFit'
import { byId } from '@/data/catalog'
import { SAMPLE_MEASUREMENTS } from '@/data/garments'
import { checkFit, toCm } from '@/lib/fit'
import { useProfile } from '@/store'
import type { StyleProfile } from '@/types'
import './fit-demo.css'

const PIECE = byId('maison-verre-silk-charmeuse-blouse')!

/** The real fit check with the shopper's hands on it: move a slider, watch the garment. */
function FitDemo() {
  const { profile, set } = useProfile()
  const metric = profile.units === 'metric'
  const start = (v: number | undefined, lo: number, hi: number, fallback: number) =>
    v ? Math.min(hi, Math.max(lo, Math.round(toCm(v, profile.units)))) : fallback
  const [chest, setChest] = useState(() => start(profile.chest, 76, 136, 94))
  const [arm, setArm] = useState(() => start(profile.arm, 48, 72, 56))
  const [saved, setSaved] = useState(false)

  const you: StyleProfile = { units: 'metric', chest, arm }
  const fit = checkFit(you, PIECE)!
  const shown = fit.sizes.find((s) => s.size === fit.closest)!
  const out = (cm: number) => (metric ? cm : Math.round((cm / 2.54) * 10) / 10)
  const unit = metric ? 'cm' : 'in'

  const save = () => { set({ chest: out(chest), arm: out(arm) }); setSaved(true) }

  return (
    <section className="fdemo">
      <div className="wrap fdemo-inner">
        <GarmentFit p={PIECE} size={shown.size} profile={you} checks={shown.checks} />
        <div className="fdemo-copy">
          <h2>Know it fits before you buy it.</h2>
          <p className="lede">
            We compare each garment’s own measurements with yours, size by size.
            Try it: move the sliders to match you.
          </p>

          <Slider label="Chest" value={chest} min={76} max={136} show={`${out(chest)} ${unit}`}
            onChange={(v) => { setChest(v); setSaved(false) }} />
          <Slider label="Arm length" value={arm} min={48} max={72} show={`${out(arm)} ${unit}`}
            onChange={(v) => { setArm(v); setSaved(false) }} />

          <div className={`fdemo-answer ${fit.best ? '' : 'none'}`} aria-live="polite">
            <span className="fdemo-size">{fit.best ?? 'None'}</span>
            <p>
              <strong>{fit.best ? `Take the ${fit.best}` : 'We’d tell you to skip it'}</strong>
              {shown.checks.map((c) => `${c.part[0].toUpperCase()}${c.part.slice(1)}: ${c.text}`).join('. ')}.
            </p>
          </div>

          <div className="fdemo-actions">
            {saved
              ? <Link to="/shop?fits=1" className="btn">Shop what fits me</Link>
              : <button className="btn" onClick={save}>Use these as my measurements</button>}
            <Link to={`/product/${PIECE.id}`} className="btn ghost">See the blouse</Link>
          </div>
          {SAMPLE_MEASUREMENTS && <p className="fdemo-fine">Demo: garment measurements are samples, not from real clothes.</p>}
        </div>
      </div>
    </section>
  )
}

function Slider({ label, value, min, max, show, onChange }: {
  label: string; value: number; min: number; max: number; show: string; onChange: (v: number) => void
}) {
  return (
    <label className="fslider">
      <span>{label}<b aria-hidden>{show}</b></span>
      <input
        type="range" min={min} max={max} value={value} aria-valuetext={show}
        style={{ '--at': `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  )
}

/** Memoised: the home page re-renders on every tab change, this need not. */
export default memo(FitDemo)
