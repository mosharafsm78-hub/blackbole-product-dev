import { useCallback, useEffect, useState } from 'react'
import { Plus, Search, Trash2, ImagePlus, ExternalLink, RefreshCw } from 'lucide-react'
import { supabase, uploadImage, logActivity } from '../lib/supabase'
import { scanSource } from '../lib/scanner'
import { useAuth } from '../lib/auth'
import { RESEARCH_KINDS, kindLabel, CATEGORIES, GENDERS, SEASONS, COMPETITORS, taka, money, timeAgo } from '../lib/constants'
import { Page, Modal, Field, ChipSelect, useToast, Spinner } from '../components/ui'

const PAGE = 48
const blank = { kind: 'competitor_product', title: '', brand: '', category: '', gender: '', season: '', price: '', materials: '', description: '', sales_signal: '', image_url: '', source_url: '', tags: [] }

function Scanner({ onDone }) {
  const toast = useToast()
  const [sources, setSources] = useState([])
  const [busy, setBusy] = useState(false)
  const [add, setAdd] = useState({ domain: '', brand: '' })
  const load = () => supabase.from('scan_sources').select('*').order('last_count', { ascending: false, nullsFirst: false }).then(({ data }) => setSources(data || []))
  useEffect(() => { load() }, [])

  const [progress, setProgress] = useState('')
  const run = async (scope = 'all') => {
    setBusy(true)
    const list = sources.filter((s) => s.enabled && (scope === 'all' || (scope === 'bd' ? (s.region || 'Bangladesh') === 'Bangladesh' : (s.region || 'Bangladesh') !== 'Bangladesh')))
    let found = 0, okStores = 0, done = 0
    const queue = [...list]
    const worker = async () => {
      while (queue.length) {
        const src = queue.shift()
        try { const r = await scanSource(src); found += r.footwear; okStores++ }
        catch (e) { await supabase.from('scan_sources').update({ last_scan: new Date().toISOString(), last_error: e.message }).eq('id', src.id) }
        done++; setProgress(`${done} of ${list.length}`)
      }
    }
    await Promise.all(Array.from({ length: 6 }, worker))
    toast(`Scan finished: ${found.toLocaleString()} footwear products from ${okStores} stores`)
    logActivity('ran the market scanner')
    setProgress(''); setBusy(false); load(); onDone()
  }

  const addSource = async () => {
    const domain = add.domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '').trim()
    if (!domain || !add.brand) return toast('Add the store address and brand name', 'error')
    const { error } = await supabase.from('scan_sources').insert({ domain, brand: add.brand })
    if (error) return toast(error.message, 'error')
    setAdd({ domain: '', brand: '' }); load()
  }

  const toggle = async (s) => { await supabase.from('scan_sources').update({ enabled: !s.enabled }).eq('id', s.id); load() }

  return (
    <div className="card card-pad" style={{ marginBottom: 16 }}>
      <div className="row between wrap">
        <div>
          <h3 style={{ margin: 0 }}>Market scanner</h3>
          <p className="small muted" style={{ margin: '4px 0 0', maxWidth: '70ch' }}>Pulls every shoe, sandal and boot from competitor online stores with price, discount, stock and launch date. Run it every week to catch new launches and sell-outs.</p>
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          {busy ? <button className="btn primary" disabled><Spinner /> Scanning {progress}</button> : <>
            <button className="btn primary" onClick={() => run('bd')}><RefreshCw size={15} /> Scan Bangladesh stores</button>
            <button className="btn" onClick={() => run('foreign')}><RefreshCw size={15} /> Scan foreign brands</button>
          </>}
        </div>
      </div>
      <table className="table" style={{ marginTop: 12 }}>
        <thead><tr><th>Brand</th><th>Region</th><th>Store</th><th>Footwear found</th><th>Last scan</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {sources.map((s) => (
            <tr key={s.id} style={{ opacity: s.enabled ? 1 : .5 }}>
              <td><b>{s.brand}</b>{s.is_own && <span className="tag pencil" style={{ marginLeft: 6 }}>Our store</span>}</td>
              <td className="small">{s.region || 'Bangladesh'}</td>
              <td className="small">{s.domain}</td>
              <td>{s.last_count ?? '—'}</td>
              <td className="small muted">{s.last_scan ? timeAgo(s.last_scan) : 'Never'}</td>
              <td className="small">{s.last_error ? <span style={{ color: 'var(--cut)' }}>{s.last_error.slice(0, 60)}</span> : s.last_scan ? 'OK' : '—'}</td>
              <td><button className="btn ghost sm" onClick={() => toggle(s)}>{s.enabled ? 'Pause' : 'Resume'}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="row wrap" style={{ marginTop: 12 }}>
        <input className="input" style={{ width: 240 }} placeholder="Store address, e.g. brandname.com" value={add.domain} onChange={(e) => setAdd({ ...add, domain: e.target.value })} />
        <input className="input" style={{ width: 180 }} placeholder="Brand name" value={add.brand} onChange={(e) => setAdd({ ...add, brand: e.target.value })} />
        <button className="btn ghost sm" onClick={addSource}><Plus size={14} /> Add store</button>
        <span className="small muted">Works with stores built on Shopify or WooCommerce.</span>
      </div>
    </div>
  )
}


const PART_LABELS = { upper: 'Uppers', outsole: 'Outsoles', lining: 'Linings', insole: 'Insoles', construction: 'Construction', closure: 'Closures' }
function MaterialIntel({ cat }) {
  const [d, setD] = useState(null)
  useEffect(() => { setD(null); supabase.rpc('material_intel', { cat: cat || null }).then(({ data }) => setD(data)) }, [cat])
  if (!d) return <div className="card card-pad" style={{ marginBottom: 16 }}><Spinner /></div>
  const parts = Object.keys(PART_LABELS).map((k) => [k, (d.components || []).filter((c) => c.part === k).slice(0, 8)]).filter(([, l]) => l.length)
  return (
    <div className="card card-pad" style={{ marginBottom: 16 }}>
      <div className="row between wrap">
        <h3 style={{ margin: 0 }}>What the market is made of{cat ? `: ${cat}` : ''}</h3>
        <span className="small muted">{d.spec_coverage}</span>
      </div>
      <div className="grid g3" style={{ marginTop: 12 }}>
        {(d.tier_price_bands || []).sort((a, b) => ['value', 'mid', 'premium'].indexOf(a.quality_tier) - ['value', 'mid', 'premium'].indexOf(b.quality_tier)).map((t) => (
          <div key={t.quality_tier} className="stat">
            <div className="stat-label">{t.quality_tier === 'premium' ? 'Premium quality' : t.quality_tier === 'mid' ? 'Mid quality' : 'Value quality'} · {t.n.toLocaleString()} products</div>
            <div className="stat-value" style={{ fontSize: 22 }}>{taka(t.p25)} to {taka(t.p75)}</div>
            <div className="stat-foot">Median {taka(t.median)}. {t.quality_tier === 'premium' ? 'Leather upper with leather lining or insole, or Tk 5,000+' : t.quality_tier === 'mid' ? 'Leather or suede upper, or Tk 2,500+' : 'PU, synthetic, PVC or EVA'}</div>
          </div>
        ))}
      </div>
      <div className="grid g3" style={{ marginTop: 14 }}>
        {parts.map(([k, list]) => (
          <div key={k}>
            <div className="small" style={{ fontWeight: 650, marginBottom: 6 }}>{PART_LABELS[k]}</div>
            <table className="table">
              <tbody>
                {list.map((c) => (
                  <tr key={c.material}><td style={{ padding: '5px 0', textTransform: 'capitalize' }}>{c.material}</td><td className="small muted" style={{ padding: '5px 6px' }}>{c.n}</td><td className="small" style={{ padding: '5px 0', textAlign: 'right' }}>{taka(c.median_price)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function Research() {
  const { profile } = useAuth()
  const toast = useToast()
  const [items, setItems] = useState([])
  const [count, setCount] = useState(0)
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [kind, setKind] = useState('')
  const [cat, setCat] = useState('')
  const [brand, setBrand] = useState('')
  const [stock, setStock] = useState('')
  const [sort, setSort] = useState('newest')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [edit, setEdit] = useState(null)
  const [busy, setBusy] = useState(false)
  const [showScanner, setShowScanner] = useState(false)
  const [showIntel, setShowIntel] = useState(true)
  const [tier, setTier] = useState('')
  const [region, setRegion] = useState('')

  const loadStats = () => supabase.rpc('research_stats').then(({ data }) => setStats(data))

  const load = useCallback(async (p = 0) => {
    setLoading(true)
    let query = supabase.from('research_items').select('*', { count: 'exact' })
    if (kind) query = query.eq('kind', kind)
    if (cat) query = query.eq('category', cat)
    if (brand) query = query.eq('brand', brand)
    if (tier) query = query.eq('quality_tier', tier)
    if (region) query = query.eq('region', region)
    if (stock === 'sold') query = query.eq('in_stock', false)
    if (stock === 'discount') query = query.not('compare_price', 'is', null)
    const qs = q.replace(/[,()%*]/g, ' ').trim()
    if (qs) query = query.or(`title.ilike.%${qs}%,materials.ilike.%${qs}%,description.ilike.%${qs}%`)
    if (sort === 'newest') query = query.order('launched_at', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false })
    if (sort === 'price_low') query = query.order('price', { ascending: true, nullsFirst: false })
    if (sort === 'price_high') query = query.order('price', { ascending: false, nullsFirst: false })
    const { data, count: c } = await query.range(p * PAGE, p * PAGE + PAGE - 1)
    setItems((prev) => (p === 0 ? data || [] : [...prev, ...(data || [])]))
    setCount(c || 0); setPage(p); setLoading(false)
  }, [kind, cat, brand, stock, sort, q, tier, region])

  useEffect(() => { loadStats() }, [])
  useEffect(() => { const t = setTimeout(() => load(0), q ? 300 : 0); return () => clearTimeout(t) }, [load, q])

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
    setEdit(null); load(0); loadStats()
  }

  const remove = async (id) => {
    if (!confirm('Delete this research item?')) return
    const { error } = await supabase.from('research_items').delete().eq('id', id)
    if (error) return toast(error.message, 'error')
    setEdit(null); load(0); loadStats()
  }

  const onImage = async (e) => {
    const f = e.target.files?.[0]; if (!f) return
    setBusy(true)
    try { const url = await uploadImage(f, 'research'); setEdit((x) => ({ ...x, image_url: url })) } catch (err) { toast(err.message, 'error') }
    setBusy(false)
  }
  const set = (k) => (e) => setEdit((x) => ({ ...x, [k]: e?.target ? e.target.value : e }))

  return (
    <Page title="Research library" sub="Every shoe the market sells, plus season insights and global trends. The design studio and review board read all of it."
      actions={<>
        <button className="btn ghost" onClick={() => setShowIntel((x) => !x)}>{showIntel ? 'Hide' : 'Show'} materials view</button>
        <button className="btn ghost" onClick={() => setShowScanner((x) => !x)}><RefreshCw size={15} /> Market scanner</button>
        <button className="btn primary" onClick={() => setEdit({ ...blank })}><Plus size={16} /> Add research</button>
      </>}>

      {stats && (
        <p className="headline" style={{ fontSize: 20 }}>
          <b>{stats.products.toLocaleString()}</b> footwear products tracked from <b>{stats.brands.length}</b> brands, plus {(stats.kinds.season_insight || 0) + (stats.kinds.global_trend || 0) + (stats.kinds.market_note || 0)} market insights.
        </p>
      )}
      {stats && (
        <div className="track" style={{ gridTemplateColumns: `repeat(${Math.min(8, stats.categories.length)}, minmax(0,1fr))`, marginBottom: 16 }}>
          {stats.categories.slice(0, 8).map((c) => (
            <button key={c.category} className={`stage ${cat === c.category ? 'has' : ''}`} style={{ border: 0, borderRight: '1px solid var(--rule)', background: 'none', textAlign: 'left', cursor: 'pointer', font: 'inherit' }} onClick={() => setCat(cat === c.category ? '' : c.category)}>
              <div className="stage-n">Median {taka(c.median_price)}</div>
              <div className="stage-name" style={{ minHeight: 0 }}>{c.category}</div>
              <div className="stage-count" style={{ fontSize: 26 }}>{c.n.toLocaleString()}</div>
              <span className="tick" />
            </button>
          ))}
        </div>
      )}

      {showScanner && <Scanner onDone={() => { load(0); loadStats() }} />}
      {showIntel && <MaterialIntel cat={cat} />}

      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <div className="row wrap" style={{ gap: 10 }}>
          <div style={{ position: 'relative', flex: '1 1 240px' }}>
            <Search size={15} style={{ position: 'absolute', left: 11, top: 11, color: 'var(--ink-3)' }} />
            <input className="input" style={{ paddingLeft: 34 }} placeholder="Search name, material, description" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="input" style={{ width: 170 }} value={brand} onChange={(e) => setBrand(e.target.value)}>
            <option value="">All brands</option>{(stats?.brands || []).map((b) => <option key={b.brand} value={b.brand}>{b.brand} ({b.n})</option>)}
          </select>
          <select className="input" style={{ width: 160 }} value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">All categories</option>{(stats?.categories || []).map((c) => <option key={c.category} value={c.category}>{c.category}</option>)}
          </select>
          <select className="input" style={{ width: 170 }} value={stock} onChange={(e) => setStock(e.target.value)}>
            <option value="">Any stock</option><option value="sold">Sold out (demand signal)</option><option value="discount">Discounted</option>
          </select>
          <select className="input" style={{ width: 170 }} value={region} onChange={(e) => setRegion(e.target.value)}>
            <option value="">All regions</option>{['Bangladesh', 'India', 'Pakistan', 'South-East Asia', 'East Asia', 'Europe', 'USA/Americas', 'Oceania'].map((r) => <option key={r}>{r}</option>)}
          </select>
          <select className="input" style={{ width: 150 }} value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="">Any quality</option><option value="premium">Premium</option><option value="mid">Mid</option><option value="value">Value</option>
          </select>
          <select className="input" style={{ width: 150 }} value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Newest first</option><option value="price_low">Price low to high</option><option value="price_high">Price high to low</option>
          </select>
        </div>
        <div className="chips" style={{ marginTop: 12 }}>
          <button className={`chip ${!kind ? 'on' : ''}`} onClick={() => setKind('')}>All</button>
          {RESEARCH_KINDS.map((k) => (
            <button key={k.key} className={`chip ${kind === k.key ? 'on' : ''}`} onClick={() => setKind(k.key)}>{k.label} ({stats?.kinds?.[k.key] || 0})</button>
          ))}
        </div>
      </div>

      <div className="small muted" style={{ marginBottom: 10 }}>{count.toLocaleString()} results</div>
      {items.length === 0 && !loading ? (
        <div className="card empty"><span className="serif">Nothing matches</span>Change the filters, or run the market scanner.</div>
      ) : (
        <div className="grid g4">
          {items.map((i) => (
            <div key={i.id} className="manila" style={{ overflow: 'hidden', cursor: 'pointer' }} onClick={() => setEdit({ ...blank, ...i, price: i.price ?? '' })}>
              {i.image_url && <div style={{ height: 160, background: `#fff url(${i.image_url}) center/contain no-repeat`, borderBottom: '1px solid var(--manila-edge)' }} />}
              <div className="card-pad" style={{ padding: 14 }}>
                <div className="row between" style={{ paddingRight: 16 }}>
                  <span className="small" style={{ fontWeight: 650 }}>{i.brand}</span>
                  {i.price ? <span className="small"><b>{money(i.price, i.currency)}</b>{i.compare_price > i.price && <s className="muted" style={{ marginLeft: 4 }}>{money(i.compare_price, i.currency)}</s>}</span> : null}
                </div>
                <div style={{ fontWeight: 650, margin: '6px 0 4px', lineHeight: 1.3 }}>{i.title}</div>
                <div className="tags" style={{ marginTop: 6 }}>
                  <span className={`tag ${i.kind === 'foreign_product' ? 'blue' : ''}`}>{i.kind === 'foreign_product' ? i.region : kindLabel(i.kind)}</span>
                  {i.category && <span className="tag">{i.category}</span>}
                  {i.quality_tier && <span className={`tag ${i.quality_tier === 'premium' ? 'olive' : i.quality_tier === 'mid' ? 'amber' : ''}`}>{i.quality_tier}</span>}
                  {i.in_stock === false && <span className="tag red">Sold out</span>}
                </div>
                {i.materials && <div className="small muted" style={{ marginTop: 6 }}>{i.materials}</div>}
                {!i.ext_id && i.description && <p className="small muted" style={{ margin: '6px 0 0', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{i.description}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
      {items.length < count && (
        <div style={{ textAlign: 'center', marginTop: 18 }}>
          <button className="btn ghost" onClick={() => load(page + 1)} disabled={loading}>{loading ? <Spinner /> : `Show more (${(count - items.length).toLocaleString()} left)`}</button>
        </div>
      )}

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Research entry' : 'Add research'}
        footer={<>
          {edit?.id && profile?.role === 'admin' && <button className="btn danger" style={{ marginRight: 'auto' }} onClick={() => remove(edit.id)}><Trash2 size={15} /> Delete</button>}
          <button className="btn ghost" onClick={() => setEdit(null)}>Cancel</button>
          <button className="btn primary" onClick={save} disabled={busy}>{busy ? <Spinner /> : 'Save'}</button>
        </>}>
        {edit && <>
          {edit.image_url && <img src={edit.image_url} alt="" style={{ maxHeight: 220, display: 'block', margin: '0 auto 14px', border: '1px solid var(--rule)' }} />}
          {edit.spec && Object.keys(edit.spec).length > 0 && (
            <dl className="kv" style={{ marginBottom: 14 }}>
              {Object.entries(edit.spec).flatMap(([k, v]) => [<dt key={k + 't'} style={{ textTransform: 'capitalize' }}>{k}</dt>, <dd key={k + 'd'}>{v}</dd>])}
              {edit.quality_tier && <><dt>Quality tier</dt><dd style={{ textTransform: 'capitalize' }}>{edit.quality_tier}</dd></>}
            </dl>
          )}
          {edit.ext_id && <div className="notice" style={{ marginBottom: 14 }}>Pulled by the market scanner. {edit.sales_signal} {edit.last_seen && `Last seen ${timeAgo(edit.last_seen)}.`}</div>}
          <Field label="Type"><ChipSelect single options={RESEARCH_KINDS.map((k) => k.label)} value={kindLabel(edit.kind)} onChange={(v) => v && setEdit((x) => ({ ...x, kind: RESEARCH_KINDS.find((k) => k.label === v).key }))} /></Field>
          <Field label="Title"><input className="input" value={edit.title} onChange={set('title')} /></Field>
          <div className="grid g2">
            <Field label="Brand">
              <input className="input" list="brands" value={edit.brand || ''} onChange={set('brand')} />
              <datalist id="brands">{COMPETITORS.map((c) => <option key={c} value={c} />)}<option value="BlackBole" /></datalist>
            </Field>
            <Field label="Price (Tk)"><input className="input" type="number" value={edit.price} onChange={set('price')} /></Field>
            <Field label="Category"><select className="input" value={edit.category || ''} onChange={set('category')}><option value="">—</option>{[...new Set([...CATEGORIES, edit.category].filter(Boolean))].map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="For"><select className="input" value={edit.gender || ''} onChange={set('gender')}><option value="">—</option>{GENDERS.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Season"><select className="input" value={edit.season || ''} onChange={set('season')}><option value="">—</option>{SEASONS.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Materials"><input className="input" value={edit.materials || ''} onChange={set('materials')} /></Field>
          </div>
          <Field label="Sales signal" hint="Best-seller, sold out, slow, many reviews, long-running ad"><input className="input" value={edit.sales_signal || ''} onChange={set('sales_signal')} /></Field>
          <Field label="Notes or description"><textarea className="input" value={edit.description || ''} onChange={set('description')} /></Field>
          <div className="grid g2">
            <Field label="Source link"><div className="row"><input className="input" value={edit.source_url || ''} onChange={set('source_url')} />{edit.source_url && <a className="icon-btn" href={edit.source_url} target="_blank" rel="noreferrer"><ExternalLink size={16} /></a>}</div></Field>
            <Field label="Tags" hint="Comma separated"><input className="input" value={(edit.tags || []).join(', ')} onChange={(e) => setEdit((x) => ({ ...x, tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean) }))} /></Field>
          </div>
          <Field label="Photo">
            <label className="btn ghost sm" style={{ cursor: 'pointer', width: 'fit-content' }}><ImagePlus size={15} /> Upload photo<input type="file" accept="image/*" hidden onChange={onImage} /></label>
          </Field>
        </>}
      </Modal>
    </Page>
  )
}
