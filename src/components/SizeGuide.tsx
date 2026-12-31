import { useEffect, useRef } from 'react'
import { GARMENT_SIZES, garmentSpec, SAMPLE_MEASUREMENTS, type Part } from '@/data/garments'
import { SHOES, usRange } from '@/data/us-sizes'
import { sizeChart } from '@/lib/sizing'
import type { Slot, Units } from '@/types'
import { usePerson } from '@/store'
import './size-guide.css'

interface Props {
  slot: Slot
  /** Adds this piece's own measurements when the brand gave them. */
  productId: string
  units: Units
  /** Highlighted row: the shopper's suggested size, when known. */
  suggested?: string
  onClose: () => void
}

const inches = (cm: number) => Math.round(cm / 2.54)

/**
 * Measurement table for one slot, in the shopper's own units.
 *
 * Opened as a dialog over the product page. The page ties it to the URL
 * hash, so the browser Back button closes it — testers reach for Back far
 * more often than for a Close button.
 */
export default function SizeGuide({ slot, productId, units, suggested, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const metric = units === 'metric'
  const yours = usePerson() ? 'Their size' : 'Your size'
  const chart = sizeChart(slot)
  const spec = garmentSpec(productId)
  const parts = Object.keys(spec?.parts ?? {}) as Part[]

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  const range = (from: number, to: number) =>
    metric ? `${from}–${to - 1} cm` : `${inches(from)}–${inches(to) - 1} in`

  return (
    <dialog
      ref={ref}
      className="sg"
      aria-labelledby="sg-title"
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="sg-inner">
        <header className="sg-head">
          <h2 id="sg-title">Size guide</h2>
          <button className="sg-close" onClick={onClose} aria-label="Close size guide">×</button>
        </header>

        {chart && spec && (
          <>
            <h3 className="sg-sub">This piece, measured ({metric ? 'cm' : 'in'})</h3>
            <table className="sg-table">
              <thead><tr><th>Size</th>{parts.map((x) => <th key={x}>{x}</th>)}</tr></thead>
              <tbody>
                {GARMENT_SIZES.map((s, i) => (
                  <tr key={s} className={s === suggested ? 'mine' : ''}>
                    <td>{s}{s === suggested && <span className="sg-you">{yours}</span>}</td>
                    {parts.map((x) => <td key={x}>{metric ? spec.parts[x]!.cm[i] : (spec.parts[x]!.cm[i] / 2.54).toFixed(1)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="sg-fine">
              The garment itself, measured flat and doubled, so widths include room to move.
              {SAMPLE_MEASUREMENTS && ' Sample figures for this demo.'}
            </p>
            <h3 className="sg-sub">Body size, in general</h3>
          </>
        )}
        {chart ? (
          <>
            <p className="sg-lede">
              Find your {chart.measure} measurement below. Between two sizes? Take
              the larger for a relaxed fit, the smaller for a close one.
            </p>
            <table className="sg-table">
              <thead><tr><th>Size</th><th>{chart.measure === 'chest' ? 'Chest' : 'Waist'}</th><th>Women’s US/Canada</th></tr></thead>
              <tbody>
                {chart.rows.map((r) => (
                  <tr key={r.size} className={!spec && r.size === suggested ? 'mine' : ''}>
                    <td>{r.size}{!spec && r.size === suggested && <span className="sg-you">{yours}</span>}</td>
                    <td>{range(r.from, r.to)}</td>
                    <td>{usRange(chart.measure, r.from, r.to)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="sg-how">
              <h3>How to measure</h3>
              {chart.measure === 'chest'
                ? <p><strong>Chest:</strong> around the fullest part, under the arms, tape level and snug but not tight.</p>
                : <p><strong>Waist:</strong> around your natural waist, the narrowest point above the navel, with the tape relaxed.</p>}
              <p><strong>Tip:</strong> measure over the underwear you'd wear with the piece, not over clothes.</p>
            </div>
          </>
        ) : (
          <>
            <p className="sg-lede">Measure your foot heel to longest toe, standing, at the end of the day.</p>
            <table className="sg-table">
              <thead><tr><th>Women’s US/Canada</th><th>EU</th><th>Foot length</th></tr></thead>
              <tbody>
                {SHOES.map(({ us, eu, cm }) => {
                  const mine = suggested === `US ${us}` || suggested === `EU ${eu}`
                  return (
                    <tr key={us} className={mine ? 'mine' : ''}>
                      <td>{us}{mine && <span className="sg-you">{yours}</span>}</td>
                      <td>{eu}</td>
                      <td>{metric ? `${cm} cm` : `${(cm / 2.54).toFixed(1)} in`}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </>
        )}

        <p className="sg-fine">Approximate — cut varies by brand. Free returns within 30 days if it's not right.</p>
      </div>
    </dialog>
  )
}
