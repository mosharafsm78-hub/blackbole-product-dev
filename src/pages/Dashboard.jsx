import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles, Plus, ArrowRight } from 'lucide-react'
import { supabase, callAI } from '../lib/supabase'
import { STATUSES, CLASSIFICATIONS, statusLabel, timeAgo } from '../lib/constants'
import { Page, Stagger, Item, StatusTag } from '../components/ui'

export default function Dashboard() {
  const [models, setModels] = useState([])
  const [suppliers, setSuppliers] = useState(0)
  const [research, setResearch] = useState(0)
  const [activity, setActivity] = useState([])
  const [ai, setAi] = useState(null)

  useEffect(() => {
    supabase.from('models').select('id,code,name,status,classifications,created_at,updated_at,category').then(({ data }) => setModels(data || []))
    supabase.from('suppliers').select('id', { count: 'exact', head: true }).eq('active', true).then(({ count }) => setSuppliers(count || 0))
    supabase.from('research_items').select('id', { count: 'exact', head: true }).then(({ count }) => setResearch(count || 0))
    supabase.from('activity').select('*, models(name,code), suppliers(name), profiles(full_name)').order('created_at', { ascending: false }).limit(12).then(({ data }) => setActivity(data || []))
    callAI('status').then(setAi).catch(() => setAi({ ai: false }))
  }, [])

  const weekAgo = Date.now() - 7 * 864e5
  const active = models.filter((m) => !['launched', 'dropped'].includes(m.status))
  const sampling = models.filter((m) => ['sent_to_supplier', 'sampling', 'revision'].includes(m.status))
  const launchedWeek = models.filter((m) => m.status === 'launched' && new Date(m.updated_at) > weekAgo)
  const newWeek = models.filter((m) => new Date(m.created_at) > weekAgo)
  const byStatus = STATUSES.filter((s) => s.key !== 'dropped').map((s) => ({ ...s, n: models.filter((m) => m.status === s.key).length }))
  const maxN = Math.max(1, ...byStatus.map((s) => s.n))

  return (
    <Page title="Dashboard" sub="Where every new BlackBole model stands this week."
      actions={<>
        <Link className="btn ghost" to="/research"><Plus size={16} /> Add research</Link>
        <Link className="btn leather" to="/studio"><Sparkles size={16} /> New concepts</Link>
      </>}>
      {ai && !ai.ai && (
        <div className="notice" style={{ marginBottom: 16 }}>
          AI generation is off until the Claude API key is added. Everything else works now. See <Link to="/settings" style={{ fontWeight: 800, textDecoration: 'underline' }}>Settings</Link>.
        </div>
      )}
      <Stagger className="grid g4">
        <Item className="card stat"><div className="stat-label">In development</div><div className="stat-value">{active.length}</div><div className="stat-foot">{newWeek.length} new this week</div></Item>
        <Item className="card stat"><div className="stat-label">With suppliers</div><div className="stat-value">{sampling.length}</div><div className="stat-foot">Sent, sampling or revision</div></Item>
        <Item className="card stat"><div className="stat-label">Launched this week</div><div className="stat-value">{launchedWeek.length}</div><div className="stat-foot">Goal: at least 1 every week</div></Item>
        <Item className="card stat"><div className="stat-label">Library</div><div className="stat-value">{research}</div><div className="stat-foot">{suppliers} active suppliers</div></Item>
      </Stagger>

      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="card card-pad">
          <div className="row between"><h3>Pipeline</h3><Link to="/models" className="small" style={{ color: 'var(--leather)', fontWeight: 800 }}>Open board <ArrowRight size={12} /></Link></div>
          {byStatus.map((s) => (
            <div key={s.key} style={{ marginBottom: 10 }}>
              <div className="row between small" style={{ marginBottom: 4 }}><b>{s.label}</b><span className="muted">{s.n}</span></div>
              <div className="bar"><span style={{ width: `${(s.n / maxN) * 100}%`, transition: 'width .8s' }} /></div>
            </div>
          ))}
        </div>
        <div className="card card-pad">
          <h3>Classification</h3>
          <div className="tags" style={{ gap: 8 }}>
            {CLASSIFICATIONS.map((c) => {
              const n = models.filter((m) => (m.classifications || []).includes(c) && m.status !== 'dropped').length
              return <Link key={c} to={`/models?class=${encodeURIComponent(c)}`} className="tag" style={{ padding: '7px 12px', opacity: n ? 1 : .45 }}>{c} · {n}</Link>
            })}
          </div>
          <h3 style={{ marginTop: 22 }}>Recent activity</h3>
          {activity.length === 0 && <p className="muted small">Nothing yet. Start by adding suppliers and market research.</p>}
          {activity.map((a) => (
            <div key={a.id} className="row between small" style={{ padding: '7px 0', borderBottom: '1px solid var(--line)' }}>
              <span>
                <b>{a.profiles?.full_name || 'Someone'}</b> {a.action}
                {a.models && <> · <Link to={`/models/${a.model_id}`} style={{ color: 'var(--leather)', fontWeight: 700 }}>{a.models.name}</Link></>}
                {a.suppliers && <> · {a.suppliers.name}</>}
              </span>
              <span className="muted">{timeAgo(a.created_at)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card card-pad" style={{ marginTop: 16 }}>
        <h3>Recently updated models</h3>
        {models.length === 0 ? <p className="muted small">No models yet. Generate concepts in the Design Studio.</p> : (
          <table className="table">
            <tbody>
              {[...models].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)).slice(0, 8).map((m) => (
                <tr key={m.id}>
                  <td className="mono muted">{m.code}</td>
                  <td><Link to={`/models/${m.id}`} style={{ fontWeight: 800 }}>{m.name}</Link></td>
                  <td>{m.category}</td>
                  <td><StatusTag status={m.status} label={statusLabel(m.status)} /></td>
                  <td className="muted small">{timeAgo(m.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Page>
  )
}
