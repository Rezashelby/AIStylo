import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { money, stock as allStock } from '../data'
import { useAccess } from '../team'
import { STATUS, asProduct, stockOf, useProducts, type ProductStatus } from '../products'
import type { Slot } from '@/types'

type SortKey = 'name' | 'price' | 'stock' | 'sold'

export default function Products() {
  const { can, sees, brands } = useAccess()
  const mayEdit = can('products.edit')
  const added = useProducts((s) => s.items)
  const [status, setStatus] = useState<ProductStatus | 'all'>('all')
  const stock = useMemo(() => [
    ...added.filter((d) => brands.some((b) => b.id === d.brandId)).map((d) => ({
      product: asProduct(d, brands.find((b) => b.id === d.brandId)!.name), stock: stockOf(d), sold30d: 0, added: d.status as ProductStatus | null,
    })),
    ...allStock.filter((s) => sees(s.product)).map((s) => ({ ...s, added: null })),
  ], [added, brands, sees])
  const waiting = stock.filter((s) => s.added === 'review').length
  const [q, setQ] = useState('')
  const [slot, setSlot] = useState<Slot | 'all'>('all')
  const [brand, setBrand] = useState('all')
  const [sort, setSort] = useState<SortKey>('sold')
  const [selected, setSelected] = useState<string[]>([])

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    let out = stock.filter(
      (s) =>
        (status === 'all' || (s.added ?? 'live') === status) &&
        (slot === 'all' || s.product.slot === slot) &&
        (brand === 'all' || s.product.brand === brand) &&
        (!term ||
          s.product.name.toLowerCase().includes(term) ||
          s.product.brand.toLowerCase().includes(term) ||
          s.product.tags.some((t) => t.includes(term))),
    )
    const by: Record<SortKey, (a: typeof out[0], b: typeof out[0]) => number> = {
      name:  (a, b) => a.product.name.localeCompare(b.product.name),
      price: (a, b) => b.product.price - a.product.price,
      stock: (a, b) => a.stock - b.stock,
      // New ones first: they have sold nothing yet, and are what you came to work on.
      sold:  (a, b) => Number(!!b.added) - Number(!!a.added) || b.sold30d - a.sold30d,
    }
    return [...out].sort(by[sort])
  }, [stock, q, slot, brand, sort, status])

  const allChecked = rows.length > 0 && selected.length === rows.length
  const toggleAll = () => setSelected(allChecked ? [] : rows.map((r) => r.product.id))
  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  return (
    <>
      <header className="apage-head">
        <div>
          <h1 className="apage-title">Products</h1>
          <p className="apage-sub">{stock.length} {stock.length === 1 ? 'product' : 'products'} · {stock.filter((s) => s.stock === 0 && s.added === null).length} out of stock{waiting > 0 && ` · ${waiting} waiting for approval`}</p>
        </div>
        {mayEdit && <div className="row" style={{ gap: 8 }}>
          <button className="abtn ghost">Import</button>
          <Link to="/admin/products/new" className="abtn">Add product</Link>
        </div>}
      </header>

      <div className="atoolbar">
        <input
          className="afield" placeholder="Search products…"
          value={q} onChange={(e) => setQ(e.target.value)} style={{ minWidth: 220 }}
          aria-label="Search products"
        />
        <select className="afield" value={slot} onChange={(e) => setSlot(e.target.value as Slot | 'all')} aria-label="Filter by category">
          <option value="all">All categories</option>
          {['top','bottom','dress','outerwear','shoes','bag','accessory'].map((s) => (
            <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>
          ))}
        </select>
        {brands.length > 1 && <select className="afield" value={brand} onChange={(e) => setBrand(e.target.value)} aria-label="Filter by brand">
          <option value="all">All brands</option>
          {brands.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}
        </select>}
        <select className="afield" value={status} onChange={(e) => setStatus(e.target.value as ProductStatus | 'all')} aria-label="Filter by status">
          <option value="all">Any status</option>
          {(Object.keys(STATUS) as ProductStatus[]).map((x) => <option key={x} value={x}>{STATUS[x].label}</option>)}
        </select>
        <span className="aspacer" />
        {selected.length > 0 && (
          <>
            <span className="apage-sub">{selected.length} selected</span>
            <button className="abtn ghost">Archive</button>
            <button className="abtn ghost">Edit stock</button>
          </>
        )}
        <select className="afield" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort">
          <option value="sold">Best selling</option>
          <option value="stock">Lowest stock</option>
          <option value="price">Highest price</option>
          <option value="name">Name A–Z</option>
        </select>
      </div>

      <section className="apanel" style={{ padding: '16px 4px 4px' }}>
        <div className="atable-wrap">
          <table className="atable">
            <thead>
              <tr>
                {mayEdit && <th style={{ width: 34 }}>
                  <label className="hit">
                    <input type="checkbox" checked={allChecked} onChange={toggleAll} aria-label="Select all" />
                  </label>
                </th>}
                <th>Product</th>
                <th>Category</th>
                <th>Dress code</th>
                <th>Stock</th>
                <th className="num">Sold 30d</th>
                <th className="num">Price</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.product.id}>
                  {mayEdit && <td data-label="" className="cell-select">
                    <label className="hit">
                      <input
                        type="checkbox" checked={selected.includes(s.product.id)}
                        onChange={() => toggle(s.product.id)}
                        aria-label={`Select ${s.product.name}`}
                      />
                    </label>
                  </td>}
                  <td data-label="">
                    <div className="cell-product">
                      {s.product.image ? <img src={s.product.image} alt="" /> : <span className="noimg" />}
                      <div>
                        <strong>{s.added && mayEdit ? <Link className="alink" to={`/admin/products/${s.product.id}`}>{s.product.name}</Link> : s.product.name}</strong>
                        <span>{s.product.brand}{s.product.colorName && ` · ${s.product.colorName}`}</span>
                      </div>
                    </div>
                  </td>
                  <td style={{ textTransform: 'capitalize' }} data-label="Category">{s.product.slot}</td>
                  <td data-label="Dress code">{'●'.repeat(s.product.formality)}<span style={{ color: 'var(--a-line)' }}>{'●'.repeat(5 - s.product.formality)}</span></td>
                  <td data-label="Stock">
                    <div className="stock-cell">
                      <div className={`meter ${s.stock > 15 ? 'good' : s.stock > 5 ? 'warn' : 'bad'}`}>
                        <i style={{ width: `${Math.min(100, (s.stock / 46) * 100)}%` }} />
                      </div>
                      <span>{s.stock}</span>
                    </div>
                  </td>
                  <td className="num" data-label="Sold 30d">{s.sold30d}</td>
                  <td className="num" data-label="Price">{money(s.product.price)}</td>
                  <td data-label="Status">
                    {s.added
                      ? <span className={`pill ${STATUS[s.added].pill}`}>{STATUS[s.added].label}</span>
                      : <span className={`pill ${s.stock === 0 ? 'draft' : 'live'}`}>{s.stock === 0 ? 'Sold out' : 'Live'}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <p className="aempty">{stock.length ? 'No products match those filters.' : 'No products yet.'}</p>}
      </section>
    </>
  )
}
