import { priceCheck, withDefaults } from '../lib/pricing'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Sparkles, Save, PenLine, Check, ChevronDown } from 'lucide-react'
import { supabase, callAI, logActivity } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { CATEGORIES, GENDERS, SEASONS, taka } from '../lib/constants'
import { Page, Field, ChipSelect, useToast, Spinner, ClassTags } from '../components/ui'

export const SCORE_LABELS = { demand: 'Demand evidence', uniqueness: 'Uniqueness in BD', feasibility: 'Our suppliers can make it', margin: 'Margin', wearability: 'Fits BD life and climate', hero: 'Hero potential' }

export function Scorecard({ scores = {}, hero }) {
  return (
    <div>
      <div className="row between" style={{ marginBottom: 8 }}>
        <span className="small" style={{ fontWeight: 650 }}>Review board</span>
        {hero != null && <span className={`tag ${hero >= 70 ? 'olive' : hero >= 55 ? 'amber' : 'red'}`}>Hero score {hero}</span>}
      </div>
      {Object.entries(SCORE_LABELS).map(([k, label]) => {
        const v = Number(scores[k] ?? 0)
        return (
          <div key={k} style={{ display: 'grid', gridTemplateColumns: '170px 1fr 26px', gap: 8, alignItems: 'center', marginBottom: 5 }}>
            <span className="small muted">{label}</span>
            <div className="bar"><span style={{ width: `${v * 10}%`, background: v >= 7 ? 'var(--ok)' : v >= 6 ? 'var(--warn)' : 'var(--cut)' }} /></div>
            <b className="small" style={{ textAlign: 'right' }}>{v}</b>
          </div>
        )
      })}
    </div>
  )
}

export function modelRowFromConcept(c, form, userId) {
  return {
    name: c.name || 'Untitled model',
    category: form.category,
    gender: form.gender || null,
    season: form.season || null,
    target_price: Number(c.target_price) || (form.target_price ? Number(form.target_price) : null),
    concept: c.concept, design_story: c.design_story, upper_construction: c.upper_construction,
    materials: c.materials || {}, construction_method: c.construction_method,
    colorways: c.colorways || [], size_range: c.size_range, details: c.details || [], hardware: c.hardware || [],
    factory_notes: c.factory_notes, estimated_cost: Number(c.estimated_cost) || null,
    uniqueness_score: Number(c.scores?.uniqueness) ? Number(c.scores.uniqueness) * 10 : (Number(c.uniqueness_score) || null),
    uniqueness_notes: [c.difference, c.uniqueness_notes, c.foreign_inspiration && `Foreign trend signal: ${c.foreign_inspiration}`].filter(Boolean).join(' '),
    classifications: c.classifications || [],
    hero_score: c.hero_score ?? null, scores: c.scores || null,
    evidence: { evidence: c.evidence || [], closest_existing: c.closest_existing || [], fix: c.fix || null },
    verdict: c.verdict || null,
    market_fit: c.market_fit || null,
    created_by: userId,
  }
}

export function Costing({ c }) {
  if (!c) return null
  const tk = (n) => `Tk ${Math.round(Number(n)).toLocaleString('en-IN')}`
  const pc = priceCheck(c.selling_price, c.estimated_cost, c.standard)
  const over = c.estimated_cost && c.estimated_cost > pc.maxFactory
  return (
    <div style={{ margin: '0 0 12px', padding: '10px 12px', background: 'var(--manila)', border: '1px solid var(--line)', borderRadius: 4 }}>
      <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>Costing and price</div>
      <table className="table small" style={{ margin: 0 }}>
        <tbody>
          {(c.breakdown || []).map(([k, v]) => <tr key={k}><td>{k}</td><td style={{ textAlign: 'right' }}>{tk(v)}</td></tr>)}
          {c.estimated_cost ? <tr><td><b>Estimated factory cost</b></td><td style={{ textAlign: 'right' }}><b>{tk(c.estimated_cost)}</b> <span className="muted">({pc.actualCostPct}% of price)</span></td></tr> : null}
          <tr><td>Target quote from supplier ({pc.costPct - withDefaults(c.standard).quote_gap_pct}% of price)</td><td style={{ textAlign: 'right' }}>{tk(pc.targetQuote)}</td></tr>
          <tr><td>Highest supplier price we can accept ({pc.costPct}% of price)</td><td style={{ textAlign: 'right', color: 'var(--cut)' }}><b>{tk(pc.maxFactory)}</b></td></tr>
          <tr><td><b>Selling price</b></td><td style={{ textAlign: 'right' }}><b>{tk(c.selling_price)}</b></td></tr>
          {c.launch_price ? <tr><td>Launch offer price</td><td style={{ textAlign: 'right' }}>{tk(c.launch_price)}</td></tr> : null}
        </tbody>
      </table>
      <div className="small" style={{ fontWeight: 700, margin: '12px 0 4px' }}>Where the selling price goes</div>
      <table className="table small" style={{ margin: 0 }}>
        <tbody>
          <tr><td>Factory price (at most)</td><td style={{ textAlign: 'right' }}>{pc.costPct}%</td><td style={{ textAlign: 'right', width: 90 }}>{tk(pc.maxFactory)}</td></tr>
          {pc.lines.map(([l, pct, v]) => <tr key={l}><td>{l}</td><td style={{ textAlign: 'right' }}>{pct}%</td><td style={{ textAlign: 'right' }}>{tk(v)}</td></tr>)}
          {pc.net !== null && <tr><td><b>Net profit at the estimated factory cost</b></td><td /><td style={{ textAlign: 'right', color: pc.netPct >= withDefaults(c.standard).profit_pct ? 'var(--ok)' : 'var(--cut)' }}><b>{tk(pc.net)} ({pc.netPct}%)</b></td></tr>}
        </tbody>
      </table>
      <div className="small" style={{ marginTop: 6, color: over ? 'var(--cut)' : 'var(--graphite-3)' }}>
        {over
          ? <>Estimated cost is {tk(c.estimated_cost - pc.maxFactory)} above the {pc.costPct}% limit. Get the supplier down to {tk(pc.maxFactory)} or less, or the selling price must be at least {tk(pc.minPrice)}.</>
          : <>Settle at or below the target quote. Above {tk(pc.maxFactory)} the {withDefaults(c.standard).profit_pct}% net profit target breaks.</>}
      </div>
      {c.price_basis && <div className="small muted" style={{ marginTop: 4 }}>Price basis: {c.price_basis}</div>}
    </div>
  )
}

export function MarketFit({ fit, cost, price }) {
  if (!fit) return null
  const pc = price && cost ? priceCheck(price, cost) : null
  return (
    <dl className="kv small" style={{ margin: '0 0 12px', padding: '10px 12px', background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 4 }}>
      {fit.age_range && <><dt>Age</dt><dd>{fit.age_range}</dd></>}
      {fit.customer && <><dt>Who buys it</dt><dd>{fit.customer}</dd></>}
      {fit.purpose && <><dt>Made for</dt><dd>{fit.purpose}</dd></>}
      {fit.occasions?.length > 0 && <><dt>Wear it to</dt><dd>{fit.occasions.join(', ')}</dd></>}
      {fit.styling && <><dt>Wear it with</dt><dd>{fit.styling}</dd></>}
      {fit.why_people_love_it && <><dt>Why people will love it</dt><dd>{fit.why_people_love_it}</dd></>}
      {pc && <><dt>Net profit per pair</dt><dd>Tk {pc.net.toLocaleString('en-IN')} ({pc.netPct}% after factory price, marketing and all running costs)</dd></>}
    </dl>
  )
}

function ConceptCard({ c, form, saved, onSave, onOpen, rejected }) {
  return (
    <div className={rejected ? 'card card-pad' : 'manila card-pad'}>
      <div className="small muted">{[form.category, form.gender, form.season].filter(Boolean).join(', ')}</div>
      <div className="wide" style={{ fontSize: 21, fontWeight: 750, lineHeight: 1.15, margin: '4px 30px 8px 0', letterSpacing: '-.3px' }}>{c.name}</div>
      <ClassTags list={c.classifications} />
      <p style={{ lineHeight: 1.55 }}>{c.concept}</p>
      <MarketFit fit={c.market_fit} cost={c.estimated_cost} price={c.target_price} />
      {c.verdict && <div className={`notice ${c.pass ? 'ok' : ''}`} style={{ marginBottom: 12 }}><b>{c.pass ? 'Passed review' : 'Rejected'}:</b> {c.verdict}{c.fix && <><br /><b>Fix:</b> {c.fix}</>}</div>}
      <Scorecard scores={c.scores} hero={c.hero_score} />
      {c.evidence?.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <div className="small" style={{ fontWeight: 650, marginBottom: 4 }}>Market evidence</div>
          <ul className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>{c.evidence.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </div>
      )}
      {c.closest_existing?.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div className="small" style={{ fontWeight: 650, marginBottom: 4 }}>Closest products already sold</div>
          <div className="small muted">{c.closest_existing.join('; ')}</div>
          {c.difference && <div className="small" style={{ marginTop: 4 }}><b>Our difference:</b> {c.difference}</div>}
          {c.foreign_inspiration && <div className="small" style={{ marginTop: 4 }}><b>Foreign trend signal:</b> {c.foreign_inspiration}</div>}
        </div>
      )}
      <dl className="kv small" style={{ marginTop: 12 }}>
        <dt>Upper</dt><dd>{c.materials?.upper}</dd>
        <dt>Lining</dt><dd>{c.materials?.lining}</dd>
        <dt>Insole</dt><dd>{c.materials?.insole}</dd>
        <dt>Outsole</dt><dd>{c.materials?.outsole}</dd>
        <dt>Construction</dt><dd>{c.construction_method}</dd>
        <dt>Colours</dt><dd>{(c.colorways || []).join(', ')}</dd>
        <dt>Cost and price</dt><dd>{taka(c.estimated_cost)} to make, sell at {taka(c.target_price)}</dd>
      </dl>
      <div className="row" style={{ marginTop: 14 }}>
        {saved ? (
          <button className="btn ghost sm" onClick={onOpen}><Check size={14} /> Saved, open model</button>
        ) : <>
          <button className={`btn sm ${rejected ? 'ghost' : 'primary'}`} onClick={() => onSave(false)}><Save size={14} /> {rejected ? 'Save anyway' : 'Save to pipeline'}</button>
          <button className="btn ghost sm" onClick={() => onSave(true)}>Save and open</button>
        </>}
      </div>
    </div>
  )
}

export default function Studio() {
  const { profile } = useAuth()
  const toast = useToast()
  const nav = useNavigate()
  const [form, setForm] = useState({ category: 'Loafer', gender: 'Men', season: 'Winter', price_min: 2200, price_max: 3200, brief: '', count: 3 })
  const [stage, setStage] = useState('')
  const [result, setResult] = useState(null)
  const [saved, setSaved] = useState({})
  const [showRejected, setShowRejected] = useState(false)

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }))

  const generate = async () => {
    setResult(null); setSaved({}); setShowRejected(false)
    try {
      setStage('generate')
      const { candidates, brief } = await callAI('generate_concepts', { ...form, count: Number(form.count) })
      setStage('review')
      const r = await callAI('critique_concepts', { concepts: candidates, brief, category: form.category, count: Number(form.count) })
      setResult(r)
      if (!r.concepts.length) toast('No concept passed the review board this time. Read the rejections and adjust the brief.', 'error')
    } catch (e) { toast(e.message, 'error') }
    setStage('')
  }

  const saveOne = async (c, key, open = false) => {
    const { data, error } = await supabase.from('models').insert(modelRowFromConcept(c, form, profile.id)).select('id').single()
    if (error) return toast(error.message, 'error')
    logActivity(`saved a concept with hero score ${c.hero_score}`, { model_id: data.id })
    setSaved((s) => ({ ...s, [key]: data.id }))
    if (open) nav(`/models/${data.id}`)
    else toast(`${c.name} saved to the pipeline`)
  }

  const manual = async () => {
    const { data, error } = await supabase.from('models').insert({ name: 'New model', category: form.category, gender: form.gender, season: form.season, created_by: profile.id }).select('id').single()
    if (error) return toast(error.message, 'error')
    logActivity('created a model manually', { model_id: data.id })
    nav(`/models/${data.id}`)
  }

  const busy = !!stage

  return (
    <Page title="Design studio" sub="Concepts are designed from thousands of real Bangladeshi products, then a separate review board scores each one. Only concepts that pass every test reach you."
      actions={<button className="btn ghost" onClick={manual}><PenLine size={16} /> Create manually</button>}>
      <div className="split-l">
        <div className="card card-pad" style={{ position: 'sticky', top: 16 }}>
          <h3>Brief</h3>
          <Field label="Category"><ChipSelect single options={CATEGORIES} value={form.category} onChange={set('category')} /></Field>
          <Field label="For"><ChipSelect single options={GENDERS} value={form.gender} onChange={set('gender')} /></Field>
          <Field label="Season or occasion"><ChipSelect single options={SEASONS} value={form.season} onChange={set('season')} /></Field>
          <div className="grid g2" style={{ gap: 10 }}>
            <Field label="Price from (Tk)"><input className="input" type="number" value={form.price_min} onChange={set('price_min')} /></Field>
            <Field label="Price to (Tk)"><input className="input" type="number" value={form.price_max} onChange={set('price_max')} /></Field>
          </div>
          <Field label="Direction" hint="Optional: a mood, reference, material or problem to solve">
            <textarea className="input" placeholder="e.g. a loafer that feels premium but stays cool in Dhaka heat" value={form.brief} onChange={set('brief')} />
          </Field>
          <Field label="Concepts to keep" hint="The board reviews a few extra and keeps only the best that pass."><ChipSelect single options={['2', '3', '4', '5']} value={String(form.count)} onChange={(v) => v && setForm((f) => ({ ...f, count: Number(v) }))} /></Field>
          <button className="btn primary" style={{ width: '100%', justifyContent: 'center', padding: '10px 14px' }} onClick={generate} disabled={busy || !form.category}>
            {busy ? <><Spinner /> Working…</> : <><Sparkles size={16} /> Generate and review</>}
          </button>
        </div>

        <div>
          <AnimatePresence mode="wait">
            {busy ? (
              <motion.div key="busy" className="card empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ padding: 70 }}>
                <Spinner />
                <span className="serif" style={{ marginTop: 14 }}>{stage === 'generate' ? `Step 1 of 2: designing ${Math.min(8, Number(form.count) + 3)} candidates from the market data` : 'Step 2 of 2: review board is scoring every candidate'}</span>
                {stage === 'generate' ? 'Reading price bands, sold-out products, materials and new listings for this category.' : 'Checking demand evidence, uniqueness, supplier fit, margin and wearability. Weak ideas are rejected.'}
                <div className="small" style={{ marginTop: 8 }}>This takes 1 to 3 minutes.</div>
              </motion.div>
            ) : !result ? (
              <motion.div key="empty" className="card empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <span className="serif">No concepts yet</span>
                Set the brief and generate. Every concept that reaches you shows its market evidence, the closest products already sold in Bangladesh, and its review board scores.
              </motion.div>
            ) : (
              <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <p className="headline" style={{ fontSize: 20 }}>
                  <b>{result.concepts.length} of {result.reviewed}</b> concepts passed the review board.
                </p>
                <div className="grid g2">
                  {result.concepts.map((c, i) => (
                    <ConceptCard key={`p${i}`} c={c} form={form} saved={saved[`p${i}`]} onSave={(open) => saveOne(c, `p${i}`, open)} onOpen={() => nav(`/models/${saved[`p${i}`]}`)} />
                  ))}
                </div>
                {result.rejected?.length > 0 && (
                  <div style={{ marginTop: 20 }}>
                    <button className="btn ghost sm" onClick={() => setShowRejected((x) => !x)}>
                      <ChevronDown size={14} style={{ transform: showRejected ? 'rotate(180deg)' : 'none' }} /> {showRejected ? 'Hide' : 'Show'} {result.rejected.length} rejected concepts and why
                    </button>
                    {showRejected && (
                      <div className="grid g2" style={{ marginTop: 12 }}>
                        {result.rejected.map((c, i) => (
                          <ConceptCard key={`r${i}`} rejected c={c} form={form} saved={saved[`r${i}`]} onSave={(open) => saveOne(c, `r${i}`, open)} onOpen={() => nav(`/models/${saved[`r${i}`]}`)} />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Page>
  )
}
