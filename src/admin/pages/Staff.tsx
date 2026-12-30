import People from '../People'
import { useTeam } from '../team'
import { Changes } from './Companies'

/** The AIStylo team itself. */
export default function Staff() {
  const log = useTeam((s) => s.log)
  return (
    <>
      <header className="apage-head">
        <div>
          <h1 className="apage-title">AIStylo team</h1>
          <p className="apage-sub">These people can see every company.</p>
        </div>
      </header>
      <div className="stack" style={{ gap: 16 }}>
        <People companyId={null} />
        <section className="apanel">
          <div className="apanel-head"><h2 className="apanel-title">Recent changes</h2></div>
          <Changes log={log.filter((l) => l.companyId === null).slice(0, 10)} />
        </section>
      </div>
    </>
  )
}
