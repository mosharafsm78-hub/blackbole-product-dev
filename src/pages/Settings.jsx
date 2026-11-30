import { useEffect, useState } from 'react'
import { supabase, callAI } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Page, Field, useToast, Spinner } from '../components/ui'
import { STANDARD_LINES, withDefaults, productCostPct } from '../lib/pricing'

export default function Settings() {
  const { profile } = useAuth()
  const toast = useToast()
  const [pricing, setPricing] = useState(null)
  const [ai, setAi] = useState(null)

  useEffect(() => {
    supabase.from('settings').select('value').eq('key', 'pricing').maybeSingle().then(({ data }) => setPricing(withDefaults(data?.value)))
    callAI('status').then(setAi).catch((e) => setAi({ ai: false, err: e.message }))
  }, [])

  const save = async () => {
    const value = {}
    ;[...STANDARD_LINES.map(([k]) => k), 'quote_gap_pct'].forEach((k) => { value[k] = Number(pricing[k]) || 0 })
    const cost = productCostPct(value)
    if (cost <= 0) return toast('These shares add up to 100% or more. Lower one of them.', 'error')
    // gross margin target (price minus factory price) used to flag supplier quotes
    value.target_margin_pct = 100 - cost
    value.overhead_per_pair = 0
    const { error } = await supabase.from('settings').upsert({ key: 'pricing', value })
    if (error) return toast(error.message, 'error')
    toast('Settings saved')
  }

  const isAdmin = profile?.role === 'admin'

  return (
    <Page title="Settings" sub="Pricing standard and AI connection.">
      <div className="grid g2">
        <div className="card card-pad">
          <h3>Pricing standard</h3>
          <p className="small muted" style={{ marginTop: 0 }}>Every cost as a share of the selling price. What is left is the most we can pay the factory.</p>
          {!pricing ? <Spinner /> : <>
            <div className="grid g2">
              {STANDARD_LINES.map(([k, l]) => (
                <Field key={k} label={`${l} %`}><input className="input" type="number" disabled={!isAdmin} value={pricing[k]} onChange={(e) => setPricing({ ...pricing, [k]: e.target.value })} /></Field>
              ))}
            </div>
            <div className={`notice ${productCostPct(pricing) > 0 ? 'ok' : ''}`} style={{ marginBottom: 12 }}>
              Factory price can be at most <b>{productCostPct(pricing)}%</b> of the selling price. Selling price should be at least <b>{productCostPct(pricing) > 0 ? (100 / productCostPct(pricing)).toFixed(2) : '—'}×</b> the factory price.
            </div>
            <Field label="Ask suppliers for this many % below the limit" hint="Room to negotiate. The target quote = limit minus this."><input className="input" type="number" disabled={!isAdmin} value={pricing.quote_gap_pct} onChange={(e) => setPricing({ ...pricing, quote_gap_pct: e.target.value })} /></Field>
            {isAdmin ? <button className="btn leather" onClick={save}>Save</button> : <p className="small muted">Only the admin can change these.</p>}
          </>}
        </div>
        <div className="card card-pad">
          <h3>AI (Claude)</h3>
          {!ai ? <Spinner /> : ai.ai ? (
            <div className="notice ok">Connected. Using <b>{ai.model}</b> for concepts, tech packs, sketches and supplier matching.</div>
          ) : (
            <div className="notice">
              Not connected yet. The Claude API key needs to be added as a Supabase secret named <b>ANTHROPIC_API_KEY</b>. Until then, research, suppliers, pipeline, quotes and rule-based matching all work — only AI generation is off.
            </div>
          )}
        </div>
      </div>
    </Page>
  )
}
