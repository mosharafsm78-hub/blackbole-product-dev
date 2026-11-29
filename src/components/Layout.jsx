import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { LayoutDashboard, Library, Sparkles, Columns3, Factory, Receipt, Users, Settings } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

const NAV = [
  { group: 'Overview', items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true }] },
  { group: 'Develop', items: [
    { to: '/research', label: 'Research Library', icon: Library },
    { to: '/studio', label: 'Design Studio', icon: Sparkles },
    { to: '/models', label: 'Model Pipeline', icon: Columns3 },
  ] },
  { group: 'Sourcing', items: [
    { to: '/suppliers', label: 'Suppliers', icon: Factory },
    { to: '/quotes', label: 'Quotes & Margins', icon: Receipt },
  ] },
  { group: 'Admin', items: [
    { to: '/team', label: 'Team', icon: Users, admin: true },
    { to: '/settings', label: 'Settings', icon: Settings },
  ] },
]

export default function Layout() {
  const { profile } = useAuth()
  const loc = useLocation()
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          <div className="brand-name">Black<em>Bole</em></div>
          <div className="brand-sub">Product Development</div>
        </div>
        <nav className="nav">
          {NAV.map((g) => (
            <div key={g.group}>
              <div className="nav-label">{g.group}</div>
              {g.items.filter((i) => !i.admin || profile?.role === 'admin').map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end}>
                  {({ isActive }) => (
                    <>
                      {isActive && <motion.span layoutId="navpill" className="pill" transition={{ type: 'spring', damping: 30, stiffness: 380 }} />}
                      <Icon size={17} />
                      <span>{label}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          <b>{profile?.full_name}</b>
          {profile?.role === 'admin' ? 'Admin' : 'R&D Team'}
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
