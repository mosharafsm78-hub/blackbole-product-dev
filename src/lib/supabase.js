import { createClient } from '@supabase/supabase-js'

export const SUPABASE_URL = 'https://djkopqwlvxeniufccfln.supabase.co'
export const SUPABASE_KEY = 'sb_publishable_TbUQyAeFeTmCn0rXUHSSpQ_9_aDtF1D'

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

export async function callAI(action, payload = {}) {
  const { data, error } = await supabase.functions.invoke('ai', { body: { action, ...payload } })
  if (error) {
    let msg = error.message
    try {
      const body = await error.context?.json()
      if (body?.error) msg = body.error
    } catch { /* ignore */ }
    throw new Error(msg)
  }
  if (data?.error) throw new Error(data.error)
  return data
}

export async function logActivity(action, { model_id = null, supplier_id = null, note = null } = {}) {
  const { data: { user } } = await supabase.auth.getUser()
  await supabase.from('activity').insert({ action, model_id, supplier_id, note, created_by: user?.id })
}

export async function uploadImage(file, folder = 'models') {
  const ext = file.name.split('.').pop()
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage.from('images').upload(path, file, { upsert: false })
  if (error) throw error
  return supabase.storage.from('images').getPublicUrl(path).data.publicUrl
}
