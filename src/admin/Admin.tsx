import { useEffect, type ReactNode } from 'react'
import { NavLink, Navigate, Route, Routes, Link } from 'react-router-dom'
import Dashboard from './pages/Dashboard'
import Products from './pages/Products'
import ProductEditor from './pages/ProductEditor'
import Orders from './pages/Orders'
import Insights from './pages/Insights'
import Companies, { CompanyPage } from './pages/Companies'
import Staff from './pages/Staff'
import Roles from './pages/Roles'
import { ROLES, type Permission } from './access'
import { useAccess, useTeam } from './team'
import { useProducts } from './products'
import { usePage } from '@/lib/usePage'
import './admin.css'

const NAV: { to: string; label: string; icon: string; needs?: Permission; only?: 'platform' | 'company' }[] = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: 'M3 12h4l2.5-7 4 14L16 12h5' },
  { to: '/admin/products',  label: 'Products',  icon: 'M4 7h16v13H4zM8 7V5a4 4 0 0 1 8 0v2', needs: 'products.view' },
  { to: '/admin/orders',    label: 'Orders',    icon: 'M5 4h14v16l-7-3-7 3z', needs: 'orders.view' },
  { to: '/admin/insights',  label: 'Stylist',   icon: 'M12 3l2 5.5L19.5 10 14 12l-2 5.5L10 12 4.5 10 10 8.5z', needs: 'insights.view' },
  { to: '/admin/companies', label: 'Companies', icon: 'M4 20V5h9v15M13 10h7v10M2 20h20M7 9h3M7 13h3', needs: 'companies.view' },
  { to: '/admin/company',   label: 'Company',   icon: 'M4 20V5h9v15M13 10h7v10M2 20h20M7 9h3M7 13h3', needs: 'people.manage', only: 'company' },
  { to: '/admin/staff',     label: 'AIStylo team', icon: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3 20c0-4 2.5-6 6-6s6 2 6 6M16 4.5a3.5 3.5 0 0 1 0 6M18 14.5c2 .8 3 2.7 3 5.5', needs: 'staff.manage' },
  { to: '/admin/roles',     label: 'Roles',     icon: 'M12 3l8 3v6c0 4.5-3.2 7.5-8 9-4.8-1.5-8-4.5-8-9V6z' },
]

const initials = (name: string) => name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()

export default function Admin() {
  usePage('Admin', { hidden: true })
  const { me, company, viewing, can } = useAccess()
  const loadProducts = useProducts((s) => s.load)
  useEffect(() => { void loadProducts() }, [loadProducts])
  const viewAs = useTeam((s) => s.viewAs)
  const nav = NAV.filter((n) => (!n.needs || can(n.needs)) && (n.only !== 'company' || me.companyId !== null))
  const role = ROLES[me.role].label
  const place = company?.name ?? 'AIStylo'

  const guard = (needs: Permission, page: ReactNode) => (can(needs) ? page : <NoAccess role={role} />)

  return (
    <div className="admin">
      <aside className="admin-side">
        <Link to="/" className="admin-brand">
          <span className="brand-mark">{place[0]}</span>
          <span>
            <strong>{place}</strong>
            <em>{company ? 'on AIStylo' : 'Admin'}</em>
          </span>
        </Link>

        <nav className="admin-nav" aria-label="Admin sections">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => `admin-link ${isActive ? 'active' : ''}`}>
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={n.icon} />
              </svg>
              {n.label}
            </NavLink>
          ))}
        </nav>

        <div className="admin-user">
          <div className="admin-avatar" aria-hidden>{initials(me.name)}</div>
          <div>
            <p>{me.name}</p>
            <span>{role}</span>
          </div>
        </div>

        <Link to="/" className="admin-exit">← Back to storefront</Link>
      </aside>

      <div className="admin-body">
        {viewing && (
          <div className="aviewing" role="status">
            <span>You’re viewing as <strong>{me.name}</strong>, {role} at {place}. Changes you make are saved.</span>
            <button className="abtn" onClick={() => viewAs(null)}>Back to your own view</button>
          </div>
        )}
        {/* A new person starts with fresh pages: no filters or open panels carried over. */}
        <Routes key={me.id}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="products" element={guard('products.view', <Products />)} />
          <Route path="products/:id" element={guard('products.edit', <ProductEditor />)} />
          <Route path="orders" element={guard('orders.view', <Orders />)} />
          <Route path="insights" element={guard('insights.view', <Insights />)} />
          <Route path="companies" element={guard('companies.view', <Companies />)} />
          <Route path="companies/:id" element={guard('companies.view', <CompanyPage />)} />
          <Route path="company" element={guard('people.manage', <CompanyPage />)} />
          <Route path="staff" element={guard('staff.manage', <Staff />)} />
          <Route path="roles" element={<Roles />} />
          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Routes>
      </div>
    </div>
  )
}

function NoAccess({ role }: { role: string }) {
  return (
    <div className="aempty">
      <h1 className="apage-title">You can’t open this page</h1>
      <p>The {role} role doesn’t include it. Ask whoever manages your team if you need it.</p>
      <Link className="abtn" to="/admin/dashboard">Go to the dashboard</Link>
    </div>
  )
}
