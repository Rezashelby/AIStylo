import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Drawer from './Drawer'
import { COMPANY_ROLES, PLATFORM_ROLES, ROLES, blocked, grantable, type Member, type Role } from './access'
import { useAccess, useTeam } from './team'

const STATUS = { active: ['live', 'Active'], invited: ['pending', 'Invited'], paused: ['draft', 'Paused'] } as const

/** The people of one company, or of the AIStylo team when `companyId` is null. */
export default function People({ companyId }: { companyId: string | null }) {
  const { members, brands, companies, viewAs } = useTeam()
  const { me, viewing } = useAccess()
  const navigate = useNavigate()
  const [open, setOpen] = useState<Member | 'new' | null>(null)

  const roles: Role[] = companyId === null ? PLATFORM_ROLES : COMPANY_ROLES
  const people = members.filter((m) => m.companyId === companyId)
    .sort((a, b) => roles.indexOf(a.role) - roles.indexOf(b.role) || a.name.localeCompare(b.name))
  const paused = companies.find((c) => c.id === companyId)?.status === 'paused'
  const mayInvite = grantable(me, companyId).length > 0
  const mayView = me.role === 'global_admin' && !viewing && !paused

  const scope = (m: Member) =>
    !m.brandIds ? 'All brands'
      : m.brandIds.map((id) => brands.find((b) => b.id === id)?.name).filter(Boolean).join(', ') || 'No brands'

  return (
    <section className="apanel">
      <div className="apanel-head">
        <h2 className="apanel-title">People</h2>
        {mayInvite && <button className="abtn" onClick={() => setOpen('new')}>Invite someone</button>}
      </div>
      <div className="atable-wrap">
        <table className="atable">
          <thead>
            <tr>
              <th>Name</th><th>Role</th>{companyId !== null && <th>Brands</th>}<th>Status</th>
              <th><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {people.map((m) => (
              <tr key={m.id}>
                <td data-label="">
                  <div>
                    <strong>{m.name}</strong>{m.id === me.id && ' (you)'}
                    <div className="asmall">{m.email}</div>
                  </div>
                </td>
                <td data-label="Role">{ROLES[m.role].label}</td>
                {companyId !== null && <td data-label="Brands">{scope(m)}</td>}
                <td data-label="Status"><span className={`pill ${STATUS[m.status][0]}`}>{STATUS[m.status][1]}</span></td>
                <td data-label="">
                  <div className="aactions">
                    {mayView && m.id !== me.id && m.status !== 'paused' && (
                      <button className="abtn ghost" aria-label={`View as ${m.name}`} onClick={() => { viewAs(m.id); navigate('/admin/dashboard') }}>View as</button>
                    )}
                    {!blocked(me, m) && (
                      <button className="abtn ghost" aria-label={`Edit ${m.name}`} onClick={() => setOpen(m)}>Edit</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && <PersonForm companyId={companyId} member={open === 'new' ? null : open} onClose={() => setOpen(null)} />}
    </section>
  )
}

function PersonForm({ companyId, member, onClose }: { companyId: string | null; member: Member | null; onClose: () => void }) {
  const team = useTeam()
  const { me } = useAccess()
  const roles = grantable(me, companyId)
  const brands = team.brands.filter((b) => b.companyId === companyId)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  // Start from the least access, so nobody is given more by accident.
  const [role, setRole] = useState<Role>(member?.role ?? roles[roles.length - 1])
  const [brandIds, setBrandIds] = useState<string[] | null>(member?.brandIds ?? null)
  const [error, setError] = useState<string | null>(null)
  const [removing, setRemoving] = useState(false)

  const finish = (refusal: string | null) => { if (refusal) setError(refusal); else onClose() }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    finish(member ? team.updateMember(member.id, { role, brandIds }) : team.invite(companyId, { name, email, role, brandIds }))
  }
  const toggle = (id: string) =>
    setBrandIds((x) => (x?.includes(id) ? x.filter((b) => b !== id) : [...(x ?? []), id]))

  return (
    <Drawer title={member ? member.name : 'Invite someone'} sub={member?.email} onClose={onClose}>
      <form className="aform" onSubmit={submit} noValidate>
        {!member && (
          <>
            <label>Name<input className="afield" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></label>
            <label>Work email<input className="afield" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" /></label>
          </>
        )}

        <fieldset>
          <legend>Role</legend>
          {roles.map((r) => (
            <label key={r} className="achoice">
              <input type="radio" name="role" checked={role === r} onChange={() => setRole(r)} />
              <span><strong>{ROLES[r].label}</strong>{ROLES[r].about}</span>
            </label>
          ))}
        </fieldset>

        {companyId !== null && !ROLES[role].allBrands && (
          <fieldset>
            <legend>Brands they can see</legend>
            <label className="achoice">
              <input type="radio" name="brands" checked={!brandIds} onChange={() => setBrandIds(null)} />
              <span><strong>All brands</strong>Including ones added later.</span>
            </label>
            <label className="achoice">
              <input type="radio" name="brands" checked={!!brandIds} onChange={() => setBrandIds([])} />
              <span><strong>Only some</strong></span>
            </label>
            {brandIds && (
              <div className="anested">
                {brands.map((b) => (
                  <label key={b.id} className="achoice">
                    <input type="checkbox" checked={brandIds.includes(b.id)} onChange={() => toggle(b.id)} />
                    <span><strong>{b.name}</strong></span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        )}

        {error && <p className="aerror" role="alert">{error}</p>}
        <button className="abtn" type="submit">{member ? 'Save changes' : 'Add invitation'}</button>
        {!member && <p className="asmall">Demo: no email is sent. Use “View as” in the list to try their access.</p>}

        {member && (
          <div className="adanger">
            {member.status !== 'invited' && (
              <button type="button" className="abtn ghost" onClick={() => finish(team.setMemberStatus(member.id, member.status === 'paused' ? 'active' : 'paused'))}>
                {member.status === 'paused' ? 'Give access again' : 'Pause access'}
              </button>
            )}
            <button type="button" className="abtn ghost bad" onClick={() => (removing ? finish(team.removeMember(member.id)) : setRemoving(true))}>
              {removing ? `Yes, remove ${member.name}` : member.status === 'invited' ? 'Cancel invitation' : 'Remove'}
            </button>
          </div>
        )}
      </form>
    </Drawer>
  )
}
