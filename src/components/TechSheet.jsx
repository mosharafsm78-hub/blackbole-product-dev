import { Svg } from './ui'

const PARTS = [['upper', 'Upper'], ['lining', 'Lining'], ['insole', 'Insole / footbed'], ['midsole', 'Midsole'], ['outsole', 'Outsole'], ['hardware', 'Hardware'], ['thread_and_trims', 'Thread & trims']]
const VIEWS = ['Main view', 'Outer side', 'Inner side', 'Top view', 'Sole', 'Back view', 'Detail close-up']
const isNone = (v) => !v || /^\s*(none|n\/a|-)\s*\.?\s*$/i.test(String(v))

// Factory tech pack. Same layout on screen and in print; the repeating header and
// footer come from a table thead/tfoot so they appear on every printed page.
export default function TechSheet({ m }) {
  const mat = m.materials || {}
  const imgs = m.images || []
  const main = imgs[0]
  const views = imgs.length === 7 ? imgs.slice(1) : imgs.slice(main ? 1 : 0)
  const viewLabel = (i) => (imgs.length === 7 ? VIEWS[i + 1] : `View ${i + 2}`)
  const hardware = (m.hardware || []).filter((h) => !isNone(h))
  const details = m.details || []
  const date = m.updated_at ? new Date(m.updated_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''
  const facts = [
    ['Construction', m.construction_method],
    ['Size range', m.size_range],
    ['Colourways', m.colorways?.length ? m.colorways.join(', ') : null],
    ['Season', m.season],
  ].filter(([, v]) => v)

  return (
    <div className="sheet tp">
      <table className="tp-frame">
        <thead><tr><td>
          <div className="tp-run">
            <span className="tp-brand">BLACKBOLE <em>Tech pack</em></span>
            <span>{m.code}{date && <> · Updated {date}</>}</span>
          </div>
        </td></tr></thead>
        <tfoot><tr><td>
          <div className="tp-foot">Confidential BlackBole design. Not to be produced or shared for any other brand.</div>
        </td></tr></tfoot>
        <tbody><tr><td>

          <header className="tp-head">
            <div>
              <div className="tp-code">{m.code}</div>
              <h1>{m.name}</h1>
              <div className="tp-meta">{[m.category, m.gender].filter(Boolean).join(' · ')}</div>
            </div>
          </header>

          <section className="tp-hero">
            {main && <figure className="tp-main"><img src={main} alt={`${m.name} main view`} decoding="async" /></figure>}
            <div className="tp-facts">
              {m.concept && <p className="tp-concept">{m.concept}</p>}
              <dl>
                {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              </dl>
            </div>
          </section>

          <section className="tp-sec">
            <h4>Bill of materials</h4>
            <table className="tp-bom">
              <tbody>
                {PARTS.filter(([k]) => mat[k] && !isNone(mat[k])).map(([k, l]) => <tr key={k}><th>{l}</th><td>{mat[k]}</td></tr>)}
              </tbody>
            </table>
          </section>

          {m.upper_construction && <section className="tp-sec"><h4>Upper construction</h4><p className="tp-text">{m.upper_construction}</p></section>}

          {(details.length > 0 || hardware.length > 0) && (
            <section className={`tp-sec tp-cols${hardware.length ? '' : ' one'}`}>
              {details.length > 0 && <div><h4>Design details</h4><ul>{details.map((d) => <li key={d}>{d}</li>)}</ul></div>}
              {hardware.length > 0 && <div><h4>Hardware</h4><ul>{hardware.map((d) => <li key={d}>{d}</li>)}</ul></div>}
            </section>
          )}

          {m.factory_notes && (
            <section className="tp-sec">
              <h4>Factory notes</h4>
              <div className="tp-notes">{m.factory_notes}</div>
            </section>
          )}

          {m.sketch_svg && <section className="tp-sec tp-keep"><h4>Technical sketch</h4><Svg markup={m.sketch_svg} /></section>}

          {views.length > 0 && (
            <section className="tp-sec tp-views">
              <h4>Reference views</h4>
              <div className="ref-photos">
                {views.map((u, i) => (
                  <figure key={u} className="ref-photo">
                    <img src={u} alt={viewLabel(i)} decoding="async" />
                    <figcaption>{viewLabel(i)}</figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}

          <section className="tp-sec tp-keep">
            <h4>Factory quote (to be filled by the factory)</h4>
            <div className="tp-quote">
              {['Factory name', 'Contact person and phone', 'Price per pair (Tk)', 'Minimum order (pairs)', 'Sample ready in (days)', 'Bulk delivery in (days)', 'One-time costs (dies, moulds, plates)', 'Signature and date'].map((l) => <div key={l}><span>{l}</span></div>)}
            </div>
          </section>

        </td></tr></tbody>
      </table>
    </div>
  )
}
