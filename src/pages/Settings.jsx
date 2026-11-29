import { useEffect, useState } from 'react'
import { supabase, callAI } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Page, Field, useToast, Spinner } from '../components/ui'

export default function Settings() {
  const { profile } = useAuth()
  const toast = useToast()
  const [pricing, setPricing] = useState(null)
  const [ai, setAi] = useState(null)

  useEffect(() => {
    supabase.from('settings').select('value').eq('key', 'pricing').maybeSingle().then(({ data }) => setPricing(data?.value || { target_margin_pct: 45, overhead_per_pair: 150 }))
    callAI('status').then(setAi).catch((e) => setAi({ ai: false, err: e.message }))
  }, [])

  const save = async () => {
    const value = { target_margin_pct: Number(pricing.target_margin_pct), overhead_per_pair: Number(pricing.overhead_per_pair) }
    const { error } = await supabase.from('settings').upsert({ key: 'pricing', value })
    if (error) return toast(error.message, 'error')
    toast('Settings saved')
  }

  const isAdmin = profile?.role === 'admin'

  return (
    <Page title="Settings" sub="Margin rules and AI connection.">
      <div className="grid g2">
        <div className="card card-pad">
          <h3>Margin rules</h3>
          {!pricing ? <Spinner /> : <>
            <Field label="Target margin %" hint="Quotes below this are flagged red."><input className="input" type="number" disabled={!isAdmin} value={pricing.target_margin_pct} onChange={(e) => setPricing({ ...pricing, target_margin_pct: e.target.value })} /></Field>
            <Field label="Overhead per pair (Tk)" hint="Packaging, box, transport to warehouse, etc. Added on top of the factory price."><input className="input" type="number" disabled={!isAdmin} value={pricing.overhead_per_pair} onChange={(e) => setPricing({ ...pricing, overhead_per_pair: e.target.value })} /></Field>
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
