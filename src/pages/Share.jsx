import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { Boot } from '../components/ui'
import TechSheet from '../components/TechSheet'

export default function Share() {
  const { token } = useParams()
  const [m, setM] = useState(undefined)
  useEffect(() => {
    document.body.style.background = '#fff'
    supabase.rpc('get_shared_model', { token }).then(({ data }) => setM(data || null))
  }, [token])
  if (m === undefined) return <Boot label="Tech Pack" />
  if (!m) return <div className="empty" style={{ paddingTop: 120 }}><span className="serif">Link not available</span>This tech pack link is invalid or the model was withdrawn.</div>
  return (
    <>
      <div className="noprint" style={{ textAlign: 'center', padding: 12 }}><button className="btn sm" onClick={() => window.print()}>Download / print PDF</button></div>
      <TechSheet m={m} />
    </>
  )
}
