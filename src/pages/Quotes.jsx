import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { taka, timeAgo } from '../lib/constants'
import { marginFor } from '../lib/match'
import { Page, Spinner } from '../components/ui'

export default function Quotes() {
  const [all, setAll] = useState([])
  const quotes = useMemo(() => all.filter((q) => q.status === 'quoted' && q.price_per_pair != null), [all])
  const waiting = useMemo(() => all.filter((q) => q.status === 'sent'), [all])
  const [pricing, setPricing] = useState({ target_margin_pct: 45, overhead_per_pair: 150 })
  const [loading, setLoading] = useState(true)
  const [onlyLow, setOnlyLow] = useState(false)

  useEffect(() => {
    supabase.from('quotes').select('*, suppliers(id,name), models(id,name,code,target_price,category)').order('created_at', { ascending: false })
      .then(({ data }) => { setAll(data || []); setLoading(false) })
    supabase.from('settings').select('value').eq('key', 'pricing').maybeSingle().then(({ data }) => data && setPricing(data.value))
  }, [])

  const rows = useMemo(() => quotes.map((q) => ({ ...q, margin: marginFor(q.models?.target_price, q.price_per_pair, pricing.overhead_per_pair) }))
    .filter((q) => !onlyLow || (q.margin !== null && q.margin < pricing.target_margin_pct)), [quotes, pricing, onlyLow])

  const bySupplier = useMemo(() => {
    const g = {}
    quotes.forEach((q) => {
      const k = q.suppliers?.name || '—'
      g[k] ??= { n: 0, sum: 0, chosen: 0 }
      g[k].n++; g[k].sum += Number(q.price_per_pair); if (q.chosen) g[k].chosen++
    })
    return Object.entries(g).sort((a, b) => b[1].n - a[1].n)
  }, [quotes])

  return (
    <Page title="Quotes & Margins" sub={`Every supplier price, checked against the pricing standard: the factory price can be at most ${100 - pricing.target_margin_pct}% of the selling price.`}>
      {loading ? <div className="empty"><Spinner /></div> : <>
        <div className="grid g4" style={{ marginBottom: 16 }}>
          {bySupplier.slice(0, 4).map(([name, v]) => (
            <div key={name} className="card stat">
              <div className="stat-label">{name}</div>
              <div className="stat-value" style={{ fontSize: 34 }}>{taka(v.sum / v.n)}</div>
              <div className="stat-foot">average of {v.n} quotes, chosen {v.chosen} times</div>
            </div>
          ))}
        </div>
        {waiting.length > 0 && (
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-pad" style={{ paddingBottom: 0 }}><h3 style={{ margin: 0 }}>Waiting for a quote ({waiting.length})</h3></div>
            <table className="table">
              <thead><tr><th>Model</th><th>Sent to</th><th>Sent</th><th>Note</th></tr></thead>
              <tbody>
                {waiting.map((q) => (
                  <tr key={q.id}>
                    <td><Link to={`/models/${q.models?.id}`} style={{ fontWeight: 800 }}>{q.models?.name}</Link> <span className="mono muted">{q.models?.code}</span></td>
                    <td><Link to={`/suppliers/${q.suppliers?.id}`}>{q.suppliers?.name}</Link></td>
                    <td className="small muted">{timeAgo(q.sent_at || q.created_at)}</td>
                    <td className="small muted">{q.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="card">
          <div className="row between card-pad" style={{ paddingBottom: 0 }}>
            <h3 style={{ margin: 0 }}>All quotes</h3>
            <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} /> Only below margin target</label>
          </div>
          {rows.length === 0 ? <div className="empty">No quotes yet. Add them from a model's Quotes tab when suppliers reply.</div> : (
            <table className="table">
              <thead><tr><th>Model</th><th>Supplier</th><th>Price / pair</th><th>Target price</th><th>Gross margin</th><th>Sample</th><th>Date</th></tr></thead>
              <tbody>
                {rows.map((q) => (
                  <tr key={q.id}>
                    <td><Link to={`/models/${q.models?.id}`} style={{ fontWeight: 800 }}>{q.models?.name}</Link> <span className="mono muted">{q.models?.code}</span> {q.chosen && <span className="tag leather">Chosen</span>}</td>
                    <td><Link to={`/suppliers/${q.suppliers?.id}`}>{q.suppliers?.name}</Link></td>
                    <td><b>{taka(q.price_per_pair)}</b></td>
                    <td>{taka(q.models?.target_price)}</td>
                    <td>{q.margin === null ? '—' : <span className={`tag ${q.margin >= pricing.target_margin_pct ? 'olive' : 'red'}`}>{q.margin}%</span>}</td>
                    <td className="small">{q.sample_charge ? taka(q.sample_charge) : '—'}{q.sample_days ? `, ${q.sample_days} days` : ''}</td>
                    <td className="small muted">{timeAgo(q.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </>}
    </Page>
  )
}
