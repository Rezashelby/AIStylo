import { describe, expect, it } from 'vitest'
import { check, num, toSpec, type Draft } from '@/admin/draft'
import { fitSpec } from '@/lib/fit'

const draft = (d: Partial<Draft> = {}): Draft => ({
  id: 'x', brandId: 'maison-verre', name: 'Shirt', slot: 'top', price: '120', color: '#ffffff', colorName: 'White',
  material: '', description: 'A shirt.', occasions: ['work'], seasons: ['summer'], formality: 3,
  tags: ['everyday', 'classic', 'straight'], photos: [{ src: 'a', warn: null }],
  rows: [['S', '48'], ['M', '51'], ['L', '54']].map(([size, chest]) => ({ size, stock: '3', parts: { chest } })),
  unmeasured: false, unit: 'cm', extras: [], madeFor: { size: 'M', parts: { chest: '92' } },
  stretch: 0, hem: false, drawstring: false, status: 'draft', note: '', updatedAt: '', updatedBy: '', ...d,
})
const rows = (...w: string[]) => w.map((chest, i) => ({ size: 'SML'[i], stock: '3', parts: { chest } }))
const problems = (d: Draft) => check(d).filter((i) => i.level === 'fix').map((i) => i.text)

describe('a brand’s product', () => {
  it('passes when complete, and its flat widths become real measurements', () => {
    expect(problems(draft())).toEqual([])
    const spec = toSpec(draft())!
    expect(spec.parts.chest).toEqual({ cm: [96, 102, 108], room: 10 })
    expect(fitSpec({ units: 'metric', chest: 92 }, 'top', spec, ['S', 'M', 'L'])?.best).toBe('M')
  })
  it('catches inches typed as centimetres, and the other way round', () => {
    expect(problems(draft({ rows: rows('19', '20', '21') })).join()).toMatch(/Are these inches/)
    expect(problems(draft({ unit: 'in', rows: rows('48', '51', '54'), madeFor: { size: 'M', parts: { chest: '36' } } })).join()).toMatch(/Are these centimetres/)
  })
  it('catches a width measured all the way round', () => {
    expect(problems(draft({ rows: rows('96', '102', '108') })).join()).toMatch(/flat width/)
  })
  it('catches sizes in the wrong order or listed twice', () => {
    expect(problems(draft({ rows: rows('51', '48', '54') })).join()).toMatch(/Smaller than S/)
    expect(problems(draft({ rows: draft().rows.map((r) => ({ ...r, size: 'M' })) })).join()).toMatch(/listed twice/)
  })
  it('gives no size advice until the measurements are right', () => {
    expect(toSpec(draft({ rows: rows('51', '48', '54') }))).toBeNull()
    expect(toSpec(draft({ unmeasured: true }))).toBeNull()
  })
  it('requires the tags the stylist needs', () => {
    expect(check(draft({ tags: [] })).filter((i) => i.field.startsWith('tags-') && i.level === 'fix')).toHaveLength(3)
  })
  it('reads numbers typed with a comma', () => {
    expect([num('48,5'), num(''), num('abc')]).toEqual([48.5, null, NaN])
  })
})

describe('who may do what', () => {
  const team = async () => (await import('@/admin/team')).useTeam
  const guest = { name: 'New Person', email: 'new@example.com', brandIds: null }

  it('lets an owner invite in their own company only', async () => {
    const t = await team()
    t.getState().viewAs('simone')
    expect(t.getState().invite('verre', { ...guest, role: 'admin' })).toBeNull()
    expect(t.getState().invite('nordlin', { ...guest, role: 'admin' })).toBeTruthy()
    expect(t.getState().invite(null, { ...guest, role: 'global_admin' })).toBeTruthy()
  })
  it('stops an admin from creating or changing owners', async () => {
    const t = await team()
    t.getState().viewAs('saskia')
    expect(t.getState().invite('nordlin', { ...guest, role: 'owner' })).toBeTruthy()
    expect(t.getState().removeMember('otto')).toBeTruthy()
    expect(t.getState().updateMember('saskia', { role: 'owner', brandIds: null })).toBeTruthy()
  })
  it('gives every other company role no say over people or companies', async () => {
    for (const id of ['theo', 'juno', 'dov', 'lena']) {
      const t = await team()
      t.getState().viewAs(null)
      t.getState().viewAs(id)
      expect(t.getState().viewingAs).toBe(id)
      const m = t.getState().members.find((x) => x.id === id)!
      expect(t.getState().invite(m.companyId, { ...guest, role: 'viewer' }), id).toBeTruthy()
      expect(t.getState().setCompanyStatus(m.companyId!, 'paused'), id).toBeTruthy()
    }
  })
  it('never leaves a company without an owner', async () => {
    const t = await team()
    expect(t.getState().removeMember('simone')).toMatch(/only active owner/)
    expect(t.getState().setMemberStatus('simone', 'paused')).toMatch(/only active owner/)
  })
  it('never falls back to all brands when someone’s only brand is removed', async () => {
    const t = await team()
    expect(t.getState().addBrand('verre', 'Empty Brand')).toBeNull()
    const id = t.getState().brands.find((b) => b.name === 'Empty Brand')!.id
    expect(t.getState().updateMember('theo', { role: 'catalogue', brandIds: [id] })).toBeNull()
    expect(t.getState().removeBrand(id)).toBeNull()
    expect(t.getState().members.find((m) => m.id === 'theo')!.brandIds).toEqual([])
  })
  it('does not reopen a view that closed when the company was paused', async () => {
    const t = await team()
    t.getState().viewAs('simone')
    t.getState().viewAs(null)
    t.getState().setCompanyStatus('verre', 'paused')
    t.getState().viewAs('simone')
    t.getState().setCompanyStatus('verre', 'active')
    expect(t.getState().viewingAs).toBeNull()
  })
})
