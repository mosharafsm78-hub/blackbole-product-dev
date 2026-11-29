import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { AuthProvider, useAuth } from './lib/auth'
import { ToastProvider, Boot } from './components/ui'
import Layout from './components/Layout'
import Login from './pages/Login'
import Pending from './pages/Pending'
import Dashboard from './pages/Dashboard'
import Research from './pages/Research'
import Studio from './pages/Studio'
import Pipeline from './pages/Pipeline'
import ModelDetail from './pages/ModelDetail'
import Suppliers from './pages/Suppliers'
import SupplierDetail from './pages/SupplierDetail'
import Quotes from './pages/Quotes'
import Team from './pages/Team'
import Settings from './pages/Settings'
import Share from './pages/Share'
import TeamView from './pages/TeamView'
import PrintPack from './pages/PrintPack'

function Gate() {
  const { session, profile, loading } = useAuth()
  return (
    <AnimatePresence mode="wait">
      {loading ? <Boot key="boot" /> : !session ? <Login key="login" /> : profile && profile.role === 'pending' ? <Pending key="pending" /> : (
        <Routes key="app">
          <Route path="/models/:id/print" element={<PrintPack />} />
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/research" element={<Research />} />
            <Route path="/studio" element={<Studio />} />
            <Route path="/models" element={<Pipeline />} />
            <Route path="/models/:id" element={<ModelDetail />} />
            <Route path="/suppliers" element={<Suppliers />} />
            <Route path="/suppliers/:id" element={<SupplierDetail />} />
            <Route path="/quotes" element={<Quotes />} />
            <Route path="/team" element={<Team />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Route>
        </Routes>
      )}
    </AnimatePresence>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <Routes>
          <Route path="/share/:token" element={<Share />} />
          <Route path="/team/:token" element={<TeamView />} />
          <Route path="*" element={<AuthProvider><Gate /></AuthProvider>} />
        </Routes>
      </ToastProvider>
    </BrowserRouter>
  )
}
