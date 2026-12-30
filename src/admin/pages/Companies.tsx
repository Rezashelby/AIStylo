import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import Drawer from '../Drawer'
import People from '../People'
import { useAccess, useTeam } from '../team'
import { productCount, useProducts } from '../products'

export default function Companies() {
  const { companies, brands, members } = useTeam()
  const { can } = useAccess()
  useProducts((s) => s.items) // the counts below include products still being added
  const [adding, setAdding] = useState(false)

  return (
    <>
      <header className="apage-head">
        <div>
          <h1 className="apage-title">Companies</h1>
          <p className="apage-sub">Each company manages its own brands and people, and never sees another’s.</p>
        </div>
        {can('companies.manage') && <button className="abtn" onClick={() => setAdding(true)}>Add company</button>}
      </header>

      <section className="apanel">
        <div className="atable-wrap">
          <table className="atable">
            <thead>
              <tr><th>Company</th><th>Brands</th><th className="num">Products</th><th className="num">People</th><th>Status</th></tr>
            </thead>
            <tbody>
              {companies.map((c) => {
                const own = brands.filter((b) => b.companyId === c.id)
                return (
                  <tr key={c.id}>
                    <td data-label=""><Link className="alink" to={`/admin/companies/${c.id}`}>{c.name}</Link></td>
                    <td data-label="Brands">{own.map((b) => b.name).join(', ') || 'None yet'}</td>
                    <td className="num" data-label="Products">{own.reduce((a, b) => a + productCount(b), 0)}</td>
                    <td className="num" data-label="People">{members.filter((m) => m.companyId === c.id).length}</td>
                    <td data-label="Status"><CompanyStatus status={c.status} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
      {adding && <CompanyForm onClose={() => setAdding(false)} />}
    </>
  )
}

const CompanyStatus = ({ status }: { status: 'active' | 'paused' }) =>
  <span className={`pill ${status === 'active' ? 'live' : 'draft'}`}>{status === 'active' ? 'Active' : 'Paused'}</span>

function CompanyForm({ onClose }: { onClose: () => void }) {
  const addCompany = useTeam((s) => s.addCompany)
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [brands, setBrands] = useState([''])
  const [ownerName, setOwnerName] = useState('')
  const [ownerEmail, setOwnerEmail] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const r = addCompany({ name, brands, ownerName, ownerEmail })
    if ('error' in r) setError(r.error)
    else navigate(`/admin/companies/${r.id}`)
  }

  return (
    <Drawer title="Add company" onClose={onClose}>
      <form className="aform" onSubmit={submit} noValidate>
        <label>Company name<input className="afield" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></label>
        <fieldset>
          <legend>Brands</legend>
          {brands.map((b, i) => (
            <input
              key={i} className="afield" value={b} aria-label={`Brand ${i + 1}`} placeholder="Brand name" autoComplete="off"
              onChange={(e) => setBrands(brands.map((x, j) => (j === i ? e.target.value : x)))}
            />
          ))}
          <button type="button" className="abtn ghost" onClick={() => setBrands([...brands, ''])}>Add another brand</button>
        </fieldset>
        <fieldset>
          <legend>Owner</legend>
          <p className="asmall">The first person in the company. They invite everyone else.</p>
          <label>Name<input className="afield" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} autoComplete="off" /></label>
          <label>Work email<input className="afield" type="email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} autoComplete="off" /></label>
        </fieldset>
        {error && <p className="aerror" role="alert">{error}</p>}
        <button className="abtn" type="submit">Add company</button>
        <p className="asmall">Demo: saved in this browser only, and no email is sent.</p>
      </form>
    </Drawer>
  )
}

/** One company: opened from the list by AIStylo, or as "Company" by its own people. */
export function CompanyPage() {
  const { id } = useParams()
  const team = useTeam()
  const { me, can } = useAccess()
  useProducts((s) => s.items) // the counts below include products still being added
  const [brandName, setBrandName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [pausing, setPausing] = useState(false)

  const company = team.companies.find((c) => c.id === (id ?? me.companyId))
  if (!company) return <Navigate to="/admin/dashboard" replace />
  const brands = team.brands.filter((b) => b.companyId === company.id)
  const log = team.log.filter((l) => l.companyId === company.id).slice(0, 10)
  const manage = can('companies.manage')

  return (
    <>
      <header className="apage-head">
        <div>
          {me.companyId === null && <Link className="asmall" to="/admin/companies">← Companies</Link>}
          <h1 className="apage-title">{company.name}</h1>
          <p className="apage-sub"><CompanyStatus status={company.status} /></p>
        </div>
        {manage && (
          <div className="aactions">
            <button className="abtn ghost" onClick={() => { setRenaming(company.name); setError(null) }}>Rename</button>
            {company.status === 'paused'
              ? <button className="abtn" onClick={() => team.setCompanyStatus(company.id, 'active')}>Make active</button>
              : <button className="abtn ghost" onClick={() => setPausing(true)}>Pause company</button>}
          </div>
        )}
      </header>

      <div className="stack" style={{ gap: 16 }}>
        <People companyId={company.id} />

        <div className="two-col even">
          <section className="apanel">
            <div className="apanel-head"><h2 className="apanel-title">Brands</h2></div>
            <ul className="aplain">
              {brands.map((b) => {
                const n = productCount(b)
                return (
                  <li key={b.id}>
                    <strong>{b.name}</strong>
                    <span className="asmall">{n} {n === 1 ? 'product' : 'products'}</span>
                    {manage && !n && <button className="abtn ghost" aria-label={`Remove ${b.name}`} onClick={() => setError(team.removeBrand(b.id))}>Remove</button>}
                  </li>
                )
              })}
              {!brands.length && <li className="asmall">No brands yet.</li>}
            </ul>
            {manage ? (
              <form className="ainline" onSubmit={(e) => {
                e.preventDefault()
                const refusal = team.addBrand(company.id, brandName)
                setError(refusal)
                if (!refusal) setBrandName('')
              }}>
                <input className="afield" value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder="New brand" aria-label="New brand" />
                <button className="abtn">Add brand</button>
              </form>
            ) : me.companyId !== null && <p className="asmall">To add a brand, contact AIStylo.</p>}
            {error && renaming === null && <p className="aerror" role="alert">{error}</p>}
          </section>

          <section className="apanel">
            <div className="apanel-head"><h2 className="apanel-title">Recent changes</h2></div>
            <Changes log={log} />
          </section>
        </div>
      </div>

      {renaming !== null && (
        <Drawer title="Rename company" onClose={() => { setRenaming(null); setError(null) }}>
          <form className="aform" onSubmit={(e) => {
            e.preventDefault()
            const refusal = team.renameCompany(company.id, renaming)
            setError(refusal)
            if (!refusal) setRenaming(null)
          }}>
            <label>Company name<input className="afield" value={renaming} onChange={(e) => setRenaming(e.target.value)} /></label>
            {error && <p className="aerror" role="alert">{error}</p>}
            <button className="abtn">Save</button>
          </form>
        </Drawer>
      )}
      {pausing && (
        <Drawer title={`Pause ${company.name}?`} onClose={() => setPausing(false)}>
          <div className="aform">
            <p>Its people can’t open the admin until you make it active again. Nothing is deleted. In this demo its products stay in the shop.</p>
            <button className="abtn" onClick={() => { team.setCompanyStatus(company.id, 'paused'); setPausing(false) }}>Pause company</button>
          </div>
        </Drawer>
      )}
    </>
  )
}

export function Changes({ log }: { log: { id: string; at: string; who: string; text: string }[] }) {
  if (!log.length) return <p className="asmall">Nothing has changed yet.</p>
  return (
    <ul className="aplain">
      {log.map((l) => (
        <li key={l.id}>
          <span>{l.who} {l.text}</span>
          <time className="asmall" dateTime={l.at}>
            {new Date(l.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
          </time>
        </li>
      ))}
    </ul>
  )
}
