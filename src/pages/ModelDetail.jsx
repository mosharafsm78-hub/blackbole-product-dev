import { MarketFit, Costing } from './Studio'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Sparkles, Save, Printer, Link2, Trash2, ImagePlus, X, Send, Star, Wand2, Plus, ArrowLeft } from 'lucide-react'
import { supabase, callAI, logActivity, uploadImage } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { CATEGORIES, GENDERS, SEASONS, CLASSIFICATIONS, STATUSES, statusLabel, taka, timeAgo } from '../lib/constants'
import { rankSuppliers, marginFor } from '../lib/match'
import { priceCheck } from '../lib/pricing'
import { Page, Field, ChipSelect, ListInput, useToast, Spinner, ScoreBadge, ClassTags, StatusTag, Svg, Modal } from '../components/ui'
import { Scorecard } from './Studio'

const TABS = ['Tech pack', 'Sketch and photos', 'Supplier match', 'Quotes', 'History']
const MAT_PARTS = [['upper', 'Upper'], ['lining', 'Lining'], ['insole', 'Insole / footbed'], ['midsole', 'Midsole'], ['outsole', 'Outsole'], ['hardware', 'Hardware'], ['thread_and_trims', 'Thread & trims']]

export const waNumber = (n = '') => {
  let d = n.replace(/\D/g, '')
  if (d.startsWith('0')) d = '88' + d
  if (d.length === 10 && d.startsWith('1')) d = '880' + d
  return d
}
export const shareUrl = (token) => `${window.location.origin}/share/${token}`

export function waMessage(m, supplier) {
  const mat = m.materials || {}
  return [
    `Assalamu Alaikum ${supplier?.contact_person || supplier?.name || ''},`,
    ``,
    `New BlackBole model for sampling:`,
    `*${m.name}* (${m.code}) – ${m.category}${m.gender ? ', ' + m.gender : ''}`,
    ``,
    mat.upper && `Upper: ${mat.upper}`,
    mat.lining && `Lining: ${mat.lining}`,
    mat.insole && `Insole: ${mat.insole}`,
    mat.outsole && `Outsole: ${mat.outsole}`,
    m.construction_method && `Construction: ${m.construction_method}`,
    m.colorways?.length && `Colours: ${m.colorways.join(', ')}`,
    m.size_range && `Sizes: ${m.size_range}`,
    ``,
    `Full tech pack with sketch:`,
    shareUrl(m.share_token),
    ``,
    `Please send your initial price per pair, sample charge and sample time.`,
    `– BlackBole Product Development`,
  ].filter((l) => l !== false && l !== undefined && l !== null && l !== 0).join('\n')
}

export default function ModelDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { profile } = useAuth()
  const toast = useToast()
  const [m, setM] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [tab, setTab] = useState(TABS[0])
  const [suppliers, setSuppliers] = useState([])
  const [quotes, setQuotes] = useState([])
  const [activity, setActivity] = useState([])
  const [pricing, setPricing] = useState({ target_margin_pct: 45, overhead_per_pair: 150 })
  const [busy, setBusy] = useState('')
  const [quoteForm, setQuoteForm] = useState(null)
  const [sendForm, setSendForm] = useState(null)

  const loadModel = () => supabase.from('models').select('*').eq('id', id).single().then(({ data }) => { setM(data); setDirty(false) })
  const loadQuotes = () => supabase.from('quotes').select('*, suppliers(name)').eq('model_id', id).order('created_at', { ascending: false }).then(({ data }) => setQuotes(data || []))
  const loadActivity = () => supabase.from('activity').select('*, profiles(full_name), suppliers(name)').eq('model_id', id).order('created_at', { ascending: false }).then(({ data }) => setActivity(data || []))

  useEffect(() => {
    loadModel(); loadQuotes(); loadActivity()
    supabase.from('suppliers').select('*').order('name').then(({ data }) => setSuppliers(data || []))
    supabase.from('settings').select('value').eq('key', 'pricing').maybeSingle().then(({ data }) => data && setPricing(data.value))
  }, [id]) // eslint-disable-line

  const ranking = useMemo(() => (m ? rankSuppliers(m, suppliers) : []), [m, suppliers])
  const supplierById = (sid) => suppliers.find((s) => s.id === sid)

  if (!m) return <Page title="Loading…"><div className="empty"><Spinner /></div></Page>

  const set = (k, v) => { setM((x) => ({ ...x, [k]: v })); setDirty(true) }
  const setMat = (k, v) => { setM((x) => ({ ...x, materials: { ...(x.materials || {}), [k]: v } })); setDirty(true) }

  const save = async (patch = null, msg = 'Saved') => {
    const row = patch || {
      name: m.name, category: m.category, gender: m.gender, season: m.season, target_price: m.target_price === '' ? null : m.target_price,
      status: m.status, classifications: m.classifications, concept: m.concept, design_story: m.design_story,
      upper_construction: m.upper_construction, materials: m.materials, construction_method: m.construction_method,
      colorways: (m.colorways || []).filter(Boolean), size_range: m.size_range, details: (m.details || []).filter(Boolean), hardware: (m.hardware || []).filter(Boolean),
      factory_notes: m.factory_notes, sourcing_notes: m.sourcing_notes, estimated_cost: m.estimated_cost === '' ? null : m.estimated_cost,
      uniqueness_score: m.uniqueness_score, uniqueness_notes: m.uniqueness_notes,
    }
    const { data, error } = await supabase.from('models').update(row).eq('id', id).select().single()
    if (error) { toast(error.message, 'error'); return false }
    setM(data); setDirty(false); if (msg) toast(msg)
    return true
  }

  const changeStatus = async (status) => {
    if (dirty && !(await save(null, null))) return
    if (await save({ status }, `Moved to ${statusLabel(status)}`)) { logActivity(`moved to ${statusLabel(status)}`, { model_id: id }); loadActivity() }
  }

  const aiTechPack = async () => {
    setBusy('tech')
    try {
      const { model } = await callAI('tech_pack', { model: m })
      setM((x) => ({ ...x, ...model, materials: { ...(x.materials || {}), ...(model.materials || {}) }, estimated_cost: Number(model.estimated_cost) || x.estimated_cost, uniqueness_score: Number(model.uniqueness_score) || x.uniqueness_score }))
      setDirty(true); toast('Tech pack completed — review and Save')
    } catch (e) { toast(e.message, 'error') }
    setBusy('')
  }

  const aiUnique = async () => {
    setBusy('unique')
    try {
      const r = await callAI('uniqueness', { model: m })
      setM((x) => ({ ...x, uniqueness_score: Number(r.uniqueness_score), uniqueness_notes: r.uniqueness_notes })); setDirty(true)
      toast('Uniqueness re-scored — Save to keep it')
    } catch (e) { toast(e.message, 'error') }
    setBusy('')
  }

  const aiReview = async () => {
    if (dirty && !(await save(null, null))) return
    setBusy('review')
    try {
      const r = await callAI('review', { model: m })
      await save({ hero_score: r.hero_score, scores: r.scores, verdict: r.verdict, evidence: { ...(m.evidence || {}), fix: r.fix } }, r.pass ? 'Passed the review board' : 'Did not pass the review board')
      logActivity(`ran the review board (hero score ${r.hero_score})`, { model_id: id }); loadActivity()
    } catch (e) { toast(e.message, 'error') }
    setBusy('')
  }

  const aiSketch = async () => {
    if (dirty && !(await save(null, null))) return
    setBusy('sketch')
    try {
      const { svg } = await callAI('sketch', { model: m })
      await save({ sketch_svg: svg }, 'Sketch generated')
      logActivity('generated a sketch', { model_id: id }); loadActivity()
    } catch (e) { toast(e.message, 'error') }
    setBusy('')
  }

  const addImages = async (e) => {
    const files = [...(e.target.files || [])]; if (!files.length) return
    setBusy('img')
    try {
      const urls = []
      for (const f of files) urls.push(await uploadImage(f, 'models'))
      await save({ images: [...(m.images || []), ...urls] }, 'Photos added')
    } catch (err) { toast(err.message, 'error') }
    setBusy('')
  }
  const removeImage = (u) => save({ images: m.images.filter((x) => x !== u) }, 'Photo removed')

  const aiMatch = async () => {
    if (dirty && !(await save(null, null))) return
    setBusy('match')
    try {
      const { matches } = await callAI('match', { model: m })
      await save({ match_results: matches }, 'AI match ready')
    } catch (e) { toast(e.message, 'error') }
    setBusy('')
  }

  const sendWhatsApp = async (s) => {
    if (dirty && !(await save(null, null))) return
    if (!s.whatsapp) return toast(`Add a WhatsApp number for ${s.name} first`, 'error')
    window.open(`https://wa.me/${waNumber(s.whatsapp)}?text=${encodeURIComponent(waMessage(m, s))}`, '_blank')
    const patch = { assigned_supplier_id: m.assigned_supplier_id || s.id }
    if (['idea', 'approved'].includes(m.status)) patch.status = 'sent_to_supplier'
    await save(patch, `Opened WhatsApp for ${s.name}`)
    logActivity('sent the tech pack on WhatsApp', { model_id: id, supplier_id: s.id }); loadActivity()
    if (!quotes.some((q) => q.supplier_id === s.id)) await markSent([s.id], 'Sent on WhatsApp from the app')
  }

  // Track which suppliers the design went to, before they reply with a price
  const markSent = async (ids, note = null, when = null) => {
    const fresh = ids.filter((sid) => !quotes.some((q) => q.supplier_id === sid && q.status === 'sent'))
    if (!fresh.length) return
    const { error } = await supabase.from('quotes').insert(fresh.map((sid) => ({
      model_id: id, supplier_id: sid, status: 'sent', sent_at: when || new Date().toISOString(), notes: note, created_by: profile.id,
    })))
    if (error) return toast(error.message, 'error')
    fresh.forEach((sid) => logActivity('sent the design for a quote', { model_id: id, supplier_id: sid }))
    if (['idea', 'approved'].includes(m.status)) await save({ status: 'sent_to_supplier' }, null)
    loadQuotes(); loadActivity(); toast(`Marked as sent to ${fresh.length} supplier${fresh.length > 1 ? 's' : ''}`)
  }
  const saveSent = async () => {
    if (!sendForm.ids.length) return toast('Tick at least one supplier', 'error')
    await markSent(sendForm.ids, sendForm.note || null, sendForm.date ? new Date(sendForm.date).toISOString() : null)
    setSendForm(null)
  }
  const declineQuote = async (q) => {
    await supabase.from('quotes').update({ status: 'declined' }).eq('id', q.id)
    logActivity('marked as declined', { model_id: id, supplier_id: q.supplier_id }); loadQuotes(); loadActivity()
  }

  const assign = async (s) => {
    await save({ assigned_supplier_id: s.id }, `${s.name} assigned`)
    logActivity('assigned supplier', { model_id: id, supplier_id: s.id }); loadActivity()
  }

  const saveQuote = async () => {
    const q = quoteForm
    if (!q.supplier_id || !q.price_per_pair) return toast('Pick a supplier and enter the price', 'error')
    const row = {
      price_per_pair: Number(q.price_per_pair), status: 'quoted', quoted_at: new Date().toISOString(),
      sample_charge: q.sample_charge ? Number(q.sample_charge) : null, sample_days: q.sample_days ? Number(q.sample_days) : null,
      notes: q.notes || null,
    }
    const waiting = q.id || quotes.find((x) => x.supplier_id === q.supplier_id && x.status === 'sent')?.id
    const { error } = waiting
      ? await supabase.from('quotes').update(row).eq('id', waiting)
      : await supabase.from('quotes').insert({ ...row, model_id: id, supplier_id: q.supplier_id, created_by: profile.id })
    if (error) return toast(error.message, 'error')
    logActivity(`logged a quote of ${taka(q.price_per_pair)}`, { model_id: id, supplier_id: q.supplier_id })
    setQuoteForm(null); loadQuotes(); loadActivity(); toast('Quote saved')
  }

  const chooseQuote = async (q) => {
    await supabase.from('quotes').update({ chosen: false }).eq('model_id', id)
    await supabase.from('quotes').update({ chosen: true }).eq('id', q.id)
    await save({ assigned_supplier_id: q.supplier_id }, `${q.suppliers?.name} chosen`)
    logActivity(`chose quote ${taka(q.price_per_pair)}`, { model_id: id, supplier_id: q.supplier_id })
    loadQuotes(); loadActivity()
  }

  const remove = async () => {
    if (!confirm(`Delete ${m.name}? This removes its quotes and history too.`)) return
    const { error } = await supabase.from('models').delete().eq('id', id)
    if (error) return toast(error.message, 'error')
    nav('/models')
  }

  const copyShare = () => { navigator.clipboard.writeText(shareUrl(m.share_token)); toast('Supplier link copied (no prices or costing)') }
  const teamUrl = `${window.location.origin}/team/${m.team_token}`
  const copyTeam = () => { navigator.clipboard.writeText(teamUrl); toast('Team link copied (includes costing)') }
  const waTeam = () => window.open(`https://wa.me/?text=${encodeURIComponent(`New BlackBole product: ${m.name} (${m.code}). Full brief with pictures, materials, who it is for and costing: ${teamUrl}`)}`, '_blank')

  const assigned = supplierById(m.assigned_supplier_id)
  const aiScores = Object.fromEntries((m.match_results || []).map((r) => [r.supplier_id, r]))

  return (
    <Page
      title={m.name}
      sub={<span className="row wrap" style={{ gap: 14 }}><span className="code">{m.code}</span><span>{[m.category, m.gender, m.season].filter(Boolean).join(', ')}</span>{assigned && <span>Supplier: <b>{assigned.name}</b></span>}</span>}
      actions={<>
        <Link className="btn ghost sm" to="/models"><ArrowLeft size={14} /> Pipeline</Link>
        <select className="input" style={{ width: 190 }} value={m.status} onChange={(e) => changeStatus(e.target.value)}>
          {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        <button className="btn ghost sm" onClick={copyShare}><Link2 size={14} /> Supplier link</button>
        <button className="btn ghost sm" onClick={copyTeam}><Link2 size={14} /> Team link</button>
        <button className="btn ghost sm" onClick={waTeam}>Send to team on WhatsApp</button>
        <a className="btn ghost sm" href={`/models/${id}/print`} target="_blank" rel="noreferrer"><Printer size={14} /> Print / PDF</a>
        <button className="btn leather" onClick={() => save()} disabled={!dirty}><Save size={15} /> {dirty ? 'Save changes' : 'Saved'}</button>
      </>}>

      <div className="row wrap" style={{ marginBottom: 14, gap: 10 }}>
        <StatusTag status={m.status} label={statusLabel(m.status)} />
        <ClassTags list={m.classifications} />
        <span className="row small muted" style={{ gap: 6 }}>Uniqueness <ScoreBadge score={m.uniqueness_score} /></span>
        {m.hero_score != null && <span className="row small muted" style={{ gap: 6 }}>Hero score <ScoreBadge score={m.hero_score} /></span>}
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t} className={`tab ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)}>
            {t}{t === 'Quotes' && quotes.length ? ` (${quotes.filter((q) => q.status === 'quoted').length}/${quotes.length})` : ''}
            {tab === t && <motion.span layoutId="tabul" className="ul" />}
          </button>
        ))}
      </div>

      <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .25 }}>
        {tab === 'Tech pack' && (
          <div className="split">
            <div className="card card-pad">
              <div className="row between" style={{ marginBottom: 10 }}>
                <h3 style={{ margin: 0 }}>Tech pack</h3>
                <div className="row">
                  <button className="btn ghost sm" onClick={aiUnique} disabled={!!busy}>{busy === 'unique' ? <Spinner /> : <Star size={14} />} Re-score uniqueness</button>
                  <button className="btn sm" onClick={aiTechPack} disabled={!!busy}>{busy === 'tech' ? <Spinner /> : <Wand2 size={14} />} AI complete tech pack</button>
                </div>
              </div>
              <MarketFit fit={m.market_fit} cost={m.estimated_cost} price={m.target_price} />
              <Costing c={m.costing} />
              <Field label="Model name"><input className="input" value={m.name || ''} onChange={(e) => set('name', e.target.value)} /></Field>
              <Field label="Concept"><textarea className="input" value={m.concept || ''} onChange={(e) => set('concept', e.target.value)} /></Field>
              <Field label="Design story / who it's for"><textarea className="input" value={m.design_story || ''} onChange={(e) => set('design_story', e.target.value)} /></Field>
              <Field label="Upper construction"><textarea className="input" style={{ minHeight: 120 }} value={m.upper_construction || ''} onChange={(e) => set('upper_construction', e.target.value)} /></Field>
              <h3 style={{ marginTop: 20 }}>Materials</h3>
              <div className="grid g2" style={{ gap: '0 14px' }}>
                {MAT_PARTS.map(([k, label]) => (
                  <Field key={k} label={label}><input className="input" value={m.materials?.[k] || ''} onChange={(e) => setMat(k, e.target.value)} /></Field>
                ))}
                <Field label="Construction method"><input className="input" value={m.construction_method || ''} onChange={(e) => set('construction_method', e.target.value)} /></Field>
              </div>
              <div className="grid g3" style={{ gap: '0 14px' }}>
                <Field label="Colourways" hint="One per line"><ListInput value={m.colorways || []} onChange={(v) => set('colorways', v)} /></Field>
                <Field label="Details" hint="One per line"><ListInput value={m.details || []} onChange={(v) => set('details', v)} /></Field>
                <Field label="Hardware" hint="One per line"><ListInput value={m.hardware || []} onChange={(v) => set('hardware', v)} /></Field>
              </div>
              <Field label="Factory notes (goes to every factory: no factory names or prices)"><textarea className="input" style={{ minHeight: 140 }} value={m.factory_notes || ''} onChange={(e) => set('factory_notes', e.target.value)} /></Field>
              <Field label="Internal sourcing notes (never shown to factories)"><textarea className="input" style={{ minHeight: 90 }} value={m.sourcing_notes || ''} onChange={(e) => set('sourcing_notes', e.target.value)} placeholder="Which factories to ask, quotes heard, prices" /></Field>
              <Field label="Uniqueness notes"><textarea className="input" value={m.uniqueness_notes || ''} onChange={(e) => set('uniqueness_notes', e.target.value)} /></Field>
            </div>

            <div className="grid" style={{ gap: 16 }}>
              <div className="card card-pad">
                <div className="row between" style={{ marginBottom: 10 }}>
                  <h3 style={{ margin: 0 }}>Hero review</h3>
                  <button className="btn ghost sm" onClick={aiReview} disabled={!!busy}>{busy === 'review' ? <Spinner /> : <Star size={14} />} {m.scores ? 'Review again' : 'Run review board'}</button>
                </div>
                {m.scores ? <Scorecard scores={m.scores} hero={m.hero_score} /> : <p className="small muted" style={{ margin: 0 }}>Not reviewed yet. The board scores demand, uniqueness, supplier fit, margin, wearability and hero potential against the market data.</p>}
                {m.verdict && <p className="small" style={{ marginBottom: 0 }}>{m.verdict}</p>}
                {m.evidence?.fix && <p className="small" style={{ marginBottom: 0 }}><b>Fix:</b> {m.evidence.fix}</p>}
                {m.evidence?.evidence?.length > 0 && (<>
                  <div className="small" style={{ fontWeight: 650, marginTop: 10 }}>Market evidence</div>
                  <ul className="small" style={{ margin: '4px 0 0', paddingLeft: 18, lineHeight: 1.6 }}>{m.evidence.evidence.map((e, i) => <li key={i}>{e}</li>)}</ul>
                </>)}
                {m.evidence?.closest_existing?.length > 0 && <p className="small muted" style={{ marginBottom: 0 }}><b>Closest products:</b> {m.evidence.closest_existing.join('; ')}</p>}
              </div>
              <div className="card card-pad">
                <h3>Basics</h3>
                <Field label="Category"><select className="input" value={m.category} onChange={(e) => set('category', e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
                <Field label="For"><select className="input" value={m.gender || ''} onChange={(e) => set('gender', e.target.value)}><option value="">—</option>{GENDERS.map((c) => <option key={c}>{c}</option>)}</select></Field>
                <Field label="Season"><select className="input" value={m.season || ''} onChange={(e) => set('season', e.target.value)}><option value="">—</option>{SEASONS.map((c) => <option key={c}>{c}</option>)}</select></Field>
                <Field label="Size range"><input className="input" value={m.size_range || ''} onChange={(e) => set('size_range', e.target.value)} /></Field>
              </div>
              <div className="card card-pad">
                <h3>Price</h3>
                <Field label="Target selling price (Tk)"><input className="input" type="number" value={m.target_price ?? ''} onChange={(e) => set('target_price', e.target.value)} /></Field>
                <Field label="Estimated factory cost (Tk/pair)"><input className="input" type="number" value={m.estimated_cost ?? ''} onChange={(e) => set('estimated_cost', e.target.value)} /></Field>
                {m.target_price && m.estimated_cost ? (() => {
                  const mg = marginFor(m.target_price, m.estimated_cost, pricing.overhead_per_pair)
                  const ok = mg >= pricing.target_margin_pct
                  const pc = priceCheck(m.target_price, m.estimated_cost, pricing)
                  return <div className={`notice ${ok ? 'ok' : ''}`}>Factory cost is <b>{pc.actualCostPct}%</b> of the selling price (limit {pc.costPct}%, at most {taka(pc.maxFactory)}). Net profit after marketing and running costs: <b>{taka(pc.net)} ({pc.netPct}%)</b>.</div>
                })() : <p className="small muted">Add price and cost to see the margin.</p>}
              </div>
              <div className="card card-pad">
                <h3>Classification</h3>
                <ChipSelect options={CLASSIFICATIONS} value={m.classifications || []} onChange={(v) => set('classifications', v)} />
              </div>
              {profile?.role === 'admin' && <button className="btn danger" onClick={remove}><Trash2 size={15} /> Delete model</button>}
            </div>
          </div>
        )}

        {tab === 'Sketch and photos' && (
          <div className="grid" style={{ gap: 16 }}>
            <div className="card card-pad">
              <div className="row between" style={{ marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>Technical sketch</h3>
                <button className="btn sm" onClick={aiSketch} disabled={!!busy}>{busy === 'sketch' ? <><Spinner /> Drawing…</> : <><Sparkles size={14} /> {m.sketch_svg ? 'Redraw sketch' : 'Generate sketch'}</>}</button>
              </div>
              {m.sketch_svg ? <Svg markup={m.sketch_svg} /> : <div className="empty"><span className="serif">No sketch yet</span>Fill the tech pack, then generate a side, top and outsole line drawing for the factory.</div>}
            </div>
            <div className="card card-pad">
              <div className="row between" style={{ marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>Photos & references</h3>
                <label className="btn ghost sm" style={{ cursor: 'pointer' }}>{busy === 'img' ? <Spinner /> : <ImagePlus size={14} />} Upload photos<input type="file" accept="image/*" multiple hidden onChange={addImages} /></label>
              </div>
              <p className="small muted" style={{ marginTop: 0 }}>Add reference images, renders, or photos of the supplier's sample. The first photo becomes the cover on the board.</p>
              <div className="grid g4">
                {(m.images || []).map((u) => (
                  <div key={u} style={{ position: 'relative' }}>
                    <img src={u} alt="" loading="lazy" decoding="async" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 10, border: '1px solid var(--rule)' }} />
                    <button className="icon-btn" style={{ position: 'absolute', top: 6, right: 6, background: '#fff' }} onClick={() => removeImage(u)}><X size={14} /></button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'Supplier match' && (
          <div className="card card-pad">
            <div className="row between" style={{ marginBottom: 6 }}>
              <h3 style={{ margin: 0 }}>Best suppliers for this model</h3>
              <button className="btn sm" onClick={aiMatch} disabled={!!busy || !suppliers.length}>{busy === 'match' ? <Spinner /> : <Sparkles size={14} />} AI deep match</button>
            </div>
            <p className="small muted">Ranked by category, construction, materials, detailing and sole needs against each supplier's profile. AI deep match adds a second opinion with reasons.</p>
            {suppliers.length === 0 && <div className="empty"><span className="serif">No suppliers yet</span><Link to="/suppliers" style={{ color: 'var(--leather)', fontWeight: 800 }}>Add your 5 suppliers</Link> to start matching.</div>}
            {ranking.map((r, i) => {
              const s = supplierById(r.supplier_id)
              const ai = aiScores[r.supplier_id]
              return (
                <motion.div key={r.supplier_id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * .05 }}
                  style={{ display: 'grid', gridTemplateColumns: '60px 1fr auto', gap: 16, padding: '16px 0', borderTop: '1px solid var(--rule)', alignItems: 'start' }}>
                  <div><ScoreBadge score={r.score} /><div className="small muted">fit</div></div>
                  <div>
                    <div className="row" style={{ gap: 8 }}>
                      <Link to={`/suppliers/${s.id}`} style={{ fontWeight: 800, fontSize: 15 }}>{s.name}</Link>
                      {i === 0 && r.score > 0 && <span className="tag leather">Best fit</span>}
                      {m.assigned_supplier_id === s.id && <span className="tag olive">Assigned</span>}
                      {ai && <span className="tag blue">AI {ai.score}</span>}
                    </div>
                    <div className="tags" style={{ marginTop: 8 }}>{r.reasons.map((x) => <span key={x} className="tag olive">✓ {x}</span>)}{r.gaps.map((x) => <span key={x} className="tag red">✕ {x}</span>)}</div>
                    {ai && <div className="small" style={{ marginTop: 8, color: 'var(--ink-2)' }}><b>AI:</b> {ai.reasons?.join(' ')} {ai.gaps?.length ? <span style={{ color: 'var(--red)' }}>Gaps: {ai.gaps.join('; ')}</span> : null}</div>}
                  </div>
                  <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                    <button className="btn wa sm" onClick={() => sendWhatsApp(s)}><Send size={13} /> Send on WhatsApp</button>
                    {m.assigned_supplier_id !== s.id && <button className="btn ghost sm" onClick={() => assign(s)}>Assign</button>}
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}

        {tab === 'Quotes' && (
          <div className="card card-pad">
            <div className="row between" style={{ marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Supplier quotes</h3>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn ghost sm" onClick={() => setSendForm({ ids: [], date: '', note: '' })}><Send size={14} /> Mark as sent</button>
                <button className="btn sm" onClick={() => setQuoteForm({ supplier_id: m.assigned_supplier_id || '', price_per_pair: '', sample_charge: '', sample_days: '', notes: '' })}><Plus size={14} /> Add quote</button>
              </div>
            </div>
            {!m.target_price && <div className="notice" style={{ marginBottom: 12 }}>Set a target selling price on the Tech Pack tab to see margins.</div>}
            {quotes.some((q) => q.status !== 'quoted') && (
              <div style={{ marginBottom: 16 }}>
                <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>Sent to suppliers ({quotes.filter((q) => q.status !== 'quoted').length})</div>
                <table className="table">
                  <tbody>
                    {quotes.filter((q) => q.status !== 'quoted').map((q) => (
                      <tr key={q.id}>
                        <td><b>{q.suppliers?.name}</b></td>
                        <td>{q.status === 'sent' ? <span className="tag warn">Waiting for quote</span> : <span className="tag">Declined</span>}</td>
                        <td className="small muted">Sent {timeAgo(q.sent_at || q.created_at)}</td>
                        <td className="small muted">{q.notes}</td>
                        <td style={{ textAlign: 'right' }}>{q.status === 'sent' && <>
                          <button className="btn sm" onClick={() => setQuoteForm({ id: q.id, supplier_id: q.supplier_id, price_per_pair: '', sample_charge: '', sample_days: '', notes: q.notes || '' })}>Enter quote</button>{' '}
                          <button className="btn ghost sm" onClick={() => declineQuote(q)}>Declined</button>
                        </>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {quotes.filter((q) => q.status === 'quoted').length === 0 ? <div className="empty">No prices yet. Use "Mark as sent" when you forward this design, then "Enter quote" when a supplier replies.</div> : (
              <table className="table">
                <thead><tr><th>Supplier</th><th>Price / pair</th><th>Gross margin</th><th>Sample</th><th>Notes</th><th>Date</th><th></th></tr></thead>
                <tbody>
                  {quotes.filter((x) => x.status === 'quoted').sort((a, b) => a.price_per_pair - b.price_per_pair).map((q, i, arr) => {
                    const mg = marginFor(m.target_price, q.price_per_pair, pricing.overhead_per_pair)
                    return (
                      <tr key={q.id}>
                        <td><b>{q.suppliers?.name}</b> {i === 0 && arr.length > 1 && <span className="tag olive">Lowest</span>} {q.chosen && <span className="tag leather">Chosen</span>}</td>
                        <td><b>{taka(q.price_per_pair)}</b></td>
                        <td>{mg === null ? '—' : <span className={`tag ${mg >= pricing.target_margin_pct ? 'olive' : 'red'}`}>{mg}%</span>}</td>
                        <td className="small">{q.sample_charge ? taka(q.sample_charge) : '—'}{q.sample_days ? `, ${q.sample_days} days` : ''}</td>
                        <td className="small muted">{q.notes}</td>
                        <td className="small muted">{timeAgo(q.quoted_at || q.created_at)}</td>
                        <td>{!q.chosen && <button className="btn ghost sm" onClick={() => chooseQuote(q)}>Choose</button>}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {tab === 'History' && (
          <div className="card card-pad">
            <h3>History</h3>
            {activity.length === 0 && <p className="muted small">No history yet.</p>}
            {activity.map((a) => (
              <div key={a.id} className="row between small" style={{ padding: '10px 0', borderBottom: '1px solid var(--rule)' }}>
                <span><b>{a.profiles?.full_name}</b> {a.action}{a.suppliers ? ` with ${a.suppliers.name}` : ''}{a.note ? `: ${a.note}` : ''}</span>
                <span className="muted">{new Date(a.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
              </div>
            ))}
          </div>
        )}
      </motion.div>

      <Modal open={!!quoteForm} onClose={() => setQuoteForm(null)} title="Add supplier quote"
        footer={<><button className="btn ghost" onClick={() => setQuoteForm(null)}>Cancel</button><button className="btn leather" onClick={saveQuote}>Save quote</button></>}>
        {quoteForm && <>
          <Field label="Supplier"><select className="input" disabled={!!quoteForm.id} value={quoteForm.supplier_id} onChange={(e) => setQuoteForm((q) => ({ ...q, supplier_id: e.target.value }))}><option value="">Select…</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <div className="grid g3">
            <Field label="Price per pair (Tk)"><input className="input" type="number" value={quoteForm.price_per_pair} onChange={(e) => setQuoteForm((q) => ({ ...q, price_per_pair: e.target.value }))} /></Field>
            <Field label="Sample charge (Tk)"><input className="input" type="number" value={quoteForm.sample_charge} onChange={(e) => setQuoteForm((q) => ({ ...q, sample_charge: e.target.value }))} /></Field>
            <Field label="Sample days"><input className="input" type="number" value={quoteForm.sample_days} onChange={(e) => setQuoteForm((q) => ({ ...q, sample_days: e.target.value }))} /></Field>
          </div>
          {m.target_price && quoteForm.price_per_pair && (
            <div className="notice" style={{ marginBottom: 12 }}>At {taka(m.target_price)} this quote is <b>{priceCheck(m.target_price, quoteForm.price_per_pair, pricing).actualCostPct}%</b> of the selling price (limit {priceCheck(m.target_price, 0, pricing).costPct}%, at most {taka(priceCheck(m.target_price, 0, pricing).maxFactory)}). Net profit: <b>{priceCheck(m.target_price, quoteForm.price_per_pair, pricing).netPct}%</b></div>
          )}
          <Field label="Notes"><textarea className="input" value={quoteForm.notes} onChange={(e) => setQuoteForm((q) => ({ ...q, notes: e.target.value }))} /></Field>
        </>}
      </Modal>
      <Modal open={!!sendForm} onClose={() => setSendForm(null)} title="Mark design as sent"
        footer={<><button className="btn ghost" onClick={() => setSendForm(null)}>Cancel</button><button className="btn leather" onClick={saveSent}>Save</button></>}>
        {sendForm && <>
          <Field label="Which suppliers did you send it to?">
            <div style={{ display: 'grid', gap: 6 }}>
              {suppliers.map((s) => {
                const already = quotes.some((q) => q.supplier_id === s.id)
                return (
                  <label key={s.id} className="row small" style={{ gap: 8, opacity: already ? 0.5 : 1 }}>
                    <input type="checkbox" disabled={already} checked={sendForm.ids.includes(s.id)} onChange={(e) => setSendForm((f) => ({ ...f, ids: e.target.checked ? [...f.ids, s.id] : f.ids.filter((x) => x !== s.id) }))} />
                    {s.name}{already && ' (already in the list)'}
                  </label>
                )
              })}
            </div>
          </Field>
          <div className="grid g2">
            <Field label="Sent on (leave empty for today)"><input className="input" type="date" value={sendForm.date} onChange={(e) => setSendForm((f) => ({ ...f, date: e.target.value }))} /></Field>
            <Field label="Note (optional)"><input className="input" value={sendForm.note} placeholder="e.g. sent PDF on WhatsApp" onChange={(e) => setSendForm((f) => ({ ...f, note: e.target.value }))} /></Field>
          </div>
        </>}
      </Modal>
    </Page>
  )
}
