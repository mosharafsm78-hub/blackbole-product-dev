import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase'

const AuthCtx = createContext({ session: null, profile: null, loading: true, refresh: () => {} })
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = async (s) => {
    if (!s) { setProfile(null); return }
    const { data } = await supabase.from('profiles').select('*').eq('id', s.user.id).maybeSingle()
    setProfile(data)
  }

  useEffect(() => {
    let alive = true
    const minDelay = new Promise((r) => setTimeout(r, 900))
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      await loadProfile(data.session)
      await minDelay
      if (alive) setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s)
      setTimeout(() => loadProfile(s), 0)
    })
    return () => { alive = false; sub.subscription.unsubscribe() }
  }, [])

  return (
    <AuthCtx.Provider value={{ session, profile, loading, refresh: () => loadProfile(session) }}>
      {children}
    </AuthCtx.Provider>
  )
}
