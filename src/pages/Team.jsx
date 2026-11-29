import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Page, useToast, Spinner } from '../components/ui'

export default function Team() {
  const { profile } = useAuth()
  const toast = useToast()
  const [people, setPeople] = useState(null)
  const load = () => supabase.from('profiles').select('*').order('created_at').then(({ data }) => setPeople(data || []))
  useEffect(() => { load() }, [])

  if (profile?.role !== 'admin') return <Page title="Team"><div className="empty">Only the admin can manage the team.</div></Page>

  const setRole = async (p, role) => {
    const { error } = await supabase.from('profiles').update({ role }).eq('id', p.id)
    if (error) return toast(error.message, 'error')
    toast(`${p.full_name} is now ${role}`); load()
  }
  const removeAccess = async (p) => {
    if (!confirm(`Remove ${p.full_name}'s access?`)) return
    await setRole(p, 'pending')
  }

  return (
    <Page title="Team" sub="Approve R&D team members. New sign-ups wait here until you approve them.">
      <div className="card">
        {!people ? <div className="empty"><Spinner /></div> : (
          <table className="table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th><th></th></tr></thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.id}>
                  <td><b>{p.full_name}</b></td>
                  <td>{p.email}</td>
                  <td><span className={`tag ${p.role === 'admin' ? 'leather' : p.role === 'member' ? 'olive' : 'amber'}`}>{p.role === 'pending' ? 'Waiting approval' : p.role}</span></td>
                  <td className="small muted">{new Date(p.created_at).toLocaleDateString('en-GB')}</td>
                  <td>
                    {p.id !== profile.id && <div className="row">
                      {p.role === 'pending' && <button className="btn sm leather" onClick={() => setRole(p, 'member')}>Approve</button>}
                      {p.role === 'member' && <button className="btn ghost sm" onClick={() => setRole(p, 'admin')}>Make admin</button>}
                      {p.role === 'admin' && <button className="btn ghost sm" onClick={() => setRole(p, 'member')}>Make member</button>}
                      {p.role !== 'pending' && <button className="btn danger sm" onClick={() => removeAccess(p)}>Remove access</button>}
                    </div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="small muted" style={{ marginTop: 12 }}>Team members sign up on the login page with "Create account", then you approve them here.</p>
    </Page>
  )
}
