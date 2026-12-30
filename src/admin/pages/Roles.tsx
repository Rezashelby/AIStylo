import { COMPANY_ROLES, PERMISSIONS, PLATFORM_ROLES, ROLES, type Role } from '../access'
import { useAccess } from '../team'

/** What each role can do, drawn from the rules the admin really uses. */
export default function Roles() {
  const { me } = useAccess()
  return (
    <>
      <header className="apage-head">
        <div>
          <h1 className="apage-title">Roles</h1>
          <p className="apage-sub">What each person can see and do. Give the smallest role that covers the job.</p>
        </div>
      </header>
      <div className="stack" style={{ gap: 16 }}>
        <Matrix title="Company roles" roles={COMPANY_ROLES} />
        {me.companyId === null && <Matrix title="AIStylo team roles" roles={PLATFORM_ROLES} />}
      </div>
    </>
  )
}

function Matrix({ title, roles }: { title: string; roles: Role[] }) {
  const rows = PERMISSIONS.filter((p) => roles.some((r) => ROLES[r].can.includes(p.id)))
  return (
    <section className="apanel">
      <div className="apanel-head"><h2 className="apanel-title">{title}</h2></div>
      <dl className="aroles">
        {roles.map((r) => <div key={r}><dt>{ROLES[r].label}</dt><dd>{ROLES[r].about}</dd></div>)}
      </dl>
      <div className="amatrix-wrap" tabIndex={0} role="region" aria-label={`${title}, table`}>
        <table className="amatrix">
          <thead>
            <tr><th scope="col">Can they…</th>{roles.map((r) => <th key={r} scope="col">{ROLES[r].label}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <th scope="row">{p.label}</th>
                {roles.map((r) => {
                  const yes = ROLES[r].can.includes(p.id)
                  return <td key={r} className={yes ? 'yes' : ''}><span aria-hidden>{yes ? '✓' : '–'}</span><span className="sr-only">{yes ? 'Yes' : 'No'}</span></td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
