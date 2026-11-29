import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { Boot } from '../components/ui'
import TechSheet from '../components/TechSheet'
import { MarketFit, Costing } from './Studio'

// Internal team view: everything the supplier sees, plus who it is for, costing and the evidence behind it.
export default function TeamView() {
  const { token } = useParams()
  const [m, setM] = useState(undefined)
  useEffect(() => {
    document.body.style.background = '#fff'
    supabase.rpc('get_team_model', { token }).then(({ data }) => setM(data || null))
  }, [token])
  if (m === undefined) return <Boot label="Product brief" />
  if (!m) return <div className="empty" style={{ paddingTop: 120 }}><span className="serif">Link not available</span>This product brief link is invalid.</div>
  const ev = m.evidence || {}
  return (
    <>
      <div className="noprint" style={{ textAlign: 'center', padding: 12 }}><button className="btn sm" onClick={() => window.print()}>Download / print PDF</button></div>
      <div style={{ maxWidth: 900, margin: '0 auto', padding: '8px 24px 0' }}>
        <div className="small muted">BlackBole product development · internal brief, do not share with suppliers</div>
        <h2 style={{ margin: '6px 0 4px' }}>{m.name} <span className="small muted">{m.code}</span></h2>
        <p style={{ lineHeight: 1.55, marginTop: 0 }}>{m.concept}</p>
        {m.verdict && <div className="notice" style={{ marginBottom: 12 }}><b>Review board{m.hero_score ? ` (${m.hero_score}/100)` : ''}:</b> {m.verdict}</div>}
        <div className="grid g2" style={{ gap: 14, alignItems: 'start' }}>
          <div>
            <h3 style={{ margin: '0 0 6px' }}>Who it is for</h3>
            <MarketFit fit={m.market_fit} />
            {ev.evidence?.length > 0 && <>
              <h3 style={{ margin: '10px 0 6px' }}>Why we believe it will sell</h3>
              <ul className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>{ev.evidence.map((e, i) => <li key={i}>{e}</li>)}</ul>
            </>}
            {ev.closest_existing?.length > 0 && <div className="small muted" style={{ marginTop: 8 }}><b>Closest products on sale:</b> {ev.closest_existing.join('; ')}</div>}
          </div>
          <div>
            <h3 style={{ margin: '0 0 6px' }}>Costing and price</h3>
            <Costing c={m.costing} />
          </div>
        </div>
      </div>
      <TechSheet m={m} />
    </>
  )
}
