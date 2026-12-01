import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { Sparkles, Search, LayoutGrid, List, Images } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { STATUSES, CLASSIFICATIONS, CATEGORIES, statusLabel, taka, timeAgo } from '../lib/constants'
import { Page, ClassTags, ScoreBadge, StatusTag, Spinner, Svg } from '../components/ui'

export default function Pipeline() {
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const [models, setModels] = useState([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState(() => { try { return localStorage.getItem('bb-pipeline-view') || 'gallery' } catch { return 'gallery' } })
  const pickView = (v) => { setView(v); try { localStorage.setItem('bb-pipeline-view', v) } catch {} }
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [showDropped, setShowDropped] = useState(false)
  const cls = params.get('class') || ''

  useEffect(() => {
    supabase.from('models').select('id,code,name,category,gender,season,status,classifications,uniqueness_score,hero_score,target_price,estimated_cost,images,sketch_svg,updated_at,market_fit,suppliers!models_assigned_supplier_id_fkey(name),quotes(status,price_per_pair,suppliers(name))')
      .order('updated_at', { ascending: false }).then(({ data }) => { setModels(data || []); setLoading(false) })
  }, [])

  const shown = useMemo(() => models.filter((m) =>
    (!cls || (m.classifications || []).includes(cls)) && (!cat || m.category === cat) &&
    (!q || `${m.name} ${m.code}`.toLowerCase().includes(q.toLowerCase()))
  ), [models, cls, cat, q])

  const cols = STATUSES.filter((s) => showDropped || s.key !== 'dropped')

  return (
    <Page title="Model Pipeline" sub="Every model from idea to launch."
      actions={<Link className="btn leather" to="/studio"><Sparkles size={16} /> New concepts</Link>}>
      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <div className="row wrap" style={{ gap: 10 }}>
          <div style={{ position: 'relative', flex: '1 1 220px' }}>
            <Search size={15} style={{ position: 'absolute', left: 11, top: 11, color: 'var(--ink-3)' }} />
            <input className="input" style={{ paddingLeft: 34 }} placeholder="Search name or code" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="input" style={{ width: 170 }} value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">All categories</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className="input" style={{ width: 200 }} value={cls} onChange={(e) => setParams(e.target.value ? { class: e.target.value } : {})}>
            <option value="">All classifications</option>{CLASSIFICATIONS.map((c) => <option key={c}>{c}</option>)}
          </select>
          <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={showDropped} onChange={(e) => setShowDropped(e.target.checked)} /> Show dropped</label>
          <div className="row" style={{ gap: 4, marginLeft: 'auto' }}>
            {[['gallery', Images, 'Gallery'], ['board', LayoutGrid, 'Stage board'], ['list', List, 'List']].map(([k, I, t]) => (
              <button key={k} title={t} className="icon-btn" style={view === k ? { background: 'var(--paper-2)', color: 'var(--ink)' } : {}} onClick={() => pickView(k)}><I size={17} /></button>
            ))}
          </div>
        </div>
      </div>

      {loading ? <div className="empty"><Spinner /></div> : view === 'gallery' ? (
        <Gallery models={shown.filter((m) => showDropped || m.status !== 'dropped')} />
      ) : view === 'board' ? (
        <div className="board">
          {cols.map((s) => {
            const list = shown.filter((m) => m.status === s.key)
            return (
              <div key={s.key} className="col">
                <div className="col-head">{s.label}<span>{list.length}</span></div>
                {list.map((m) => (
                  <Link key={m.id} to={`/models/${m.id}`} className="mcard manila">
                    <div className="mcard-thumb">
                      {m.images?.[0] ? <img src={m.images[0]} alt="" loading="lazy" decoding="async" /> : m.sketch_svg ? <Svg markup={m.sketch_svg} className="" /> : <span className="small muted">No sketch yet</span>}
                    </div>
                    <div className="row between"><span className="code">{m.code}</span><span style={{ marginRight: 16 }} title="Hero score"><ScoreBadge score={m.hero_score ?? m.uniqueness_score} /></span></div>
                    <div className="mcard-name">{m.name}</div>
                    <div className="small muted" style={{ marginBottom: 6 }}>{[m.category, m.gender, m.suppliers?.name].filter(Boolean).join(', ')}</div>
                    <ClassTags list={m.classifications} />
                    <SentTo m={m} compact />
                  </Link>
                ))}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="card">
          <table className="table">
            <thead><tr><th>Code</th><th>Model</th><th>Category</th><th>Status</th><th>Classification</th><th>Supplier</th><th>Sent to</th><th>Target price</th><th>Hero score</th><th>Updated</th></tr></thead>
            <tbody>
              {shown.filter((m) => showDropped || m.status !== 'dropped').map((m) => (
                <tr key={m.id} className="click" onClick={() => nav(`/models/${m.id}`)}>
                  <td className="code">{m.code}</td>
                  <td><b>{m.name}</b></td>
                  <td>{m.category}</td>
                  <td><StatusTag status={m.status} label={statusLabel(m.status)} /></td>
                  <td><ClassTags list={m.classifications} /></td>
                  <td>{m.suppliers?.name || '—'}</td>
                  <td>{(m.quotes || []).length ? <SentTo m={m} compact /> : <span className="muted">—</span>}</td>
                  <td>{taka(m.target_price)}</td>
                  <td><ScoreBadge score={m.hero_score} /></td>
                  <td className="small muted">{timeAgo(m.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && <div className="empty">No models match.</div>}
        </div>
      )}
    </Page>
  )
}

// Campaigns in launch order, so the gallery reads like the year's plan.
const CAMPAIGNS = [
  ['winter', 'Winter', 'Launching December', (c) => /^winter/.test(c)],
  ['wedding', 'Wedding season', 'December to January', (c) => /wedding/.test(c)],
  ['extreme', 'Extreme winter', 'Launching January', (c) => /extreme/.test(c)],
  ['office', 'New year office', 'Launching January', (c) => /new year/.test(c)],
  ['eid', 'Eid ul-Fitr', 'Launching at the start of Ramadan (February)', (c) => /eid/.test(c)],
  ['boishakh', 'Pohela Boishakh', 'Launching late March', (c) => /boishakh/.test(c)],
  ['summer', 'Summer', 'Launching April', (c) => /summer/.test(c)],
  ['monsoon', 'Monsoon', 'Launching late May', (c) => /monsoon/.test(c)],
]
const campaignOf = (m) => {
  const c = (m.market_fit?.campaign || '').toLowerCase()
  return CAMPAIGNS.find((k) => k[3](c)) || ['other', 'No campaign yet', 'Set a campaign on the model', () => true]
}

function Gallery({ models }) {
  if (!models.length) return <div className="card"><div className="empty">No models match.</div></div>
  const groups = [...CAMPAIGNS, ['other', 'No campaign yet', 'Set a campaign on the model']]
    .map(([key, label, when]) => ({ key, label, when, list: models.filter((m) => campaignOf(m)[0] === key) }))
    .filter((g) => g.list.length)
  return groups.map((g) => (
    <section key={g.key} className="gal-group">
      <div className="gal-head"><h2>{g.label}</h2><span>{g.when} · {g.list.length} model{g.list.length === 1 ? '' : 's'}</span></div>
      <div className="gal-grid">{g.list.map((m) => <ShoeCard key={m.id} m={m} />)}</div>
    </section>
  ))
}

// Which suppliers a design went to, and where each one stands
function SentTo({ m, compact }) {
  const qs = (m.quotes || []).filter((q) => q.suppliers?.name)
  if (!qs.length) return null
  const order = { quoted: 0, sent: 1, declined: 2 }
  return (
    <div className={`sent-to${compact ? ' compact' : ''}`}>
      <span className="sent-label">Sent to</span>
      {[...qs].sort((a, b) => order[a.status] - order[b.status]).map((q, k) => (
        <span key={k} className={`sent-chip ${q.status}`} title={q.status === 'sent' ? 'Waiting for quote' : q.status === 'declined' ? 'Declined' : 'Quoted'}>
          {q.suppliers.name}{q.status === 'quoted' && q.price_per_pair ? ` ${taka(q.price_per_pair)}` : q.status === 'sent' ? ' · waiting' : ''}
        </span>
      ))}
    </div>
  )
}

function ShoeCard({ m }) {
  const imgs = m.images || []
  const [i, setI] = useState(0)
  const [active, setActive] = useState(false)
  const edition = m.market_fit?.edition
  return (
    <Link to={`/models/${m.id}`} className="shoe" onMouseEnter={() => setActive(true)} onFocus={() => setActive(true)} onMouseLeave={() => setI(0)}>
      <div className="shoe-photo">
        {imgs[i] ? <img src={imgs[i]} alt={m.name} loading="lazy" decoding="async" /> : m.sketch_svg ? <Svg markup={m.sketch_svg} className="" /> : <span className="small muted">No pictures yet</span>}
        {edition && <span className={`shoe-edition ${edition.toLowerCase()}`}>{edition === 'Test' ? 'Test run' : `${edition} edition`}</span>}
        <span className="shoe-score"><ScoreBadge score={m.hero_score ?? m.uniqueness_score} /></span>
      </div>
      {imgs.length > 1 && (
        <div className="shoe-thumbs" onClick={(e) => e.preventDefault()}>
          {imgs.slice(0, 7).map((src, k) => (
            <button key={k} type="button" className={k === i ? 'on' : ''} onMouseEnter={() => setI(k)} onClick={() => setI(k)} aria-label={`Picture ${k + 1}`}>
              {active && <img src={src} alt="" decoding="async" />}
            </button>
          ))}
        </div>
      )}
      <div className="shoe-body">
        <div className="row between"><span className="code">{m.code}</span><span className="shoe-price">{taka(m.target_price)}</span></div>
        <div className="shoe-name">{m.name}</div>
        <div className="small muted">{[m.category, statusLabel(m.status), m.suppliers?.name].filter(Boolean).join(' · ')}</div>
        {m.market_fit?.launch && <div className="small shoe-launch">{m.market_fit.launch}</div>}
        <SentTo m={m} />
      </div>
    </Link>
  )
}
