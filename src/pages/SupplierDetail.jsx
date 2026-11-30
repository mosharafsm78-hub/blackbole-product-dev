import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Save, Trash2, ArrowLeft } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { CATEGORIES, CONSTRUCTION_METHODS, UPPER_MATERIALS, LININGS, INSOLES, OUTSOLES, DETAILING, HARDWARE, statusLabel, taka, timeAgo } from '../lib/constants'
import { Page, Field, MultiPick, ChipSelect, useToast, Spinner, StatusTag } from '../components/ui'

const PRICE_FIELDS = [
  ['price_sandal_pu', 'Sandal, PU'], ['price_sandal_leather', 'Sandal, leather'],
  ['price_loafer_pu', 'Loafer, PU'], ['price_loafer_leather', 'Loafer, leather'],
  ['price_shoe_pu', 'Shoe, PU'], ['price_shoe_leather', 'Shoe, leather'],
]

export default function SupplierDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { profile } = useAuth()
  const toast = useToast()
  const [s, setS] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [models, setModels] = useState([])
  const [quotes, setQuotes] = useState([])

  useEffect(() => {
    supabase.from('suppliers').select('*').eq('id', id).single().then(({ data }) => setS(data))
    supabase.from('models').select('id,code,name,status,category').eq('assigned_supplier_id', id).order('updated_at', { ascending: false }).then(({ data }) => setModels(data || []))
    supabase.from('quotes').select('*, models(id,name,code)').eq('supplier_id', id).order('created_at', { ascending: false }).then(({ data }) => setQuotes(data || []))
  }, [id])

  if (!s) return <Page title="Loading…"><div className="empty"><Spinner /></div></Page>

  const set = (k, v) => { setS((x) => ({ ...x, [k]: v })); setDirty(true) }
  const save = async () => {
    const row = { ...s }; delete row.id; delete row.created_at; delete row.updated_at
    for (const k of ['sample_days', 'lead_time_days', 'quality_rating']) row[k] = row[k] === '' || row[k] === null ? null : Number(row[k])
    const { error } = await supabase.from('suppliers').update(row).eq('id', id)
    if (error) return toast(error.message, 'error')
    setDirty(false); toast('Supplier saved')
  }
  const remove = async () => {
    if (!confirm(`Delete ${s.name}? Their quotes will be removed too. Consider marking inactive instead.`)) return
    const { error } = await supabase.from('suppliers').delete().eq('id', id)
    if (error) return toast(error.message, 'error')
    nav('/suppliers')
  }

  const priced = quotes.filter((q) => q.status === 'quoted' && q.price_per_pair != null)
  const avg = priced.length ? priced.reduce((a, q) => a + Number(q.price_per_pair), 0) / priced.length : null

  return (
    <Page title={s.name} sub="Capabilities used for matching new models."
      actions={<>
        <Link className="btn ghost sm" to="/suppliers"><ArrowLeft size={14} /> Suppliers</Link>
        <button className="btn leather" onClick={save} disabled={!dirty}><Save size={15} /> {dirty ? 'Save changes' : 'Saved'}</button>
      </>}>
      <div className="split">
        <div className="card card-pad">
          <h3>Contact</h3>
          <div className="grid g2" style={{ gap: '0 14px' }}>
            <Field label="Name"><input className="input" value={s.name || ''} onChange={(e) => set('name', e.target.value)} /></Field>
            <Field label="Contact person"><input className="input" value={s.contact_person || ''} onChange={(e) => set('contact_person', e.target.value)} /></Field>
            <Field label="WhatsApp"><input className="input" value={s.whatsapp || ''} onChange={(e) => set('whatsapp', e.target.value)} /></Field>
            <Field label="Location"><input className="input" value={s.location || ''} onChange={(e) => set('location', e.target.value)} /></Field>
          </div>

          <h3 style={{ marginTop: 18 }}>Expertise</h3>
          <Field label="Categories they make"><MultiPick options={CATEGORIES} value={s.categories || []} onChange={(v) => set('categories', v)} /></Field>
          <Field label="Strongest in"><input className="input" value={s.strongest_in || ''} onChange={(e) => set('strongest_in', e.target.value)} placeholder="e.g. hand-stitched leather loafers" /></Field>
          <Field label="Construction methods"><MultiPick options={CONSTRUCTION_METHODS} value={s.construction_methods || []} onChange={(v) => set('construction_methods', v)} /></Field>

          <h3 style={{ marginTop: 18 }}>Materials</h3>
          <Field label="Upper materials"><MultiPick options={UPPER_MATERIALS} value={s.upper_materials || []} onChange={(v) => set('upper_materials', v)} /></Field>
          <Field label="Leather finishes & colours"><input className="input" value={s.leather_finishes || ''} onChange={(e) => set('leather_finishes', e.target.value)} placeholder="e.g. matte, crushed, tan/black/brown; custom dye possible" /></Field>
          <Field label="Linings"><MultiPick options={LININGS} value={s.linings || []} onChange={(v) => set('linings', v)} /></Field>
          <Field label="Insoles"><MultiPick options={INSOLES} value={s.insoles || []} onChange={(v) => set('insoles', v)} /></Field>
          <Field label="Outsoles"><MultiPick options={OUTSOLES} value={s.outsoles || []} onChange={(v) => set('outsoles', v)} /></Field>
          <Field label="Custom sole mold"><ChipSelect single options={['Yes', 'No']} value={s.custom_sole_mold ? 'Yes' : 'No'} onChange={(v) => set('custom_sole_mold', v === 'Yes')} /></Field>

          <h3 style={{ marginTop: 18 }}>Detailing & hardware</h3>
          <Field label="Detailing"><MultiPick options={DETAILING} value={s.detailing || []} onChange={(v) => set('detailing', v)} /></Field>
          <Field label="Hardware"><MultiPick options={HARDWARE} value={s.hardware || []} onChange={(v) => set('hardware', v)} /></Field>

          <h3 style={{ marginTop: 18 }}>Price range per pair</h3>
          <div className="grid g2" style={{ gap: '0 14px' }}>
            {PRICE_FIELDS.map(([k, l]) => <Field key={k} label={l}><input className="input" value={s[k] || ''} onChange={(e) => set(k, e.target.value)} placeholder="e.g. 650-900" /></Field>)}
          </div>
        </div>

        <div className="grid" style={{ gap: 16 }}>
          <div className="card card-pad">
            <h3>Working details</h3>
            <Field label="Quality rating"><ChipSelect single options={['1', '2', '3', '4', '5']} value={s.quality_rating ? String(s.quality_rating) : ''} onChange={(v) => set('quality_rating', v ? Number(v) : null)} /></Field>
            <Field label="MOQ"><input className="input" value={s.moq || ''} onChange={(e) => set('moq', e.target.value)} /></Field>
            <div className="grid g2" style={{ gap: '0 10px' }}>
              <Field label="Sample days"><input className="input" type="number" value={s.sample_days ?? ''} onChange={(e) => set('sample_days', e.target.value)} /></Field>
              <Field label="Lead time days"><input className="input" type="number" value={s.lead_time_days ?? ''} onChange={(e) => set('lead_time_days', e.target.value)} /></Field>
            </div>
            <Field label="Monthly capacity"><input className="input" value={s.monthly_capacity || ''} onChange={(e) => set('monthly_capacity', e.target.value)} /></Field>
            <Field label="Notes"><textarea className="input" value={s.notes || ''} onChange={(e) => set('notes', e.target.value)} /></Field>
            <label className="row small"><input type="checkbox" checked={s.active} onChange={(e) => set('active', e.target.checked)} /> Active (included in matching)</label>
          </div>
          <div className="card card-pad">
            <h3>Quote history</h3>
            {avg && <p className="small">Average quote: <b>{taka(avg)}</b> across {priced.length}</p>}
            {quotes.length === 0 && <p className="small muted">No quotes yet.</p>}
            {quotes.slice(0, 10).map((q) => (
              <div key={q.id} className="row between small" style={{ padding: '7px 0', borderBottom: '1px solid var(--rule)' }}>
                <Link to={`/models/${q.models?.id}`} style={{ fontWeight: 700 }}>{q.models?.name}</Link>
                <span>{q.status === 'quoted' ? <b>{taka(q.price_per_pair)}</b> : <span className={`tag ${q.status === 'sent' ? 'warn' : ''}`}>{q.status === 'sent' ? 'Waiting for quote' : 'Declined'}</span>} <span className="muted">{timeAgo(q.quoted_at || q.sent_at || q.created_at)}</span></span>
              </div>
            ))}
          </div>
          <div className="card card-pad">
            <h3>Assigned models</h3>
            {models.length === 0 && <p className="small muted">None yet.</p>}
            {models.map((m) => (
              <div key={m.id} className="row between small" style={{ padding: '7px 0', borderBottom: '1px solid var(--rule)' }}>
                <Link to={`/models/${m.id}`} style={{ fontWeight: 700 }}>{m.name}</Link>
                <StatusTag status={m.status} label={statusLabel(m.status)} />
              </div>
            ))}
          </div>
          {profile?.role === 'admin' && <button className="btn danger" onClick={remove}><Trash2 size={15} /> Delete supplier</button>}
        </div>
      </div>
    </Page>
  )
}
