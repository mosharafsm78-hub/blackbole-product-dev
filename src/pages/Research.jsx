import { useEffect, useMemo, useState } from 'react'
import { Plus, Search, Trash2, ImagePlus, ExternalLink } from 'lucide-react'
import { supabase, uploadImage, logActivity } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { RESEARCH_KINDS, kindLabel, CATEGORIES, GENDERS, SEASONS, COMPETITORS, taka } from '../lib/constants'
import { Page, Modal, Field, ChipSelect, useToast, Spinner, Stagger, Item } from '../components/ui'

const blank = { kind: 'competitor_product', title: '', brand: '', category: '', gender: '', season: '', price: '', materials: '', description: '', sales_signal: '', image_url: '', source_url: '', tags: [] }

export default function Research() {
  const { profile } = useAuth()
  const toast = useToast()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [kind, setKind] = useState('')
  const [cat, setCat] = useState('')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = () => supabase.from('research_items').select('*').order('created_at', { ascending: false }).then(({ data }) => { setItems(data || []); setLoading(false) })
  useEffect(() => { load() }, [])

  const shown = useMemo(() => items.filter((i) =>
    (!kind || i.kind === kind) && (!cat || i.category === cat) &&
    (!q || `${i.title} ${i.brand} ${i.materials} ${i.description} ${i.tags?.join(' ')}`.toLowerCase().includes(q.toLowerCase()))
  ), [items, kind, cat, q])

  const save = async () => {
    if (!edit.title) return toast('Add a title', 'error')
    setBusy(true)
    const row = { ...edit, price: edit.price === '' ? null : Number(edit.price) }
    delete row.created_at
    const res = row.id
      ? await supabase.from('research_items').update(row).eq('id', row.id)
      : await supabase.from('research_items').insert({ ...row, created_by: profile.id })
    setBusy(false)
    if (res.error) return toast(res.error.message, 'error')
    if (!row.id) logActivity(`added research: ${row.title}`)
    toast('Saved to the library')
    setEdit(null); load()
  }

  const remove = async (id) => {
    if (!confirm('Delete this research item?')) return
    const { error } = await supabase.from('research_items').delete().eq('id', id)
    if (error) return toast(error.message, 'error')
    setEdit(null); load()
  }

  const onImage = async (e) => {
    const f = e.target.files?.[0]; if (!f) return
    setBusy(true)
    try { const url = await uploadImage(f, 'research'); setEdit((x) => ({ ...x, image_url: url })) } catch (err) { toast(err.message, 'error') }
    setBusy(false)
  }

  const set = (k) => (e) => setEdit((x) => ({ ...x, [k]: e?.target ? e.target.value : e }))

  return (
    <Page title="Research Library" sub="Everything the team knows about the market. The Design Studio reads this before creating any concept."
      actions={<button className="btn leather" onClick={() => setEdit({ ...blank })}><Plus size={16} /> Add research</button>}>
      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <div className="row wrap" style={{ gap: 10 }}>
          <div style={{ position: 'relative', flex: '1 1 240px' }}>
            <Search size={15} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--ink-3)' }} />
            <input className="input" style={{ paddingLeft: 34 }} placeholder="Search title, brand, material…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="input" style={{ width: 180 }} value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">All categories</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="chips" style={{ marginTop: 12 }}>
          <button className={`chip ${!kind ? 'on' : ''}`} onClick={() => setKind('')}>All · {items.length}</button>
          {RESEARCH_KINDS.map((k) => (
            <button key={k.key} className={`chip ${kind === k.key ? 'on' : ''}`} onClick={() => setKind(k.key)}>
              {k.label} · {items.filter((i) => i.kind === k.key).length}
            </button>
          ))}
        </div>
      </div>

      {loading ? <div className="empty"><Spinner /></div> : shown.length === 0 ? (
        <div className="card empty">
          <span className="serif">Your library is empty</span>
          Add competitor products, season best-sellers, global trends and your own past models.<br />The more you add, the more unique the concepts get.
        </div>
      ) : (
        <Stagger className="grid g3">
          {shown.map((i) => (
            <Item key={i.id} className="card" style={{ overflow: 'hidden', cursor: 'pointer' }} onClick={() => setEdit({ ...blank, ...i, price: i.price ?? '' })}>
              {i.image_url
                ? <div style={{ height: 170, background: `#fff url(${i.image_url}) center/contain no-repeat`, borderBottom: '1px solid var(--line)' }} />
                : <div style={{ height: 8, background: 'var(--leather-soft)' }} />}
              <div className="card-pad">
                <div className="row between">
                  <span className="tag leather">{kindLabel(i.kind)}</span>
                  {i.price && <b className="small">{taka(i.price)}</b>}
                </div>
                <div style={{ fontWeight: 800, fontSize: 15, margin: '10px 0 4px' }}>{i.title}</div>
                <div className="small muted">{[i.brand, i.category, i.gender, i.season].filter(Boolean).join(' · ')}</div>
                {i.materials && <div className="small" style={{ marginTop: 8 }}><b>Materials:</b> {i.materials}</div>}
                {i.sales_signal && <div className="small" style={{ marginTop: 4 }}><b>Sales signal:</b> {i.sales_signal}</div>}
                {i.description && <p className="small muted" style={{ margin: '8px 0 0', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{i.description}</p>}
              </div>
            </Item>
          ))}
        </Stagger>
      )}

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit research' : 'Add research'}
        footer={<>
          {edit?.id && profile?.role === 'admin' && <button className="btn danger" style={{ marginRight: 'auto' }} onClick={() => remove(edit.id)}><Trash2 size={15} /> Delete</button>}
          <button className="btn ghost" onClick={() => setEdit(null)}>Cancel</button>
          <button className="btn leather" onClick={save} disabled={busy}>{busy ? <Spinner /> : 'Save'}</button>
        </>}>
        {edit && <>
          <Field label="Type"><ChipSelect single options={RESEARCH_KINDS.map((k) => k.label)} value={kindLabel(edit.kind)} onChange={(v) => v && setEdit((x) => ({ ...x, kind: RESEARCH_KINDS.find((k) => k.label === v).key }))} /></Field>
          <Field label="Title" hint="e.g. Zuqo braided leather slide, or 'Chunky loafers sell fast in winter'"><input className="input" value={edit.title} onChange={set('title')} /></Field>
          <div className="grid g2">
            <Field label="Brand">
              <input className="input" list="brands" value={edit.brand || ''} onChange={set('brand')} />
              <datalist id="brands">{COMPETITORS.map((c) => <option key={c} value={c} />)}<option value="BlackBole" /></datalist>
            </Field>
            <Field label="Price (Tk)"><input className="input" type="number" value={edit.price} onChange={set('price')} /></Field>
            <Field label="Category"><select className="input" value={edit.category || ''} onChange={set('category')}><option value="">—</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Gender"><select className="input" value={edit.gender || ''} onChange={set('gender')}><option value="">—</option>{GENDERS.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Season"><select className="input" value={edit.season || ''} onChange={set('season')}><option value="">—</option>{SEASONS.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Materials"><input className="input" value={edit.materials || ''} onChange={set('materials')} placeholder="Upper, sole…" /></Field>
          </div>
          <Field label="Sales signal" hint="How well it sells: best-seller, sold out, slow, many reviews, long-running ad…"><input className="input" value={edit.sales_signal || ''} onChange={set('sales_signal')} /></Field>
          <Field label="Notes / description"><textarea className="input" value={edit.description || ''} onChange={set('description')} /></Field>
          <div className="grid g2">
            <Field label="Source link"><div className="row"><input className="input" value={edit.source_url || ''} onChange={set('source_url')} />{edit.source_url && <a className="icon-btn" href={edit.source_url} target="_blank" rel="noreferrer"><ExternalLink size={16} /></a>}</div></Field>
            <Field label="Tags" hint="Comma separated"><input className="input" value={(edit.tags || []).join(', ')} onChange={(e) => setEdit((x) => ({ ...x, tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean) }))} /></Field>
          </div>
          <Field label="Photo">
            <div className="row">
              <label className="btn ghost sm" style={{ cursor: 'pointer' }}><ImagePlus size={15} /> Upload photo<input type="file" accept="image/*" hidden onChange={onImage} /></label>
              {edit.image_url && <img src={edit.image_url} alt="" style={{ height: 60, borderRadius: 8, border: '1px solid var(--line)' }} />}
            </div>
          </Field>
        </>}
      </Modal>
    </Page>
  )
}
