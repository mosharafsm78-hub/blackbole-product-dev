// Browser-side market scanner. Reads public store catalogues (Shopify /products.json,
// WooCommerce Store API) from the team member's own browser, extracts specs and a
// quality tier, and saves them to the research library. Falls back to the server
// scanner when a store blocks browser requests.
import { supabase } from './supabase'

// Footwear filter: trust the store's own product type first, then the title, then tags.
const FOOT = /\b(shoes?|sandals?|loafers?|slides?|slippers?|boots?|booties|sneakers?|mules?|clogs?|moccasins?|oxfords?|derby|derbies|chappals?|kolhapuris?|flip ?flops?|espadrilles?|brogues?|monk ?straps?|heels?|wedges?|pumps?|ballerinas?|ballet flats?|flats|juta|juttis?|khussas?|mojaris?|peshawaris?|kito|footwear|keds|chelsea|sabots?|trainers?|stilettos?|slingbacks?|mary ?janes?|slip-?ons?|lace-?ups?|derbys|flat|ballets?|dress shoes?|formals?|sports? shoes?|running|walking)\b/i
const STRONG = /\b(shoes?|sandals?|sneakers?|slippers?|loafers?|boots?|heels?|mules?|clogs?|flats|chappals?|footwear|wedges?|pumps?|slides?|moccasins?|oxfords?|stilettos?|espadrilles?|lace-?ups?|derbys?|brogues?|trainers?|sneaker)\b/i
const NONFOOT = /\b(toys?|dolls?|puzzles?|lego|building blocks?|jackets?|coats?|totes?|backpacks?|bags?|handbags?|clutch(es)?|wallets?|belts?|cuffs?|hoodies?|sweaters?|sweatshirts?|shirts?|t-?shirts?|tees?|tops?|kurtas?|kurtis?|dress|dresses|skirts?|trousers?|pants|jeans|bootcut|shorts|leggings?|socks?|caps?|hats?|beanies?|scarf|scarves|gloves?|perfumes?|fragrances?|candles?|mugs?|cups?|bottles?|keychains?|key ?rings?|gift ?cards?|vouchers?|watch|watches|sunglasses|jewell?ery|necklaces?|bracelets?|earrings?|polish|cleaner|brush|brushes|laces?|insoles?|shoe ?(trees?|horns?|care|cream)|dupattas?|stoles?|shawls?|blazers?|vests?|suits?|pyjamas?|pajamas?|underwear|boxers?|swimwear|shipping|protection|warranty|insurance|donation|deposit|gift ?box|cushions?|chairs?|scooters?|bikes?|cars?|accessor(y|ies)|apparel|clothing|unstitched|lawn|fabric)\b/i
const HARD = /\b(toys?|dolls?|puzzles?|building blocks?|jackets?|coats?|totes?|backpacks?|bags?|handbags?|clutch(es)?|wallets?|belts?|socks?|polish|cleaner|brush|brushes|laces?|insoles?|shoe ?(trees?|horns?|care|cream)|gift ?cards?|shipping|protection|warranty|dupattas?|jeans|shirts?|t-?shirts?|hoodies?|sweaters?|perfumes?|scooters?|cars?)\b/i
const isFootwear = (p) => {
  const type = (p.product_type || '').trim(), title = p.title || ''
  if (type && FOOT.test(type) && (STRONG.test(type) || !NONFOOT.test(type))) return !(HARD.test(title) && !STRONG.test(title))
  if (type && NONFOOT.test(type)) return false
  if (NONFOOT.test(title) && !STRONG.test(title)) return false
  if (FOOT.test(title)) return true
  const tags = (p.tags || []).join(' ')
  return FOOT.test(tags) && !NONFOOT.test(tags.replace(/accessor(y|ies)/gi, ''))
}

const CATS = [
  [/kolhapuri/i, 'Kolhapuri'], [/clog|sabot/i, 'Clog'], [/mule|backless/i, 'Mule'],
  [/slide|slipper|flip ?flop|chappal/i, 'Slide'], [/sandal|toe ?post|thong/i, 'Sandal'],
  [/loafer|moccasin|penny|tassel|horsebit|slip-?on/i, 'Loafer'], [/boot|chelsea/i, 'Boot'],
  [/sneaker|keds|trainer|running|sports? shoe|canvas/i, 'Sneaker'],
  [/oxford|derby|brogue|monk|formal|dress shoe|official/i, 'Formal Shoe'],
  [/heel|wedge|pump|stiletto/i, 'Heels'], [/ballerina|flat/i, 'Flat'], [/shoe|casual/i, 'Casual Shoe'],
]
const MATS = ['genuine leather', 'cow leather', 'goat leather', 'leather', 'suede', 'nubuck', 'patent', 'pu', 'synthetic', 'microfiber', 'canvas', 'mesh', 'knit', 'rubber', 'tpr', 'eva', 'phylon', 'crepe', 'cork', 'pvc', 'memory foam', 'latex']
const SPEC_KEYS = [
  ['upper', /\b(upper(?: material)?|outer material|upper leather)\s*[:\-–]\s*([^\n|;•]{2,60})/i],
  ['lining', /\b(lining(?: material)?|inner lining)\s*[:\-–]\s*([^\n|;•]{2,60})/i],
  ['insole', /\b(insole|footbed|sock ?liner|inner ?sole)\s*[:\-–]\s*([^\n|;•]{2,60})/i],
  ['midsole', /\b(midsole)\s*[:\-–]\s*([^\n|;•]{2,60})/i],
  ['outsole', /\b(outsole|sole(?: material)?|bottom)\s*[:\-–]\s*([^\n|;•]{2,60})/i],
  ['closure', /\b(closure(?: type)?|fastening)\s*[:\-–]\s*([^\n|;•]{2,40})/i],
  ['construction', /\b(construction|technology|process)\s*[:\-–]\s*([^\n|;•]{2,50})/i],
  ['heel', /\b(heel height|heel)\s*[:\-–]\s*([^\n|;•]{1,30})/i],
  ['colour', /\b(colou?r)\s*[:\-–]\s*([^\n|;•]{2,30})/i],
]

const strip = (h) => (h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&amp;/g, ' ').replace(/\s+/g, ' ').trim()
const category = (t) => (CATS.find(([re]) => re.test(t)) || [null, 'Other'])[1]
function gender(t) {
  if (/\b(women|woman|ladies|lady|girl|female)/i.test(t)) return 'Women'
  if (/\b(kid|child|boy|baby|junior)/i.test(t)) return 'Kids'
  if (/\b(men|man|gents|male)\b/i.test(t)) return 'Men'
  if (/unisex/i.test(t)) return 'Unisex'
  return null
}
function materials(t) {
  const low = ` ${t.toLowerCase()} `
  return [...new Set(MATS.filter((m) => low.includes(m.length <= 3 ? ` ${m} ` : m)))].slice(0, 6).join(', ') || null
}
function extractSpec(html = '', tags = []) {
  const text = (html || '').replace(/<\s*(br|\/p|\/li|\/div|\/tr|\/h\d)[^>]*>/gi, '\n').replace(/<\/t[dh]>\s*<t[dh][^>]*>/gi, ': ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&amp;/g, ' ').replace(/[ \t]+/g, ' ') + '\n' + tags.join('\n')
  const spec = {}
  for (const [k, re] of SPEC_KEYS) { const m = text.match(re); if (m) spec[k] = m[2].trim().replace(/\s+/g, ' ').replace(/[.,]$/, '') }
  return spec
}
function tierOf(spec, mats, price) {
  const up = `${spec.upper || ''} ${mats || ''}`.toLowerCase()
  const lin = `${spec.lining || ''} ${spec.insole || ''}`.toLowerCase()
  const leatherUpper = /(genuine|cow|goat|full ?grain|nubuck|suede|leather)/.test(up) && !/(pu|faux|synthetic|artificial|vegan) ?leather/.test(up)
  const leatherInside = /leather/.test(lin) && !/(pu|synthetic)/.test(lin)
  if ((leatherUpper && leatherInside) || (price ?? 0) >= 5000) return 'premium'
  if (leatherUpper || (price ?? 0) >= 2500) return 'mid'
  return 'value'
}

async function getJson(url) {
  const r = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

async function shopify(domain, maxPages = 10) {
  const items = []
  for (let page = 1; page <= maxPages; page++) {
    const d = await getJson(`https://${domain}/products.json?limit=250&page=${page}`)
    const p = d.products || []
    if (!p.length) break
    items.push(...p)
    if (p.length < 250) break
  }
  return items
}

async function woo(domain) {
  const out = []
  for (let page = 1; page <= 10; page++) {
    const d = await getJson(`https://${domain}/wp-json/wc/store/v1/products?per_page=100&page=${page}`)
    if (!Array.isArray(d) || !d.length) break
    for (const w of d) {
      const unit = Math.pow(10, w.prices?.currency_minor_unit ?? 0)
      const price = Number(w.prices?.price ?? 0) / unit
      const regular = Number(w.prices?.regular_price ?? 0) / unit
      out.push({
        id: w.id, title: w.name, permalink: w.permalink,
        product_type: (w.categories || []).map((c) => c.name).join(' '),
        tags: [...(w.tags || []).map((t) => t.name), ...(w.categories || []).map((c) => c.name)],
        body_html: `${w.short_description || ''}\n${w.description || ''}\n${(w.attributes || []).map((a) => `${a.name}: ${(a.terms || []).map((t) => t.name).join(', ')}`).join('\n')}`,
        variants: [{ price, compare_at_price: regular > price ? regular : null, available: w.is_in_stock !== false }],
        images: (w.images || []).map((i) => ({ src: i.src })),
      })
    }
    if (d.length < 100) break
  }
  return out
}

function toRows(items, src) {
  const now = new Date().toISOString()
  return items.filter(isFootwear).map((p) => {
    const variants = p.variants || []
    const prices = variants.map((v) => Number(v.price)).filter((n) => n > 0)
    const compares = variants.map((v) => Number(v.compare_at_price)).filter((n) => n > 0)
    const price = prices.length ? Math.min(...prices) : null
    const compare = compares.length ? Math.max(...compares) : null
    const anyAvail = variants.some((v) => v.available !== false)
    const sizes = [...new Set(variants.map((v) => v.option1).filter(Boolean))].slice(0, 12).join(' ')
    const desc = strip(p.body_html).slice(0, 600)
    const hay = `${p.title} ${p.product_type} ${(p.tags || []).join(' ')} ${desc}`
    const spec = extractSpec(p.body_html || '', p.tags || [])
    const mats = materials(hay)
    const signals = []
    if (!anyAvail) signals.push('Sold out on all sizes')
    if (compare && price && compare > price) signals.push(`Discounted ${Math.round((1 - price / compare) * 100)}% from ${src.currency && src.currency !== 'BDT' ? src.currency + ' ' : 'Tk '}${compare}`)
    if (p.published_at) signals.push(`Listed ${p.published_at.slice(0, 10)}`)
    return {
      ext_id: `${src.domain}:${p.id}`,
      kind: src.is_own ? 'own_model' : (src.region && src.region !== 'Bangladesh') ? 'foreign_product' : 'competitor_product',
      region: src.region || 'Bangladesh', currency: src.currency || 'BDT',
      title: p.title?.slice(0, 200), brand: src.brand,
      category: category(`${p.product_type} ${p.title} ${(p.tags || []).join(' ')}`),
      gender: gender(hay), price, compare_price: compare, in_stock: anyAvail,
      materials: [spec.upper && `Upper ${spec.upper}`, spec.outsole && `Sole ${spec.outsole}`].filter(Boolean).join('; ') || mats,
      spec, quality_tier: tierOf(spec, mats, (src.currency || 'BDT') === 'BDT' ? price : null),
      description: [desc, sizes ? `Sizes/options: ${sizes}` : ''].filter(Boolean).join(' ').slice(0, 900),
      sales_signal: signals.join('. ') || null,
      image_url: p.images?.[0]?.src ?? null,
      source_url: p.permalink || `https://${src.domain}/products/${p.handle}`,
      tags: (p.tags || []).slice(0, 12),
      launched_at: p.published_at ?? p.created_at ?? null,
      last_seen: now,
    }
  })
}

export async function scanSource(src) {
  let items = null, platform = null
  try { items = await shopify(src.domain, (src.region && src.region !== 'Bangladesh') ? 4 : 10); platform = 'shopify' } catch { /* try woo */ }
  if (!items) { try { items = await woo(src.domain); platform = 'woocommerce' } catch { /* fall back */ } }

  if (!items) {
    // Browser blocked: let the server try
    const { data, error } = await supabase.functions.invoke('scan', { body: { source_id: src.id } })
    const r = data?.results?.[0]
    if (error || !r || r.error) throw new Error(r?.error || error?.message || 'Store blocked')
    return { footwear: r.footwear, total: r.total, platform: `${r.platform} (server)` }
  }

  const rows = toRows(items, src)
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase.from('research_items').upsert(rows.slice(i, i + 200), { onConflict: 'ext_id' })
    if (error) throw new Error(error.message)
  }
  await supabase.from('scan_sources').update({ last_scan: new Date().toISOString(), last_count: rows.length, last_error: null }).eq('id', src.id)
  return { footwear: rows.length, total: items.length, platform }
}
