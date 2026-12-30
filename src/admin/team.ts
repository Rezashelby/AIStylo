import { useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Product } from '@/types'
import {
  ROLES, blocked, can, grantable, lastInCharge,
  type Brand, type Company, type Member, type Permission, type Role,
} from './access'
import { productCount } from './products'

/**
 * Companies, their brands and their people.
 *
 * DEMO: kept in this browser only, starting from invented companies, and no
 * invitation is really sent. Every change goes through the rules in access.ts
 * and returns a message when it is refused, as the server will.
 */

export interface LogEntry { id: string; at: string; who: string; text: string; companyId: string | null }

export interface PersonInput { name: string; email: string; role: Role; brandIds: string[] | null }

/** Null when it worked, otherwise what to tell the person. */
type Refusal = string | null

interface TeamState {
  companies: Company[]
  brands: Brand[]
  members: Member[]
  log: LogEntry[]
  /** The person whose view of the admin is open, when it isn't your own. */
  viewingAs: string | null

  addCompany: (c: { name: string; brands: string[]; ownerName: string; ownerEmail: string }) => { error: string } | { id: string }
  renameCompany: (id: string, name: string) => Refusal
  setCompanyStatus: (id: string, status: Company['status']) => Refusal
  addBrand: (companyId: string, name: string) => Refusal
  removeBrand: (id: string) => Refusal
  invite: (companyId: string | null, p: PersonInput) => Refusal
  updateMember: (id: string, p: Pick<PersonInput, 'role' | 'brandIds'>) => Refusal
  setMemberStatus: (id: string, status: 'active' | 'paused') => Refusal
  removeMember: (id: string) => Refusal
  viewAs: (id: string | null) => void
  /** Add a line to a company's history. */
  record: (text: string, companyId: string) => void
}

/** Until admins sign in, whoever opens the admin is this person. */
const YOU = 'you'

const COMPANIES: Company[] = [
  { id: 'verre', name: 'Verre Group', status: 'active' },
  { id: 'nordlin', name: 'Nordlin Studios', status: 'active' },
]
const BRANDS: Brand[] = [
  { id: 'maison-verre', name: 'Maison Verre', companyId: 'verre' },
  { id: 'cote-atelier', name: 'Côte Atelier', companyId: 'verre' },
  { id: 'atelier-nord', name: 'Atelier Nord', companyId: 'nordlin' },
  { id: 'studio-lin', name: 'Studio Lin', companyId: 'nordlin' },
]
const person = (id: string, name: string, companyId: string | null, role: Role, brandIds: string[] | null = null, status: Member['status'] = 'active'): Member =>
  ({ id, name, email: `${id}@example.com`, companyId, role, brandIds, status })
const MEMBERS: Member[] = [
  person(YOU, 'Reza M.', null, 'global_admin'),
  person('ines', 'Ines Duarte', null, 'platform_manager'),
  person('kai', 'Kai Tanaka', null, 'platform_support'),
  person('simone', 'Simone Moreau', 'verre', 'owner'),
  person('theo', 'Theo Haddad', 'verre', 'catalogue', ['maison-verre']),
  person('juno', 'Juno Novak', 'verre', 'orders'),
  person('otto', 'Otto Lindqvist', 'nordlin', 'owner'),
  person('saskia', 'Saskia Rahimi', 'nordlin', 'admin'),
  person('dov', 'Dov Castellani', 'nordlin', 'finance'),
  person('lena', 'Lena Okafor', 'nordlin', 'viewer', ['studio-lin'], 'invited'),
]

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const tidy = (s: string) => s.trim().replace(/\s+/g, ' ')
const NOT_ALLOWED = 'Your role can’t do that.'

const emailError = (email: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? null : 'Enter a full email address, like name@company.com.'

/** The person being acted as, or you. Paused people and companies get no view. */
function actorOf(s: Pick<TeamState, 'members' | 'companies' | 'viewingAs'>): Member {
  const you = s.members.find((m) => m.id === YOU) ?? MEMBERS[0]
  const other = s.viewingAs && s.members.find((m) => m.id === s.viewingAs)
  if (!other || other.status === 'paused') return you
  const company = s.companies.find((c) => c.id === other.companyId)
  return company?.status === 'paused' ? you : other
}

export const useTeam = create<TeamState>()(persist((set, get) => {
  const me = () => actorOf(get())
  const logged = (text: string, companyId: string | null): Pick<TeamState, 'log'> => {
    const actor = me()
    const who = actor.id === YOU ? actor.name : `${MEMBERS[0].name} as ${actor.name}`
    return { log: [{ id: newId(), at: new Date().toISOString(), who, text, companyId }, ...get().log].slice(0, 200) }
  }

  /** A view that closed because access was paused must not reopen when it returns. */
  const ownView = () => (me().id === YOU ? { viewingAs: null } : {})

  const brandError = (name: string) => {
    if (!tidy(name)) return 'Give the brand a name.'
    if (get().brands.some((b) => same(b.name, name))) return `${tidy(name)} already belongs to a company.`
    return null
  }
  const companyError = (name: string, except?: string) => {
    if (!tidy(name)) return 'Give the company a name.'
    if (get().companies.some((c) => c.id !== except && same(c.name, name))) return `There is already a company called ${tidy(name)}.`
    return null
  }

  /** Keep only brands of this company; some roles always cover all of them. */
  const brandScope = (companyId: string | null, role: Role, ids: string[] | null) =>
    ROLES[role].allBrands || !ids ? null
      : ids.filter((id) => get().brands.some((b) => b.id === id && b.companyId === companyId))

  const accessError = (companyId: string | null, role: Role, ids: string[] | null) => {
    if (!grantable(me(), companyId).includes(role)) return `You can’t give someone the ${ROLES[role].label} role.`
    if (brandScope(companyId, role, ids)?.length === 0) return 'Choose at least one brand.'
    return null
  }

  return {
    companies: COMPANIES,
    brands: BRANDS,
    members: MEMBERS,
    log: [],
    viewingAs: null,

    addCompany: ({ name, brands, ownerName, ownerEmail }) => {
      if (!can(me(), 'companies.manage')) return { error: NOT_ALLOWED }
      const names = brands.map(tidy).filter(Boolean)
      const twice = names.find((n, i) => names.some((x, j) => j < i && same(x, n)))
      const error = companyError(name)
        ?? (names.length ? null : 'Add at least one brand.')
        ?? (twice ? `${twice} is listed twice.` : null)
        ?? names.map(brandError).find(Boolean)
        ?? (tidy(ownerName) ? null : 'Enter the owner’s name.')
        ?? emailError(ownerEmail)
      if (error) return { error }
      const id = newId()
      set((s) => ({
        companies: [...s.companies, { id, name: tidy(name), status: 'active' }],
        brands: [...s.brands, ...names.map((n) => ({ id: newId(), name: n, companyId: id }))],
        members: [...s.members, {
          id: newId(), name: tidy(ownerName), email: ownerEmail.trim().toLowerCase(),
          companyId: id, role: 'owner', brandIds: null, status: 'invited',
        }],
        ...logged(`added the company with ${names.join(', ')}, and invited ${tidy(ownerName)} as Owner`, id),
      }))
      return { id }
    },

    renameCompany: (id, name) => {
      if (!can(me(), 'companies.manage')) return NOT_ALLOWED
      const error = companyError(name, id)
      if (error) return error
      set((s) => ({
        companies: s.companies.map((c) => (c.id === id ? { ...c, name: tidy(name) } : c)),
        ...logged(`renamed the company to ${tidy(name)}`, id),
      }))
      return null
    },

    setCompanyStatus: (id, status) => {
      if (!can(me(), 'companies.manage')) return NOT_ALLOWED
      set((s) => ({
        companies: s.companies.map((c) => (c.id === id ? { ...c, status } : c)),
        ...ownView(),
        ...logged(status === 'paused' ? 'paused the company' : 'made the company active again', id),
      }))
      return null
    },

    addBrand: (companyId, name) => {
      if (!can(me(), 'companies.manage')) return NOT_ALLOWED
      const error = brandError(name)
      if (error) return error
      set((s) => ({
        brands: [...s.brands, { id: newId(), name: tidy(name), companyId }],
        ...logged(`added the brand ${tidy(name)}`, companyId),
      }))
      return null
    },

    removeBrand: (id) => {
      if (!can(me(), 'companies.manage')) return NOT_ALLOWED
      const brand = get().brands.find((b) => b.id === id)
      if (!brand) return null
      if (productCount(brand)) return `${brand.name} still has products, so it can’t be removed.`
      set((s) => ({
        brands: s.brands.filter((b) => b.id !== id),
        // Someone left with no brands sees nothing; they never fall back to all.
        members: s.members.map((m) => (m.brandIds ? { ...m, brandIds: m.brandIds.filter((x) => x !== id) } : m)),
        ...logged(`removed the brand ${brand.name}`, brand.companyId),
      }))
      return null
    },

    invite: (companyId, p) => {
      const error = accessError(companyId, p.role, p.brandIds)
        ?? (tidy(p.name) ? null : 'Enter their name.')
        ?? emailError(p.email)
        ?? (get().members.some((m) => m.companyId === companyId && same(m.email, p.email)) ? 'Someone here already uses that email.' : null)
      if (error) return error
      set((s) => ({
        members: [...s.members, {
          id: newId(), name: tidy(p.name), email: p.email.trim().toLowerCase(), companyId,
          role: p.role, brandIds: brandScope(companyId, p.role, p.brandIds), status: 'invited',
        }],
        ...logged(`invited ${tidy(p.name)} as ${ROLES[p.role].label}`, companyId),
      }))
      return null
    },

    updateMember: (id, { role, brandIds }) => {
      const m = get().members.find((x) => x.id === id)
      if (!m) return 'That person is no longer here.'
      const error = blocked(me(), m)
        ?? accessError(m.companyId, role, brandIds)
        ?? (role !== m.role && lastInCharge(get().members, m) ? `${m.name} is the only active ${ROLES[m.role].label.toLowerCase()}. Add another first.` : null)
      if (error) return error
      set((s) => ({
        members: s.members.map((x) => (x.id === id ? { ...x, role, brandIds: brandScope(m.companyId, role, brandIds) } : x)),
        ...logged(role === m.role ? `changed which brands ${m.name} can see` : `changed ${m.name} from ${ROLES[m.role].label} to ${ROLES[role].label}`, m.companyId),
      }))
      return null
    },

    setMemberStatus: (id, status) => {
      const m = get().members.find((x) => x.id === id)
      if (!m) return 'That person is no longer here.'
      const error = blocked(me(), m)
        ?? (status === 'paused' && lastInCharge(get().members, m) ? `${m.name} is the only active ${ROLES[m.role].label.toLowerCase()}. Add another first.` : null)
      if (error) return error
      set((s) => ({
        members: s.members.map((x) => (x.id === id ? { ...x, status } : x)),
        ...ownView(),
        ...logged(status === 'paused' ? `paused ${m.name}’s access` : `gave ${m.name} access again`, m.companyId),
      }))
      return null
    },

    removeMember: (id) => {
      const m = get().members.find((x) => x.id === id)
      if (!m) return null
      const error = blocked(me(), m)
        ?? (lastInCharge(get().members, m) ? `${m.name} is the only active ${ROLES[m.role].label.toLowerCase()}. Add another first.` : null)
      if (error) return error
      set((s) => ({ members: s.members.filter((x) => x.id !== id), ...logged(`removed ${m.name}`, m.companyId) }))
      return null
    },

    record: (text, companyId) => set(logged(text, companyId)),

    viewAs: (id) => {
      if (id === null) { set({ viewingAs: null }); return }
      const m = get().members.find((x) => x.id === id)
      if (!m || m.id === YOU || m.status === 'paused' || me().role !== 'global_admin' || me().id !== YOU) return
      set((s) => ({
        // There is no email in the demo, so opening their view stands in for accepting.
        ...(m.status === 'invited' ? {
          members: s.members.map((x) => (x.id === id ? { ...x, status: 'active' as const } : x)),
          ...logged(`accepted the invitation for ${m.name} (demo)`, m.companyId),
        } : {}),
        viewingAs: id,
      }))
    },
  }
}, { name: 'aistylo-admin', version: 1 }))

export interface Access {
  me: Member
  /** The company this person works for; undefined for the AIStylo team. */
  company?: Company
  /** True while looking at the admin as somebody else. */
  viewing: boolean
  can: (p: Permission) => boolean
  /** Brands whose products and orders this person may see. */
  brands: Brand[]
  sees: (p: Product) => boolean
}

/** What the current person may see and do. */
export function useAccess(): Access {
  const { members, companies, brands, viewingAs } = useTeam()
  return useMemo(() => {
    const me = actorOf({ members, companies, viewingAs })
    const mine = brands.filter((b) =>
      (me.companyId === null || b.companyId === me.companyId) && (!me.brandIds || me.brandIds.includes(b.id)))
    const names = new Set(mine.map((b) => b.name))
    return {
      me,
      company: companies.find((c) => c.id === me.companyId),
      viewing: me.id !== YOU,
      can: (p) => can(me, p),
      brands: mine,
      sees: (p) => names.has(p.brand),
    }
  }, [members, companies, brands, viewingAs])
}
