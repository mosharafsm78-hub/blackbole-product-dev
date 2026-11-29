import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Sparkles, Save, PenLine, Check } from 'lucide-react'
import { supabase, callAI, logActivity } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { CATEGORIES, GENDERS, SEASONS, taka } from '../lib/constants'
import { Page, Field, ChipSelect, useToast, Spinner, ScoreBadge, ClassTags } from '../components/ui'

const LOADING_LINES = ['Reading the research library…', 'Checking what already sells in Bangladesh…', 'Sketching out upper constructions…', 'Picking materials and soles…', 'Scoring uniqueness…']

export function modelRowFromConcept(c, form, userId) {
  return {
    name: c.name || 'Untitled model',
    category: form.category,
    gender: form.gender || null,
    season: form.season || null,
    target_price: form.target_price ? Number(form.target_price) : null,
    concept: c.concept, design_story: c.design_story, upper_construction: c.upper_construction,
    materials: c.materials || {}, construction_method: c.construction_method,
    colorways: c.colorways || [], size_range: c.size_range, details: c.details || [], hardware: c.hardware || [],
    factory_notes: c.factory_notes, estimated_cost: Number(c.estimated_cost) || null,
    uniqueness_score: Number(c.uniqueness_score) || null, uniqueness_notes: c.uniqueness_notes,
    classifications: c.classifications || [], created_by: userId,
  }
}

export default function Studio() {
  const { profile } = useAuth()
  const toast = useToast()
  const nav = useNavigate()
  const [form, setForm] = useState({ category: 'Loafer', gender: 'Men', season: 'Winter', price_min: 2200, price_max: 3200, brief: '', count: 4 })
  const [busy, setBusy] = useState(false)
  const [line, setLine] = useState(0)
  const [concepts, setConcepts] = useState([])
  const [saved, setSaved] = useState({})

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }))

  const generate = async () => {
    setBusy(true); setConcepts([]); setSaved({})
    let i = 0
    const t = setInterval(() => setLine(++i % LOADING_LINES.length), 2600)
    try {
      const { concepts } = await callAI('generate_concepts', { ...form, count: Number(form.count) })
      setConcepts(concepts || [])
    } catch (e) { toast(e.message, 'error') }
    clearInterval(t); setBusy(false)
  }

  const saveOne = async (c, idx, open = false) => {
    const target = Math.round((Number(form.price_min) + Number(form.price_max)) / 2) || null
    const { data, error } = await supabase.from('models').insert(modelRowFromConcept(c, { ...form, target_price: target }, profile.id)).select('id').single()
    if (error) return toast(error.message, 'error')
    logActivity('created a model from AI concepts', { model_id: data.id })
    setSaved((s) => ({ ...s, [idx]: data.id }))
    if (open) nav(`/models/${data.id}`)
    else toast(`${c.name} saved to the pipeline`)
  }

  const manual = async () => {
    const { data, error } = await supabase.from('models').insert({ name: 'New model', category: form.category, gender: form.gender, season: form.season, created_by: profile.id }).select('id').single()
    if (error) return toast(error.message, 'error')
    logActivity('created a model manually', { model_id: data.id })
    nav(`/models/${data.id}`)
  }

  return (
    <Page title="Design Studio" sub="Generate unique concepts from your market research, then save the best ones to the pipeline."
      actions={<button className="btn ghost" onClick={manual}><PenLine size={16} /> Create manually</button>}>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(280px, 360px) 1fr', alignItems: 'start' }}>
        <div className="card card-pad" style={{ position: 'sticky', top: 16 }}>
          <h3>Brief</h3>
          <Field label="Category"><ChipSelect single options={CATEGORIES} value={form.category} onChange={set('category')} /></Field>
          <Field label="For"><ChipSelect single options={GENDERS} value={form.gender} onChange={set('gender')} /></Field>
          <Field label="Season / occasion"><ChipSelect single options={SEASONS} value={form.season} onChange={set('season')} /></Field>
          <div className="grid g2" style={{ gap: 10 }}>
            <Field label="Price from (Tk)"><input className="input" type="number" value={form.price_min} onChange={set('price_min')} /></Field>
            <Field label="Price to (Tk)"><input className="input" type="number" value={form.price_max} onChange={set('price_max')} /></Field>
          </div>
          <Field label="Direction" hint="Optional: a mood, reference, material or problem to solve">
            <textarea className="input" placeholder="e.g. a loafer that feels premium but stays cool in Dhaka heat, crepe sole, earthy colours" value={form.brief} onChange={set('brief')} />
          </Field>
          <Field label="How many concepts"><ChipSelect single options={['2', '3', '4', '6']} value={String(form.count)} onChange={(v) => v && setForm((f) => ({ ...f, count: Number(v) }))} /></Field>
          <button className="btn leather" style={{ width: '100%', justifyContent: 'center' }} onClick={generate} disabled={busy || !form.category}>
            {busy ? <><Spinner /> Generating…</> : <><Sparkles size={16} /> Generate concepts</>}
          </button>
        </div>

        <div>
          <AnimatePresence mode="wait">
            {busy ? (
              <motion.div key="busy" className="card empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ padding: 80 }}>
                <Spinner />
                <AnimatePresence mode="wait">
                  <motion.span key={line} className="serif" style={{ marginTop: 16 }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>{LOADING_LINES[line]}</motion.span>
                </AnimatePresence>
                This usually takes 30–60 seconds.
              </motion.div>
            ) : concepts.length === 0 ? (
              <motion.div key="empty" className="card empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <span className="serif">No concepts yet</span>
                Set the brief and generate. Each concept comes with materials, construction, an estimated cost and a uniqueness score against your research library.
              </motion.div>
            ) : (
              <motion.div key="list" className="grid g2" initial="h" animate="s" variants={{ s: { transition: { staggerChildren: .08 } } }}>
                {concepts.map((c, idx) => (
                  <motion.div key={idx} className="card card-pad" variants={{ h: { opacity: 0, y: 18 }, s: { opacity: 1, y: 0 } }}>
                    <div className="row between" style={{ alignItems: 'flex-start' }}>
                      <div>
                        <div className="small muted">{form.category} · {form.gender} · {form.season}</div>
                        <div style={{ fontFamily: 'var(--serif)', fontSize: 28, lineHeight: 1.1, margin: '4px 0 8px' }}>{c.name}</div>
                      </div>
                      <div style={{ textAlign: 'center' }}><ScoreBadge score={Number(c.uniqueness_score)} /><div className="small muted" style={{ fontSize: 10 }}>unique</div></div>
                    </div>
                    <ClassTags list={c.classifications} />
                    <p style={{ lineHeight: 1.55 }}>{c.concept}</p>
                    <dl className="kv small">
                      <dt>Upper</dt><dd>{c.materials?.upper}</dd>
                      <dt>Lining</dt><dd>{c.materials?.lining}</dd>
                      <dt>Insole</dt><dd>{c.materials?.insole}</dd>
                      <dt>Outsole</dt><dd>{c.materials?.outsole}</dd>
                      <dt>Construction</dt><dd>{c.construction_method}</dd>
                      <dt>Colours</dt><dd>{(c.colorways || []).join(', ')}</dd>
                      <dt>Est. cost</dt><dd>{taka(c.estimated_cost)} / pair</dd>
                    </dl>
                    {c.uniqueness_notes && <p className="small muted" style={{ marginTop: 10 }}><b>Why it's different:</b> {c.uniqueness_notes}</p>}
                    <div className="row" style={{ marginTop: 14 }}>
                      {saved[idx] ? (
                        <button className="btn ghost sm" onClick={() => nav(`/models/${saved[idx]}`)}><Check size={14} /> Saved · Open</button>
                      ) : <>
                        <button className="btn sm" onClick={() => saveOne(c, idx)}><Save size={14} /> Save to pipeline</button>
                        <button className="btn ghost sm" onClick={() => saveOne(c, idx, true)}>Save & open</button>
                      </>}
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Page>
  )
}
