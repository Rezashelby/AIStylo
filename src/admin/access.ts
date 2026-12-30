/**
 * Who may do what in the admin.
 *
 * Pages ask for a permission, never for a role, so a role can change without
 * touching them. A person holds one role in one company (or in the AIStylo
 * team), and may be limited to some of that company's brands.
 *
 * This hides what someone should not use; it is not security. The server has
 * to apply the same rules to every request.
 */

export type Permission =
  | 'staff.manage' | 'companies.view' | 'companies.manage' | 'people.manage'
  | 'products.view' | 'products.edit' | 'products.approve' | 'orders.view' | 'orders.manage'
  | 'customers.contact' | 'money.view' | 'insights.view'

export const PERMISSIONS: { id: Permission; label: string }[] = [
  { id: 'staff.manage',      label: 'Manage the AIStylo team' },
  { id: 'companies.view',    label: 'See every company' },
  { id: 'companies.manage',  label: 'Add and pause companies, add brands' },
  { id: 'people.manage',     label: 'Invite people and set their roles' },
  { id: 'products.view',     label: 'See products and stock' },
  { id: 'products.edit',     label: 'Edit products, photos, measurements and stock' },
  { id: 'products.approve',  label: 'Approve products before they go on sale' },
  { id: 'orders.view',       label: 'See orders' },
  { id: 'orders.manage',     label: 'Ship and refund orders' },
  { id: 'customers.contact', label: 'See customer names and emails' },
  { id: 'money.view',        label: 'See revenue and sales reports' },
  { id: 'insights.view',     label: 'See what shoppers ask the stylist for' },
]

export type PlatformRole = 'global_admin' | 'platform_manager' | 'platform_support'
export type CompanyRole = 'owner' | 'admin' | 'catalogue' | 'orders' | 'finance' | 'viewer'
export type Role = PlatformRole | CompanyRole

interface RoleInfo {
  label: string
  about: string
  can: Permission[]
  /** Always covers every brand of the company; cannot be limited to some. */
  allBrands?: boolean
}

const RUN_COMPANY: Permission[] = [
  'people.manage', 'products.view', 'products.edit', 'orders.view', 'orders.manage',
  'customers.contact', 'money.view', 'insights.view',
]

export const ROLES: Record<Role, RoleInfo> = {
  global_admin: {
    label: 'Global admin', about: 'Runs AIStylo: every company, and the AIStylo team itself.',
    can: PERMISSIONS.map((p) => p.id), allBrands: true,
  },
  platform_manager: {
    label: 'Platform manager', about: 'Brings companies on board and looks after them. Can’t change the AIStylo team.',
    can: ['companies.view', 'companies.manage', 'products.approve', ...RUN_COMPANY], allBrands: true,
  },
  platform_support: {
    label: 'Support', about: 'Looks things up to help companies and shoppers. Can’t change anything.',
    can: ['companies.view', 'products.view', 'orders.view', 'customers.contact', 'insights.view'], allBrands: true,
  },
  owner: {
    label: 'Owner', about: 'Full control of the company. Only an owner can add or change another owner.',
    can: RUN_COMPANY, allBrands: true,
  },
  admin: {
    label: 'Admin', about: 'Runs the company day to day, including its people, but can’t change owners.',
    can: RUN_COMPANY, allBrands: true,
  },
  catalogue: {
    label: 'Catalogue manager', about: 'Products, photos, measurements and stock. No orders or revenue.',
    can: ['products.view', 'products.edit', 'insights.view'],
  },
  orders: {
    label: 'Order manager', about: 'Ships orders and handles refunds, so sees customer details. No revenue reports.',
    can: ['products.view', 'orders.view', 'orders.manage', 'customers.contact'],
  },
  finance: {
    label: 'Finance', about: 'Revenue and order amounts. No customer details, and changes nothing.',
    can: ['products.view', 'orders.view', 'money.view'],
  },
  viewer: {
    label: 'Viewer', about: 'Looks at products, orders and reports. No customer details, and changes nothing.',
    can: ['products.view', 'orders.view', 'money.view', 'insights.view'],
  },
}

export const PLATFORM_ROLES: PlatformRole[] = ['global_admin', 'platform_manager', 'platform_support']
export const COMPANY_ROLES: CompanyRole[] = ['owner', 'admin', 'catalogue', 'orders', 'finance', 'viewer']

export interface Company { id: string; name: string; status: 'active' | 'paused' }
/** `name` is what products carry, so it is unique across every company. */
export interface Brand { id: string; name: string; companyId: string }

export interface Member {
  id: string
  name: string
  email: string
  /** Null for the AIStylo team. */
  companyId: string | null
  role: Role
  /** Null means every brand, now and later. An empty list means none. */
  brandIds: string[] | null
  status: 'invited' | 'active' | 'paused'
}

export const can = (m: Member, p: Permission) => ROLES[m.role].can.includes(p)

/** Whether someone may work on a company's (or, for null, the AIStylo team's) people. */
export const managesPeople = (actor: Member, companyId: string | null) =>
  companyId === null
    ? can(actor, 'staff.manage')
    : can(actor, 'people.manage') && (actor.companyId === null || actor.companyId === companyId)

/** The roles someone may hand out. Nobody can grant more than they hold. */
export function grantable(actor: Member, companyId: string | null): Role[] {
  if (!managesPeople(actor, companyId)) return []
  if (companyId === null) return PLATFORM_ROLES
  return COMPANY_ROLES.filter((r) => r !== 'owner' || actor.role !== 'admin')
}

/** Why `actor` may not change `target`, or null when they may. */
export function blocked(actor: Member, target: Member): string | null {
  if (!managesPeople(actor, target.companyId)) return 'Your role can’t change people here.'
  if (actor.id === target.id) return 'You can’t change your own access. Ask someone else to.'
  if (!grantable(actor, target.companyId).includes(target.role)) return 'Only an owner can change another owner.'
  return null
}

/** Whether losing `target` in their role would leave nobody in charge. */
export function lastInCharge(members: Member[], target: Member): boolean {
  if (target.role !== 'owner' && target.role !== 'global_admin') return false
  if (target.status === 'paused') return false
  // Someone who has not accepted yet can't replace someone who is working.
  return !members.some((m) => m.id !== target.id && m.companyId === target.companyId && m.role === target.role
    && (m.status === 'active' || (m.status === 'invited' && target.status === 'invited')))
}
