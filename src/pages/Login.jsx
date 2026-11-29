import { useState } from 'react'
import { motion } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { Field, Spinner } from '../components/ui'

export default function Login() {
  const [mode, setMode] = useState('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setMsg(null)
    const res = mode === 'in'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: window.location.origin } })
    setBusy(false)
    if (res.error) return setMsg({ t: 'err', m: res.error.message })
    if (mode === 'up' && !res.data.session) setMsg({ t: 'ok', m: 'Account created. Open the confirmation email and click the link, then come back here and sign in. (If the link opens a blank page, that is fine — your email is still confirmed.)' })
  }

  return (
    <motion.div className="login" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="login-art">
        <div className="brand-sub" style={{ color: 'rgba(243,239,232,.5)' }}>BlackBole · R&D</div>
        <div>
          <motion.h1 initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: .15, duration: .6 }}>
            New styles,<br /><em>every week.</em>
          </motion.h1>
          <motion.p initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: .3, duration: .6 }}>
            Market research, unique concepts, factory-ready tech packs and the right supplier for every model — in one place for the product development team.
          </motion.p>
        </div>
        <div className="small" style={{ color: 'rgba(243,239,232,.4)' }}>Sandals · Loafers · Shoes</div>
      </div>
      <div className="login-form">
        <motion.form className="box" onSubmit={submit} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: .2 }}>
          <h2 className="page-title" style={{ fontSize: 36 }}>{mode === 'in' ? 'Sign in' : 'Create account'}</h2>
          <p className="page-sub" style={{ marginBottom: 22 }}>{mode === 'in' ? 'Welcome back to the Design Lab.' : 'New team accounts need admin approval.'}</p>
          {mode === 'up' && <Field label="Full name"><input className="input" required value={name} onChange={(e) => setName(e.target.value)} /></Field>}
          <Field label="Email"><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="Password"><input className="input" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          {msg && <div className={`notice ${msg.t === 'ok' ? 'ok' : ''}`} style={{ marginBottom: 14 }}>{msg.m}</div>}
          <button className="btn leather" style={{ width: '100%', justifyContent: 'center' }} disabled={busy}>
            {busy ? <Spinner /> : mode === 'in' ? 'Sign in' : 'Create account'}
          </button>
          <p className="small muted" style={{ textAlign: 'center', marginTop: 16 }}>
            {mode === 'in' ? 'New to the team? ' : 'Already have an account? '}
            <a href="#" style={{ color: 'var(--leather)', fontWeight: 700 }} onClick={(e) => { e.preventDefault(); setMode(mode === 'in' ? 'up' : 'in'); setMsg(null) }}>
              {mode === 'in' ? 'Create account' : 'Sign in'}
            </a>
          </p>
        </motion.form>
      </div>
    </motion.div>
  )
}
