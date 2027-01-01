import { FormEvent, useState } from 'react'
import { createClient, SupabaseClient } from '@supabase/supabase-js'
import { SUPABASE_KEY, SUPABASE_URL } from './config'
import type { Item } from './views'

export const db: SupabaseClient | null = SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null
const newer = (a?: string, b?: string) => Number(a || 0) > Number(b || 0)

// Newest edit of each entry wins. Deleted entries travel as markers of kind "deleted".
export async function sync(user: string, local: () => Item[], apply: (incoming: Item[]) => void) {
  if (!db) return
  const remote = new Map<string, string>()
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('items').select('id,updated').order('id').range(from, from + 999)
    if (error) throw error
    data.forEach(r => remote.set(r.id, String(r.updated)))
    if (data.length < 1000) break
  }
  const mine = new Map(local().map(i => [i.id, i.updated]))
  const wanted = [...remote].filter(([id, u]) => !mine.has(id) || newer(u, mine.get(id))).map(([id]) => id)
  for (let n = 0; n < wanted.length; n += 50) {
    const { data, error } = await db.from('items').select('data').in('id', wanted.slice(n, n + 50))
    if (error) throw error
    apply(data.map(r => r.data as Item))
  }
  const send = local().filter(i => !remote.has(i.id) || newer(i.updated, remote.get(i.id)))
  for (let n = 0; n < send.length; n += 50) {
    const { error } = await db.from('items').upsert(send.slice(n, n + 50).map(i => ({ user_id: user, id: i.id, data: i, updated: Number(i.updated || 0) })))
    if (error) throw error
  }
}

export function Account({ email, status }: { email?: string; status: string }) {
  const [mail, setMail] = useState(''), [pass, setPass] = useState(''), [msg, setMsg] = useState('')
  if (!db) return <p>Sync is not set up yet. Add your Supabase values to src/config.ts.</p>
  if (email) return <><p>Signed in as {email}</p><p role="status">{status}</p><button onClick={() => { const done = () => { Object.keys(localStorage).filter(k => k.startsWith('sb-')).forEach(k => localStorage.removeItem(k)); location.reload() }; setTimeout(done, 3000); db!.auth.signOut({ scope: 'local' }).finally(done) }}>Sign out</button></>
  const go = async (create: boolean) => {
    if (!mail || pass.length < 8) return setMsg('Enter your email and a password of at least 8 characters.')
    setMsg('Please wait…')
    const { error } = create ? await db!.auth.signUp({ email: mail, password: pass, options: { emailRedirectTo: location.origin + location.pathname } })
      : await db!.auth.signInWithPassword({ email: mail, password: pass })
    setMsg(error ? error.message : create ? 'Check your email and tap the confirmation link.' : '')
  }
  return <form onSubmit={(e: FormEvent) => { e.preventDefault(); go(false) }}>
    <label>Email<input type="email" value={mail} onChange={e => setMail(e.target.value)} /></label>
    <label>Password<input type="password" value={pass} onChange={e => setPass(e.target.value)} /></label>
    <button>Sign in</button><button type="button" className="ghost" onClick={() => go(true)}>Create account</button>
    {msg && <p role="status">{msg}</p>}
  </form>
}
