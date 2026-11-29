import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

// The development workflow is a real sequence, so these steps are numbered.
const FLOW = [
  { to: '/research', label: 'Research library', step: 1 },
  { to: '/studio', label: 'Design studio', step: 2 },
  { to: '/models', label: 'Model pipeline', step: 3 },
  { to: '/suppliers', label: 'Suppliers', step: 4 },
  { to: '/quotes', label: 'Quotes and margins', step: 5 },
]

export default function Layout() {
  const { profile } = useAuth()
  const loc = useLocation()
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          <div className="brand-name">BlackBole</div>
          <div className="brand-sub">Product development room</div>
        </div>
        <nav className="nav">
          <NavLink to="/" end><span className="step" /><span>Overview</span></NavLink>
          <div className="nav-label">Development flow</div>
          {FLOW.map(({ to, label, step }) => (
            <NavLink key={to} to={to}><span className="step">{step}</span><span>{label}</span></NavLink>
          ))}
          <div className="nav-label">Admin</div>
          {profile?.role === 'admin' && <NavLink to="/team"><span className="step" /><span>Team</span></NavLink>}
          <NavLink to="/settings"><span className="step" /><span>Settings</span></NavLink>
        </nav>
        <div className="side-foot">
          <b>{profile?.full_name}</b>
          {profile?.role === 'admin' ? 'Admin' : 'R&D team'}
          <br />
          <button onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </aside>
      <main className="main">
        <AnimatePresence mode="wait">
          <div key={loc.pathname.split('/').slice(0, 3).join('/')}>
            <Outlet />
          </div>
        </AnimatePresence>
      </main>
    </div>
  )
}
