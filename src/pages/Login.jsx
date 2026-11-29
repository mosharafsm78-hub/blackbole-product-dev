import { useState } from 'react'
import { motion } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { Field, Spinner, SHOE_PATHS } from '../components/ui'

function Drawing() {
  // Lateral view of a loafer with pattern-maker style dimension lines
  return (
    <svg viewBox="0 0 300 150" aria-hidden="true">
      <g transform="translate(18 10)">
        <path d={SHOE_PATHS.sole} /><path d={SHOE_PATHS.heel} /><path d={SHOE_PATHS.upper} /><path d={SHOE_PATHS.collar} />
        <path className="stitch" d={SHOE_PATHS.stitch} /><path className="stitch" d={SHOE_PATHS.apron} />
        <path className="dim" d="M18 112 L246 112 M18 108 L18 116 M246 108 L246 116" />
        <text x="118" y="126">sole length</text>
        <path className="dim" d="M256 39 L256 101 M252 39 L260 39 M252 101 L260 101" />
        <text x="196" y="30">apron stitch</text>
      </g>
    </svg>
  )
}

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
    if (mode === 'up' && !res.data.session) setMsg({ t: 'ok', m: 'Account created. Open the confirmation email and click the link, then sign in here.' })
  }

  return (
    <motion.div className="login" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="login-art">
        <div>
          <div className="brand-name">BlackBole</div>
          <div className="brand-sub">Product development room</div>
        </div>
        <Drawing />
        <div>
          <h1>From market research to factory sample.</h1>
          <p>Research what already sells, design what doesn't exist yet, and send every model to the supplier who can make it best.</p>
        </div>
      </div>
      <div className="login-form">
        <form className="box" onSubmit={submit}>
          <h2 className="page-title" style={{ fontSize: 26 }}>{mode === 'in' ? 'Sign in' : 'Create an account'}</h2>
          <p className="page-sub" style={{ marginBottom: 22 }}>{mode === 'in' ? 'For the BlackBole product development team.' : 'The admin approves new accounts before they can open the room.'}</p>
          {mode === 'up' && <Field label="Full name"><input className="input" required value={name} onChange={(e) => setName(e.target.value)} /></Field>}
          <Field label="Email"><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="Password"><input className="input" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          {msg && <div className={`notice ${msg.t === 'ok' ? 'ok' : ''}`} style={{ marginBottom: 14 }}>{msg.m}</div>}
          <button className="btn primary" style={{ width: '100%', justifyContent: 'center', padding: '10px 14px' }} disabled={busy}>
            {busy ? <Spinner /> : mode === 'in' ? 'Sign in' : 'Create account'}
          </button>
          <p className="small muted" style={{ marginTop: 16 }}>
            {mode === 'in' ? 'New to the team? ' : 'Already have an account? '}
            <a href="#" style={{ color: 'var(--pencil)', fontWeight: 600 }} onClick={(e) => { e.preventDefault(); setMode(mode === 'in' ? 'up' : 'in'); setMsg(null) }}>
              {mode === 'in' ? 'Create an account' : 'Sign in'}
            </a>
          </p>
        </form>
      </div>
    </motion.div>
  )
}
