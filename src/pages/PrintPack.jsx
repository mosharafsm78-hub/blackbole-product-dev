import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { Spinner } from '../components/ui'
import TechSheet from '../components/TechSheet'

export default function PrintPack() {
  const { id } = useParams()
  const [m, setM] = useState(null)
  useEffect(() => { supabase.from('models').select('*').eq('id', id).single().then(({ data }) => setM(data)) }, [id])
  if (!m) return <div className="empty"><Spinner /></div>
  return (
    <div style={{ background: '#fff', minHeight: '100vh' }}>
      <div className="noprint row" style={{ justifyContent: 'center', padding: 12, gap: 8 }}>
        <Link className="btn ghost sm" to={`/models/${id}`}>Back</Link>
        <button className="btn sm leather" onClick={() => window.print()}>Print / Save as PDF</button>
      </div>
      <TechSheet m={m} />
    </div>
  )
}
