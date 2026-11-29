import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { Sparkles, Search, LayoutGrid, List } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { STATUSES, CLASSIFICATIONS, CATEGORIES, statusLabel, taka, timeAgo } from '../lib/constants'
import { Page, ClassTags, ScoreBadge, StatusTag, Spinner, Svg } from '../components/ui'

export default function Pipeline() {
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const [models, setModels] = useState([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState('board')
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [showDropped, setShowDropped] = useState(false)
  const cls = params.get('class') || ''

  useEffect(() => {
    supabase.from('models').select('id,code,name,category,gender,season,status,classifications,uniqueness_score,hero_score,target_price,estimated_cost,images,sketch_svg,updated_at,suppliers(name)')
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
            <button className={`icon-btn ${view === 'board' ? 'on' : ''}`} style={view === 'board' ? { background: 'var(--paper-2)', color: 'var(--ink)' } : {}} onClick={() => setView('board')}><LayoutGrid size={17} /></button>
            <button className="icon-btn" style={view === 'list' ? { background: 'var(--paper-2)', color: 'var(--ink)' } : {}} onClick={() => setView('list')}><List size={17} /></button>
          </div>
        </div>
      </div>

      {loading ? <div className="empty"><Spinner /></div> : view === 'board' ? (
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
                  </Link>
                ))}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="card">
          <table className="table">
            <thead><tr><th>Code</th><th>Model</th><th>Category</th><th>Status</th><th>Classification</th><th>Supplier</th><th>Target price</th><th>Hero score</th><th>Updated</th></tr></thead>
            <tbody>
              {shown.filter((m) => showDropped || m.status !== 'dropped').map((m) => (
                <tr key={m.id} className="click" onClick={() => nav(`/models/${m.id}`)}>
                  <td className="code">{m.code}</td>
                  <td><b>{m.name}</b></td>
                  <td>{m.category}</td>
                  <td><StatusTag status={m.status} label={statusLabel(m.status)} /></td>
                  <td><ClassTags list={m.classifications} /></td>
                  <td>{m.suppliers?.name || '—'}</td>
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
