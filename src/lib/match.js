// Rule-based supplier matching. Works without AI; AI matching can add reasoning on top.

const norm = (s) => (s || '').toString().toLowerCase()

const SYNONYMS = {
  'cow leather': ['genuine cow leather', 'cow leather', 'leather'],
  'goat leather': ['genuine goat leather', 'goat leather', 'leather'],
  leather: ['leather'],
  suede: ['suede'],
  nubuck: ['nubuck'],
  pu: ['pu', 'synthetic', 'faux leather'],
  microfiber: ['microfiber', 'microfibre'],
  canvas: ['canvas'],
  knit: ['knit', 'mesh'],
  mesh: ['mesh', 'knit'],
  patent: ['patent'],
  'memory foam': ['memory foam'],
  eva: ['eva', 'phylon'],
  latex: ['latex'],
  cork: ['cork'],
  rubber: ['rubber'],
  tpr: ['tpr'],
  crepe: ['crepe'],
  textile: ['textile', 'fabric'],
}

function mentions(text, item) {
  const t = norm(text)
  const i = norm(item)
  if (!t || !i) return false
  if (t.includes(i)) return true
  const key = Object.keys(SYNONYMS).find((k) => i.includes(k))
  return key ? SYNONYMS[key].some((w) => t.includes(w)) : false
}

function materialScore(required, offered) {
  if (!required) return null
  const req = norm(required)
  const keys = Object.keys(SYNONYMS).filter((k) => req.includes(k))
  if (!keys.length) return null
  const hits = keys.filter((k) => offered.some((o) => SYNONYMS[k].some((w) => norm(o).includes(w)) || norm(o).includes(k)))
  return hits.length / keys.length
}

export function matchSupplier(model, s) {
  const reasons = []
  const gaps = []
  let score = 0
  let max = 0

  // Category (30)
  max += 30
  const cat = norm(model.category)
  const cats = (s.categories || []).map(norm)
  if (cats.some((c) => c.includes(cat) || cat.includes(c))) {
    score += 30
    reasons.push(`Makes ${model.category}`)
    if (mentions(s.strongest_in, model.category)) { score += 5; reasons.push(`Strongest in ${model.category}`) }
  } else gaps.push(`Not listed for ${model.category}`)

  // Construction (15)
  if (model.construction_method) {
    max += 15
    const ok = (s.construction_methods || []).some((m) => mentions(model.construction_method, m.split(' ')[0]))
    if (ok) { score += 15; reasons.push(`Does ${model.construction_method}`) } else gaps.push(`Construction: ${model.construction_method}`)
  }

  // Materials (35)
  const m = model.materials || {}
  const parts = [
    ['upper', m.upper, s.upper_materials || [], 15],
    ['lining', m.lining, s.linings || [], 5],
    ['insole', m.insole, s.insoles || [], 5],
    ['outsole', m.outsole, s.outsoles || [], 10],
  ]
  for (const [label, req, offered, weight] of parts) {
    const r = materialScore(req, offered)
    if (r === null) continue
    max += weight
    score += weight * r
    if (r >= 0.99) reasons.push(`${label[0].toUpperCase() + label.slice(1)}: ${req}`)
    else gaps.push(`${label[0].toUpperCase() + label.slice(1)} material: ${req}`)
  }

  // Detailing + hardware (10)
  const wanted = [...(model.details || []), ...(model.hardware || [])]
  if (wanted.length) {
    max += 10
    const offered = [...(s.detailing || []), ...(s.hardware || [])]
    const found = wanted.filter((w) => offered.some((o) => mentions(w, o.split(' ')[0]) || mentions(o, w.split(' ')[0])))
    score += 10 * (found.length / wanted.length)
    if (found.length < wanted.length) gaps.push(`Some detailing/hardware may not be covered`)
  }

  // Custom sole mold
  const needsMold = /custom (sole|mold|mould)|logo sole|new mold|new mould/i.test(`${m.outsole} ${model.factory_notes} ${(model.details || []).join(' ')}`)
  if (needsMold) {
    max += 5
    if (s.custom_sole_mold) { score += 5; reasons.push('Can make a custom sole mold') } else gaps.push('Needs custom sole mold')
  }

  // Classification fit
  const cls = model.classifications || []
  if (cls.includes('Bulk Production') && s.monthly_capacity) reasons.push(`Capacity: ${s.monthly_capacity}`)
  if (cls.includes('Limited Model') && s.quality_rating >= 4) { score += 3; reasons.push('High craftsmanship rating for a limited model') }

  const pct = max ? Math.min(100, Math.round((score / max) * 100)) : 0
  return { supplier_id: s.id, score: pct, reasons, gaps }
}

export function rankSuppliers(model, suppliers) {
  return suppliers.filter((s) => s.active).map((s) => matchSupplier(model, s)).sort((a, b) => b.score - a.score)
}

export function marginFor(sellPrice, costPerPair, overhead = 0) {
  if (!sellPrice || !costPerPair) return null
  const total = Number(costPerPair) + Number(overhead || 0)
  return Math.round(((sellPrice - total) / sellPrice) * 100)
}
