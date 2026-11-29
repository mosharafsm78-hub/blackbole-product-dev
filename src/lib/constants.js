export const CATEGORIES = ['Sandal', 'Slide', 'Loafer', 'Mule', 'Formal Shoe', 'Casual Shoe', 'Sneaker', 'Boot', 'Kolhapuri', 'Clog']
export const GENDERS = ['Men', 'Women', 'Kids', 'Unisex']
export const SEASONS = ['Summer', 'Monsoon', 'Winter', 'Eid', 'Puja', 'Pohela Boishakh', 'Wedding Season', 'All Season']

export const CLASSIFICATIONS = [
  'Potential Hero', 'Limited Model', 'Bulk Production', 'Test First',
  'Winter Collection', 'Summer Collection', 'Monsoon Collection', 'Eid Collection',
  'Wedding Collection', 'Puja Collection', 'Core Line', 'Premium Line',
]

export const STATUSES = [
  { key: 'idea', label: 'Idea' },
  { key: 'approved', label: 'Approved' },
  { key: 'sent_to_supplier', label: 'Sent to Supplier' },
  { key: 'sampling', label: 'Sampling' },
  { key: 'revision', label: 'Revision' },
  { key: 'sample_approved', label: 'Sample Approved' },
  { key: 'production', label: 'Production' },
  { key: 'launched', label: 'Launched' },
  { key: 'dropped', label: 'Dropped' },
]
export const statusLabel = (k) => STATUSES.find((s) => s.key === k)?.label ?? k

export const RESEARCH_KINDS = [
  { key: 'competitor_product', label: 'Competitor Product' },
  { key: 'season_insight', label: 'Season Insight' },
  { key: 'global_trend', label: 'Global Trend' },
  { key: 'own_model', label: 'BlackBole Past Model' },
  { key: 'market_note', label: 'Market Note' },
  { key: 'foreign_product', label: 'Foreign Brand' },
]
export const kindLabel = (k) => RESEARCH_KINDS.find((s) => s.key === k)?.label ?? k

export const COMPETITORS = ['Zuqo', 'Zapato', 'Richkid', 'Easy Fashion', 'Top Ten', 'Apex', 'Bata', 'Lotto']

export const CONSTRUCTION_METHODS = ['Cemented', 'Stitched', 'Blake Stitch', 'Goodyear Welt', 'Injection Molded', 'Vulcanized', 'Hand Stitched (Moccasin)']
export const UPPER_MATERIALS = ['Genuine Cow Leather', 'Genuine Goat Leather', 'Suede', 'Nubuck', 'PU', 'Microfiber', 'Canvas', 'Knit / Mesh', 'Patent Leather', 'Crushed Leather']
export const LININGS = ['Leather', 'PU', 'Textile', 'Microfiber', 'Pig Skin']
export const INSOLES = ['Memory Foam', 'EVA', 'Latex', 'Leather-Covered', 'Cushioned Footbed', 'Cork']
export const OUTSOLES = ['Rubber', 'TPR', 'EVA', 'PU', 'Leather', 'Crepe', 'Phylon']
export const DETAILING = ['Hand Stitching', 'Decorative Stitching', 'Embossing', 'Perforation', 'Laser Cutting', 'Padding', 'Printing', 'Weaving / Braiding']
export const HARDWARE = ['Buckles', 'Metal Logos', 'Chains', 'Tassels', 'Horsebits', 'Eyelets', 'Rivets', 'Zips']

export const money = (n, cur = 'BDT') => (n === null || n === undefined || n === '' || isNaN(n)) ? '—' : cur === 'BDT' ? `Tk ${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : `${cur} ${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
export const taka = (n) => (n === null || n === undefined || n === '' || isNaN(n)) ? '—' : `Tk ${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
export const timeAgo = (d) => {
  const s = (Date.now() - new Date(d).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}
