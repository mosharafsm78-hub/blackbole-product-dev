// BlackBole pricing standard: every cost is a share of the selling price.
// What is left after all of them is the most we can pay the factory.
export const DEFAULT_STANDARD = {
  marketing_pct: 32, // Meta ads, average 30-33% of selling price
  operations_pct: 13, // team, outlets, packing, software
  returns_pct: 4, // returned COD orders and delivery losses
  fees_pct: 1, // COD and payment fees
  offers_pct: 5, // launch offers and bundle discounts, averaged
  profit_pct: 15, // net profit target
  quote_gap_pct: 3, // ask suppliers for this much below the ceiling
}

export const STANDARD_LINES = [
  ['marketing_pct', 'Marketing (ads)'],
  ['operations_pct', 'Operations (team, outlets, packing, software)'],
  ['returns_pct', 'Returns and delivery loss'],
  ['fees_pct', 'COD and payment fees'],
  ['offers_pct', 'Offers and bundle discounts'],
  ['profit_pct', 'Net profit'],
]

export const withDefaults = (s) => ({ ...DEFAULT_STANDARD, ...(s || {}) })

// share of the selling price left for the factory price
export function productCostPct(s) {
  const st = withDefaults(s)
  return 100 - STANDARD_LINES.reduce((a, [k]) => a + Number(st[k] || 0), 0)
}

// everything except product and profit, as a share of the price
export const runningCostPct = (s) => productCostPct(s) === null ? 0 : 100 - productCostPct(s) - Number(withDefaults(s).profit_pct)

export function priceCheck(price, cost, s) {
  const st = withDefaults(s)
  const p = Number(price) || 0
  const c = Number(cost) || 0
  const costPct = productCostPct(st)
  const maxFactory = Math.round((p * costPct) / 100)
  const targetQuote = Math.round((p * (costPct - st.quote_gap_pct)) / 100)
  const running = Math.round((p * runningCostPct(st)) / 100)
  const net = c ? p - c - running : null
  return {
    costPct, maxFactory, targetQuote, running,
    net, netPct: net !== null && p ? Math.round((net / p) * 100) : null,
    actualCostPct: c && p ? Math.round((c / p) * 100) : null,
    minPrice: c ? Math.ceil(c / (costPct / 100) / 10) * 10 : null,
    lines: STANDARD_LINES.map(([k, l]) => [l, st[k], Math.round((p * st[k]) / 100)]),
  }
}
