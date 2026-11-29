import { motion } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'

export default function Pending() {
  const { refresh } = useAuth()
  return (
    <motion.div className="login-form" style={{ minHeight: '100vh' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="box" style={{ textAlign: 'center' }}>
        <h2 className="page-title" style={{ fontSize: 38 }}>Waiting for approval</h2>
        <p className="page-sub" style={{ margin: '10px 0 24px' }}>Your account is created. Ask the admin to approve you from the Team page, then refresh.</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn" onClick={refresh}>Check again</button>
          <button className="btn ghost" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </div>
    </motion.div>
  )
}
