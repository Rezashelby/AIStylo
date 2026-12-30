import { useEffect, useRef, type ReactNode } from 'react'

/** Side panel. A native dialog, so Escape, focus and the page behind are handled. */
export default function Drawer({ title, sub, onClose, children }: {
  title: string; sub?: string; onClose: () => void; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    return () => d?.close()
  }, [])

  return (
    <dialog
      ref={ref} className="drawer adialog" aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="adialog-in">
        <header className="drawer-head">
          <div>
            <h2>{title}</h2>
            {sub && <p className="apage-sub">{sub}</p>}
          </div>
          <button type="button" className="abtn ghost" onClick={onClose} aria-label="Close">✕</button>
        </header>
        <div className="drawer-body">{children}</div>
      </div>
    </dialog>
  )
}
