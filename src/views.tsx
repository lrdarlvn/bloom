import { FormEvent, useState } from 'react'

export type Item = { id: string; kind: string; [k: string]: string }
export type Store = { items: Item[]; put: (i: Item) => void; remove: (id: string) => void }
export type Field = [key: string, label: string, type?: string]
export const today = () => new Date().toLocaleDateString('sv-SE')
export const CHECK = ['todo', 'exam', 'acadtodo']
const titleOf = (i: Item) => i.title || i.location || i.name || 'Entry'

// Shrink photos before saving so storage does not fill up
function shrink(file: File) {
  return new Promise<string>((ok, no) => { const img = new Image(); img.onload = () => {
    const s = Math.min(1, 800 / Math.max(img.width, img.height)), c = document.createElement('canvas')
    c.width = img.width * s; c.height = img.height * s; c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    URL.revokeObjectURL(img.src); ok(c.toDataURL('image/jpeg', 0.7)) }
    img.onerror = () => no(); img.src = URL.createObjectURL(file) })
}

function Row({ i, store, edit }: { i: Item; store: Store; edit?: () => void }) {
  const [sure, setSure] = useState(false)
  const details = Object.entries(i).filter(([k, v]) => v && !['id', 'kind', 'updated', 'title', 'date', 'photo', 'done', 'important'].includes(k) && v !== titleOf(i))
  return <li className={i.done ? 'done' : ''}>
    {CHECK.includes(i.kind) && <input type="checkbox" aria-label={'Done: ' + titleOf(i)} checked={!!i.done} onChange={e => store.put({ ...i, done: e.target.checked ? '1' : '' })} />}
    <div><strong>{i.important ? '★ ' : ''}{titleOf(i)}</strong> <small>{i.date}</small>
      {details.map(([k, v]) => <p key={k}><small>{k}:</small> {v}</p>)}
      {i.photo && <img src={i.photo} alt={titleOf(i)} />}</div>
    <span>{edit && <button className="ghost" onClick={edit}>Edit</button>}
      <button className="ghost" onClick={() => sure ? store.remove(i.id) : setSure(true)}>{sure ? 'Tap again' : 'Delete'}</button></span>
  </li>
}

export function Section({ kind, fields, store, date }: { kind: string; fields: Field[]; store: Store; date?: string }) {
  const blank = (): Item => ({ id: '', kind, date: date ?? today() })
  const [draft, setDraft] = useState<Item>(blank), [error, setError] = useState('')
  const list = store.items.filter(i => i.kind === kind && (!date || i.date === date)).sort((a, b) => (a.done || '').localeCompare(b.done || '') || b.date.localeCompare(a.date))
  const set = (k: string, v: string) => setDraft(d => ({ ...d, [k]: v }))
  const submit = (e: FormEvent) => { e.preventDefault()
    if (!(draft[fields[0][0]] || '').trim()) return setError(`Enter the ${fields[0][1].toLowerCase()}.`)
    store.put({ ...draft, id: draft.id || crypto.randomUUID() }); setDraft(blank()); setError('') }
  return <>
    <form onSubmit={submit}>
      {fields.map(([k, label, type]) => <label key={k} className={type}>{label}
        {type === 'area' ? <textarea value={draft[k] || ''} onChange={e => set(k, e.target.value)} />
          : type === 'check' ? <input type="checkbox" checked={!!draft[k]} onChange={e => set(k, e.target.checked ? '1' : '')} />
          : type === 'file' ? <input key={draft.id + draft.photo?.length} type="file" accept="image/*" onChange={e => { const f = e.target.files?.[0]; if (f) shrink(f).then(v => set(k, v)).catch(() => setError('That photo could not be read. Try a JPG or PNG.')) }} />
          : <input type={type || 'text'} min={type === 'number' ? 0 : undefined} step="any" value={draft[k] || ''} onChange={e => set(k, e.target.value)} />}
      </label>)}
      {!date && <label>Date<input type="date" required value={draft.date} onChange={e => set('date', e.target.value)} /></label>}
      <button>{draft.id ? 'Save changes' : 'Add'}</button>{error && <p role="alert">{error}</p>}
    </form>
    {list.length ? <ul>{list.map(i => <Row key={i.id} i={i} store={store} edit={() => setDraft(i)} />)}</ul> : <p>Nothing here yet.</p>}
  </>
}

export function Calendar({ kinds, addKind, fields, store }: { kinds: string[]; addKind: string; fields: Field[]; store: Store }) {
  const [day, setDay] = useState(today())
  const [y, m] = day.split('-').map(Number)
  const move = (n: number) => setDay(new Date(y, m - 1 + n, 1).toLocaleDateString('sv-SE'))
  const shown = store.items.filter(i => kinds.includes(i.kind))
  const others = shown.filter(i => i.date === day && i.kind !== addKind)
  return <>
    <div className="bar"><button onClick={() => move(-1)} aria-label="Previous month">‹</button>
      <h2>{new Date(y, m - 1).toLocaleString('en', { month: 'long', year: 'numeric' })}</h2>
      <button onClick={() => move(1)} aria-label="Next month">›</button></div>
    <div className="month">{['S','M','T','W','T','F','S'].map((d, i) => <b key={i}>{d}</b>)}
      {Array.from({ length: new Date(y, m - 1, 1).getDay() }, (_, i) => <i key={'e' + i} />)}
      {Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => { const d = `${day.slice(0, 7)}-${String(i + 1).padStart(2, '0')}`, on = shown.filter(x => x.date === d)
        return <button key={d} aria-pressed={d === day} onClick={() => setDay(d)}>{i + 1}{on.slice(0, 2).map(x => <span key={x.id}>{titleOf(x)}</span>)}{on.length > 2 && <span>+{on.length - 2}</span>}</button> })}</div>
    <h2>{day}</h2>
    {others.length > 0 && <ul>{others.map(i => <Row key={i.id} i={i} store={store} />)}</ul>}
    <Section key={day} kind={addKind} fields={fields} store={store} date={day} />
  </>
}
