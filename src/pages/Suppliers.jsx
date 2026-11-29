import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Phone, MapPin } from 'lucide-react'
import { supabase, logActivity } from '../lib/supabase'
import { Page, Modal, Field, useToast, Spinner, Stagger, Item } from '../components/ui'

export default function Suppliers() {
  const nav = useNavigate()
  const toast = useToast()
  const [list, setList] = useState([])
  const [counts, setCounts] = useState({})
  const [loading, setLoading] = useState(true)
  const [add, setAdd] = useState(null)

  useEffect(() => {
    supabase.from('suppliers').select('*').order('name').then(({ data }) => { setList(data || []); setLoading(false) })
    supabase.from('models').select('assigned_supplier_id,status').then(({ data }) => {
      const c = {}
      ;(data || []).forEach((m) => { if (m.assigned_supplier_id) { c[m.assigned_supplier_id] ??= { all: 0, open: 0 }; c[m.assigned_supplier_id].all++; if (!['launched', 'dropped'].includes(m.status)) c[m.assigned_supplier_id].open++ } })
      setCounts(c)
    })
  }, [])

  const create = async () => {
    if (!add.name) return toast('Add the supplier name', 'error')
    const { data, error } = await supabase.from('suppliers').insert(add).select('id').single()
    if (error) return toast(error.message, 'error')
    logActivity(`added supplier ${add.name}`, { supplier_id: data.id })
    nav(`/suppliers/${data.id}`)
  }

  return (
    <Page title="Suppliers" sub="Each supplier's skills, materials and prices. This is what the matching uses."
      actions={<button className="btn leather" onClick={() => setAdd({ name: '', contact_person: '', whatsapp: '', location: '' })}><Plus size={16} /> Add supplier</button>}>
      {loading ? <div className="empty"><Spinner /></div> : list.length === 0 ? (
        <div className="card empty"><span className="serif">No suppliers yet</span>Add your 5 suppliers with their expertise and materials so new models go to the right factory.</div>
      ) : (
        <Stagger className="grid g3">
          {list.map((s) => {
            const filled = ['categories', 'construction_methods', 'upper_materials', 'outsoles', 'insoles', 'detailing'].filter((k) => s[k]?.length).length
            return (
              <Item key={s.id} className="card card-pad" style={{ cursor: 'pointer', opacity: s.active ? 1 : .55 }} onClick={() => nav(`/suppliers/${s.id}`)}>
                <div className="row between">
                  <div className="wide" style={{ fontSize: 19, fontWeight: 750, lineHeight: 1.15 }}>{s.name}</div>
                  {s.quality_rating && <span className="tag amber">{'★'.repeat(s.quality_rating)}</span>}
                </div>
                <div className="small muted row wrap" style={{ gap: 12, margin: '6px 0 12px' }}>
                  {s.contact_person && <span>{s.contact_person}</span>}
                  {s.whatsapp && <span className="row" style={{ gap: 4 }}><Phone size={12} />{s.whatsapp}</span>}
                  {s.location && <span className="row" style={{ gap: 4 }}><MapPin size={12} />{s.location}</span>}
                </div>
                {s.strongest_in && <div className="small" style={{ marginBottom: 8 }}><b>Strongest in:</b> {s.strongest_in}</div>}
                <div className="tags">{(s.categories || []).map((c) => <span key={c} className="tag leather">{c}</span>)}</div>
                <div className="tags" style={{ marginTop: 6 }}>{(s.upper_materials || []).slice(0, 5).map((c) => <span key={c} className="tag">{c}</span>)}</div>
                <div className="row between small" style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--rule)' }}>
                  <span><b>{counts[s.id]?.open || 0}</b> open of {counts[s.id]?.all || 0} models</span>
                  <span className={filled >= 5 ? 'muted' : ''} style={filled < 5 ? { color: 'var(--red)', fontWeight: 700 } : {}}>Profile {Math.round((filled / 6) * 100)}% filled</span>
                </div>
              </Item>
            )
          })}
        </Stagger>
      )}

      <Modal open={!!add} onClose={() => setAdd(null)} title="Add supplier"
        footer={<><button className="btn ghost" onClick={() => setAdd(null)}>Cancel</button><button className="btn leather" onClick={create}>Create & fill profile</button></>}>
        {add && <div className="grid g2">
          <Field label="Supplier / factory name"><input className="input" value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} /></Field>
          <Field label="Contact person"><input className="input" value={add.contact_person} onChange={(e) => setAdd({ ...add, contact_person: e.target.value })} /></Field>
          <Field label="WhatsApp number" hint="e.g. 01712345678"><input className="input" value={add.whatsapp} onChange={(e) => setAdd({ ...add, whatsapp: e.target.value })} /></Field>
          <Field label="Location"><input className="input" value={add.location} onChange={(e) => setAdd({ ...add, location: e.target.value })} /></Field>
        </div>}
      </Modal>
    </Page>
  )
}
