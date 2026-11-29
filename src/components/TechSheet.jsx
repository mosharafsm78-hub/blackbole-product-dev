import { Svg } from './ui'

const PARTS = [['upper', 'Upper'], ['lining', 'Lining'], ['insole', 'Insole / footbed'], ['midsole', 'Midsole'], ['outsole', 'Outsole'], ['hardware', 'Hardware'], ['thread_and_trims', 'Thread & trims']]

export default function TechSheet({ m }) {
  const mat = m.materials || {}
  return (
    <div className="sheet">
      <div className="row between" style={{ alignItems: 'flex-end', borderBottom: '2px solid var(--ink)', paddingBottom: 14 }}>
        <div>
          <div className="brand-sub" style={{ color: 'var(--leather)' }}>BlackBole · Tech Pack</div>
          <h1>{m.name}</h1>
          <div className="muted">{[m.code, m.category, m.gender, m.season].filter(Boolean).join(' · ')}</div>
        </div>
        <div className="small muted" style={{ textAlign: 'right' }}>Updated<br />{new Date(m.updated_at).toLocaleDateString('en-GB')}</div>
      </div>

      {m.sketch_svg && <div className="sec"><h4>Technical sketch</h4><Svg markup={m.sketch_svg} /></div>}

      {m.concept && <div className="sec"><h4>Concept</h4><p style={{ lineHeight: 1.6, margin: 0 }}>{m.concept}</p></div>}

      <div className="sec">
        <h4>Bill of materials</h4>
        <table className="table">
          <tbody>
            {PARTS.filter(([k]) => mat[k]).map(([k, l]) => <tr key={k}><td style={{ width: 180, fontWeight: 800 }}>{l}</td><td>{mat[k]}</td></tr>)}
            {m.construction_method && <tr><td style={{ fontWeight: 800 }}>Construction</td><td>{m.construction_method}</td></tr>}
            {m.size_range && <tr><td style={{ fontWeight: 800 }}>Size range</td><td>{m.size_range}</td></tr>}
            {m.colorways?.length > 0 && <tr><td style={{ fontWeight: 800 }}>Colourways</td><td>{m.colorways.join(', ')}</td></tr>}
          </tbody>
        </table>
      </div>

      {m.upper_construction && <div className="sec"><h4>Upper construction</h4><p style={{ lineHeight: 1.6, margin: 0, whiteSpace: 'pre-wrap' }}>{m.upper_construction}</p></div>}

      {(m.details?.length > 0 || m.hardware?.length > 0) && (
        <div className="sec grid g2">
          {m.details?.length > 0 && <div><h4>Details</h4><ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>{m.details.map((d) => <li key={d}>{d}</li>)}</ul></div>}
          {m.hardware?.length > 0 && <div><h4>Hardware</h4><ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>{m.hardware.map((d) => <li key={d}>{d}</li>)}</ul></div>}
        </div>
      )}

      {m.factory_notes && <div className="sec"><h4>Factory notes</h4><p style={{ lineHeight: 1.7, margin: 0, whiteSpace: 'pre-wrap' }}>{m.factory_notes}</p></div>}

      {m.images?.length > 0 && (
        <div className="sec"><h4>Reference photos</h4>
          <div className="grid g3">{m.images.map((u) => <img key={u} src={u} alt="" style={{ width: '100%', borderRadius: 8, border: '1px solid var(--line)' }} />)}</div>
        </div>
      )}
      <p className="small muted" style={{ marginTop: 30, borderTop: '1px solid var(--line)', paddingTop: 10 }}>Confidential BlackBole design. Not to be produced or shared for any other brand.</p>
    </div>
  )
}
