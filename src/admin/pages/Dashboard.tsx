import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { money, ordersFor, revenueFor, shortDate, stock as allStock, topQueries } from '../data'
import { useAccess } from '../team'

export default function Dashboard() {
  const { can, sees, brands, me } = useAccess()
  const { orders, series, stock } = useMemo(
    () => ({ orders: ordersFor(sees), series: revenueFor(sees), stock: allStock.filter((s) => sees(s.product)) }),
    [sees],
  )
  const revenue = series.reduce((a, d) => a + d.value, 0)
  const prev = revenue * 0.883
  const delta = ((revenue - prev) / prev) * 100

  const paid = orders.filter((o) => o.status !== 'refunded')
  const aov = paid.reduce((a, o) => a + o.total, 0) / (paid.length || 1)
  const lowStock = stock.filter((s) => s.stock <= 6).sort((a, b) => a.stock - b.stock)
  const bestSellers = [...stock].sort((a, b) => b.sold30d - a.sold30d).slice(0, 5)

  if (!stock.length) {
    return (
      <div className="aempty">
        <h1 className="apage-title">Nothing to show yet</h1>
        <p>{brands.length
          ? `Sales and stock appear here once products from ${brands.map((b) => b.name).join(' and ')} are on sale.`
          : 'No brands are assigned to you. Ask whoever manages your team.'}</p>
        {!!brands.length && can('products.edit') && <Link to="/admin/products/new" className="abtn">Add product</Link>}
      </div>
    )
  }

  return (
    <>
      <header className="apage-head">
        <div>
          <h1 className="apage-title">Dashboard</h1>
          <p className="apage-sub">{me.companyId === null ? 'All brands' : brands.map((b) => b.name).join(', ')} · last 30 days · Canadian dollars · sample figures</p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          {can('money.view') && <button className="abtn ghost">Export CSV</button>}
          {can('products.edit') && <Link to="/admin/products/new" className="abtn">Add product</Link>}
        </div>
      </header>

      {can('money.view') && <div className="stat-row">
        <Stat label="Revenue" value={money(revenue)} delta={delta} />
        <Stat label="Orders" value={String(orders.length)} delta={6.4} />
        <Stat label="Avg. order value" value={money(aov)} delta={2.1} />
        <Stat label="Stylist → cart" value="38.2%" delta={11.5} />
      </div>}

      {(can('money.view') || can('insights.view')) && <div className={`two-col ${can('money.view') && can('insights.view') ? '' : 'one'}`}>
        {can('money.view') && <section className="apanel">
          <div className="apanel-head">
            <h2 className="apanel-title">Revenue</h2>
            
          </div>
          <RevenueChart series={series} />
        </section>}

        {can('insights.view') && <section className="apanel">
          <div className="apanel-head">
            <h2 className="apanel-title">Top requests</h2>
            <Link to="/admin/insights" className="abtn ghost">All</Link>
          </div>
          <ul className="qlist">
            {topQueries.slice(0, 5).map((q) => (
              <li key={q.query}>
                <p>{q.query}</p>
                <div className="qlist-meta">
                  <span>{q.count}×</span>
                  <div className={`meter ${q.avgMatch >= 80 ? 'good' : q.avgMatch >= 60 ? 'warn' : 'bad'}`}>
                    <i style={{ width: `${q.avgMatch}%` }} />
                  </div>
                  <span>{q.avgMatch}%</span>
                </div>
              </li>
            ))}
          </ul>
        </section>}
      </div>}

      <div className={`two-col ${can('orders.view') ? '' : 'one'}`} style={{ marginTop: 16 }}>
        {can('orders.view') && <section className="apanel">
          <div className="apanel-head">
            <h2 className="apanel-title">Recent orders</h2>
            <Link to="/admin/orders" className="abtn ghost">View all</Link>
          </div>
          <div className="atable-wrap">
            <table className="atable">
              <thead>
                <tr><th>Order</th>{can('customers.contact') && <th>Customer</th>}<th>Date</th><th>Status</th><th className="num">Total</th></tr>
              </thead>
              <tbody>
                {orders.slice(0, 6).map((o) => (
                  <tr key={o.id}>
                    <td data-label=""><strong>{o.id}</strong></td>
                    {can('customers.contact') && <td data-label="Customer">{o.customer}</td>}
                    <td className="muted" data-label="Date">{shortDate(o.placedAt)}</td>
                    <td data-label="Status"><span className={`pill ${o.status}`}>{o.status}</span></td>
                    <td className="num" data-label="Total">{money(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>}

        <section className="apanel">
          <div className="apanel-head">
            <h2 className="apanel-title">Low stock</h2>
            <span className="pill draft">{lowStock.length}</span>
          </div>
          {lowStock.length ? (
            <ul className="slist">
              {lowStock.slice(0, 6).map((s) => (
                <li key={s.product.id}>
                  <img src={s.product.image} alt="" />
                  <div>
                    <strong>{s.product.name}</strong>
                    <span>{s.product.brand}</span>
                  </div>
                  <b className={s.stock <= 2 ? 'crit' : ''}>{s.stock}</b>
                </li>
              ))}
            </ul>
          ) : <p className="aempty">Everything well stocked.</p>}

          <div className="apanel-head" style={{ marginTop: 22 }}>
            <h2 className="apanel-title">Best sellers</h2>
          </div>
          <ul className="slist">
            {bestSellers.map((s) => (
              <li key={s.product.id}>
                <img src={s.product.image} alt="" />
                <div>
                  <strong>{s.product.name}</strong>
                  <span>{money(s.product.price)}</span>
                </div>
                <b>{s.sold30d}</b>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}

function Stat({ label, value, delta }: { label: string; value: string; delta: number }) {
  const up = delta >= 0
  return (
    <div className="stat">
      <p className="stat-label">{label}</p>
      <p className="stat-value">{value}</p>
      <span className={`stat-delta ${up ? 'up' : 'down'}`}>
        {up ? '▲' : '▼'} {Math.abs(delta).toFixed(1)}% vs. prior 30d
      </span>
    </div>
  )
}

/** Inline area chart — no charting library, so nothing loads from a CDN. */
function RevenueChart({ series }: { series: { date: Date; value: number }[] }) {
  const w = 640, h = 190, pad = 6
  const vals = series.map((d) => d.value)
  const max = Math.max(...vals) * 1.08
  const min = Math.min(...vals) * 0.85
  const x = (i: number) => (i / (vals.length - 1)) * (w - pad * 2) + pad
  const y = (v: number) => h - pad - ((v - min) / (max - min)) * (h - pad * 2)

  const line = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const area = `${line} L${x(vals.length - 1).toFixed(1)},${h} L${x(0).toFixed(1)},${h} Z`

  return (
    <>
      <svg className="chart" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img"
        aria-label={`Revenue over the last 30 days, ${money(vals.reduce((a, b) => a + b, 0))} total`}>
        <defs>
          <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--a-accent)" stopOpacity=".22" />
            <stop offset="1" stopColor="var(--a-accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((t) => (
          <line key={t} x1="0" x2={w} y1={h * t} y2={h * t} stroke="var(--a-line)" strokeWidth="1" />
        ))}
        <path d={area} fill="url(#rev)" />
        <path d={line} fill="none" stroke="var(--a-accent)" strokeWidth="1.8"
          strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <circle cx={x(vals.length - 1)} cy={y(vals[vals.length - 1])} r="3.4" fill="var(--a-accent)" />
      </svg>
      <div className="chart-x">
        <span>{shortDate(series[0].date)}</span>
        <span>{shortDate(series[14].date)}</span>
        <span>{shortDate(series[29].date)}</span>
      </div>
    </>
  )
}
