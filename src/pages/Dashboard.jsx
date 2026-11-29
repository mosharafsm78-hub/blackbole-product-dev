import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, callAI } from '../lib/supabase'
import { STATUSES, CLASSIFICATIONS, statusLabel, timeAgo } from '../lib/constants'
import { Page, StatusTag } from '../components/ui'

const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`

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
  const withSuppliers = models.filter((m) => ['sent_to_supplier', 'sampling', 'revision'].includes(m.status))
  const launchedWeek = models.filter((m) => m.status === 'launched' && new Date(m.updated_at) > weekAgo)
  const stages = STATUSES.filter((s) => s.key !== 'dropped').map((s) => ({ ...s, n: models.filter((m) => m.status === s.key).length }))

  // What the team should do next, based on where things stand
  const next = suppliers === 0 ? { text: 'Add your suppliers and what each one can make.', to: '/suppliers', cta: 'Add suppliers' }
    : research === 0 ? { text: 'Add market research so new concepts are checked against what already sells.', to: '/research', cta: 'Add research' }
    : active.length === 0 ? { text: 'Start this week’s models in the design studio.', to: '/studio', cta: 'Open design studio' }
    : launchedWeek.length === 0 ? { text: 'Nothing launched yet this week. Push a sample-approved model into production.', to: '/models', cta: 'Open pipeline' }
    : null

  return (
    <Page title="Overview" sub={new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
      actions={<Link className="btn primary" to="/studio">Start new concepts</Link>}>
      {ai && !ai.ai && (
        <div className="notice" style={{ marginBottom: 18 }}>
          AI generation is off until the Claude API key is added. Research, suppliers, pipeline and quotes all work now. <Link to="/settings" style={{ fontWeight: 700, textDecoration: 'underline' }}>How to connect it</Link>
        </div>
      )}

      <p className="headline">
        <b>{plural(active.length, 'model')}</b> in development, <b>{withSuppliers.length}</b> with suppliers, and <b>{launchedWeek.length}</b> launched this week against a goal of one.
      </p>

      <div className="track" style={{ marginBottom: 20 }}>
        {stages.map((s, i) => (
          <Link key={s.key} to="/models" className={`stage ${s.n ? 'has' : ''}`}>
            <div className="stage-n">Stage {i + 1}</div>
            <div className="stage-name">{s.label}</div>
            <div className="stage-count">{s.n}</div>
            <span className="tick" />
          </Link>
        ))}
      </div>

      {next && (
        <div className="card card-pad row between wrap" style={{ marginBottom: 20, borderLeft: '3px solid var(--pencil)' }}>
          <span style={{ fontWeight: 600 }}>{next.text}</span>
          <Link className="btn ghost sm" to={next.to}>{next.cta}</Link>
        </div>
      )}

      <div className="split">
        <div className="card">
          <div className="card-pad" style={{ paddingBottom: 0 }}><h3>Recently updated models</h3></div>
          {models.length === 0 ? <p className="muted small card-pad" style={{ marginTop: 0 }}>No models yet.</p> : (
            <table className="table">
              <thead><tr><th>Code</th><th>Model</th><th>Category</th><th>Stage</th><th>Updated</th></tr></thead>
              <tbody>
                {[...models].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)).slice(0, 10).map((m) => (
                  <tr key={m.id}>
                    <td className="code">{m.code}</td>
                    <td><Link to={`/models/${m.id}`} style={{ fontWeight: 650 }}>{m.name}</Link></td>
                    <td>{m.category}</td>
                    <td><StatusTag status={m.status} label={statusLabel(m.status)} /></td>
                    <td className="small muted">{timeAgo(m.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="grid" style={{ gap: 16 }}>
          <div className="card card-pad">
            <h3>Library and suppliers</h3>
            <dl className="kv">
              <dt>Research entries</dt><dd><Link to="/research" style={{ fontWeight: 650 }}>{research}</Link></dd>
              <dt>Active suppliers</dt><dd><Link to="/suppliers" style={{ fontWeight: 650 }}>{suppliers}</Link></dd>
            </dl>
          </div>
          <div className="card card-pad">
            <h3>By classification</h3>
            <ul className="log">
              {CLASSIFICATIONS.map((c) => {
                const n = models.filter((m) => (m.classifications || []).includes(c) && m.status !== 'dropped').length
                return (
                  <li key={c} style={{ opacity: n ? 1 : .5 }}>
                    <Link to={`/models?class=${encodeURIComponent(c)}`}>{c}</Link><span style={{ fontWeight: 650 }}>{n}</span>
                  </li>
                )
              })}
            </ul>
          </div>
          <div className="card card-pad">
            <h3>Activity</h3>
            {activity.length === 0 ? <p className="muted small" style={{ margin: 0 }}>Changes by the team will show here.</p> : (
              <ul className="log">
                {activity.map((a) => (
                  <li key={a.id}>
                    <span>
                      {a.profiles?.full_name || 'Someone'} {a.action}
                      {a.models && <> on <Link to={`/models/${a.model_id}`} style={{ color: 'var(--pencil)', fontWeight: 600 }}>{a.models.name}</Link></>}
                      {a.suppliers && <> with {a.suppliers.name}</>}
                    </span>
                    <span className="muted small">{timeAgo(a.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </Page>
  )
}
