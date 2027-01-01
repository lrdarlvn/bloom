import { useEffect, useRef, useState } from 'react'
import { load, save } from './db'
import { Calendar, Field, Item, Section, Store, today } from './views'

const title: Field = ['title', 'Title']
const notes: Field = ['notes', 'Notes', 'area']
const event: Field[] = [title, ['time', 'Time', 'time'], notes]
const travel: Field[] = [['location', 'Location'], ['log', 'Log', 'area'], ['photo', 'Photo', 'file']]
type Tab = [name: string, kind: string, fields: Field[]]
const groups: Record<string, Tab[]> = {
  'To-do': [['Daily to-do', 'todo', [['title', 'Task'], ['important', 'Important', 'check']]]],
  Academics: [['Exams', 'exam', [['title', 'Exam'], notes]], ['To-dos', 'acadtodo', [['title', 'Task'], ['course', 'Course']]],
    ['Notes', 'note', [title, ['course', 'Course'], notes]], ['Thesis', 'thesis', [['title', 'Chapter or task'], ['percent', 'Percent done', 'number'], notes]]],
  Finance: [['Expenses', 'expense', [['title', 'Spent on'], ['amount', 'Amount (₱)', 'number']]], ['Savings', 'saving', [['title', 'Saving for'], ['amount', 'Amount (₱)', 'number']]]],
  Travel: [['Log', 'travel', travel], ['Calendar', 'travel', travel], ['Trips', 'trip', [['title', 'Trip name'], ['location', 'Location'], ['end', 'End date', 'date'],
    ['itinerary', 'Itinerary', 'area'], ['accommodation', 'Accommodation', 'area'], ['budget', 'Budget (₱)', 'number'], notes]]],
  Loggers: [['Food', 'food', [['title', 'Food'], ['meal', 'Meal']]], ['Water', 'water', [['title', 'Drink'], ['glasses', 'Glasses', 'number']]],
    ['Matcha', 'matcha', [['title', 'Matcha'], ['place', 'From']]]],
}
const peso = (n: number) => '₱' + n.toLocaleString('en-PH')
const sum = (l: Item[], k: string) => l.reduce((t, i) => t + (Number(i[k]) || 0), 0)

function Cup({ n }: { n: number }) {
  const h = Math.min(n, 5) * 12
  return <svg viewBox="0 0 90 80" width="90" aria-hidden="true"><clipPath id="cup"><path d="M10 10H66L60 74H16Z" /></clipPath>
    <rect x="0" y={74 - h} width="90" height={h} fill="#8BAA5B" clipPath="url(#cup)" />
    <path d="M10 10H66L60 74H16ZM65 24c24-4 22 30-3 28" fill="none" stroke="#76254F" strokeWidth="4" strokeLinejoin="round" /></svg>
}

export default function App() {
  const [items, setItems] = useState<Item[] | null>(null), [error, setError] = useState('')
  const [hash, setHash] = useState(location.hash.slice(1))
  const [tab, setTab] = useState(0)
  const latest = useRef<Item[]>([])
  useEffect(() => { load('simple').then(d => { latest.current = d.json ? JSON.parse(d.json) : []; setItems(latest.current) }).catch(() => setError('Could not open storage. Turn off private browsing and reload.'))
    const f = () => { setHash(location.hash.slice(1)); setTab(0); scrollTo(0, 0) }
    addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  if (!items) return <p role="status">{error || 'Opening Bloom…'}</p>

  const commit = (next: Item[]) => { latest.current = next; setItems(next)
    save('simple', { json: JSON.stringify(next) }).then(() => setError('')).catch(() => setError('Your last change was not saved. Free some storage and try again.')) }
  const store: Store = { items,
    put: i => commit([...latest.current.filter(x => x.id !== i.id), i]),
    remove: id => commit(latest.current.filter(x => x.id !== id)) }
  const page = groups[hash] ? hash : hash === 'Calendar' ? 'Calendar' : 'Home'
  const of = (kind: string) => items.filter(i => i.kind === kind)
  const now = today(), todays = (kind: string) => of(kind).filter(i => i.date === now)
  const cups = todays('matcha').length
  const important = of('todo').filter(i => i.important && !i.done && i.date <= now)
  const t = groups[page]?.[tab]
  const thesis = of('thesis')
  const totals: Record<string, string> = {
    expense: `Today: ${peso(sum(todays('expense'), 'amount'))}`,
    saving: `Total saved: ${peso(sum(of('saving'), 'amount'))}`,
    water: `Today: ${sum(todays('water'), 'glasses')} glasses`,
    matcha: `Today: ${cups} matcha`,
    thesis: `Average progress: ${thesis.length ? Math.round(sum(thesis, 'percent') / thesis.length) : 0}%`,
  }

  return <>
    <nav>{['Home', 'Calendar', ...Object.keys(groups)].map(n => <a key={n} href={'#' + n} aria-current={page === n ? 'page' : undefined}>{n}</a>)}</nav>
    <main><h1>{page === 'Home' ? 'Bloom' : page}</h1>
      {error && <p role="alert">{error}</p>}
      {page === 'Home' && <>
        <h2>Important to-dos</h2>
        {important.length ? <ul>{important.map(i => <li key={i.id}><input type="checkbox" aria-label={'Done: ' + i.title} checked={false} onChange={() => store.put({ ...i, done: '1' })} /><div>{i.title} <small>{i.date}</small></div></li>)}</ul> : <p>No important tasks left. Add one under To-do.</p>}
        <div className="cards">
          <button className="card" onClick={() => store.put({ id: crypto.randomUUID(), kind: 'matcha', date: now, title: 'Matcha' })}><Cup n={cups} /><b>{cups} matcha today</b><small>Tap to add one</small></button>
          <button className="card" onClick={() => store.put({ id: crypto.randomUUID(), kind: 'water', date: now, title: 'Water', glasses: '1' })}><b>{sum(todays('water'), 'glasses')} glasses of water</b><small>Tap to add one</small></button>
        </div></>}
      {page === 'Calendar' && <Calendar kinds={['event', 'exam', 'acadtodo']} addKind="event" fields={event} store={store} />}
      {t && <>
        <div className="tabs">{groups[page].length > 1 && groups[page].map(([name], i) => <button key={name} aria-pressed={i === tab} onClick={() => setTab(i)}>{name}</button>)}</div>
        {totals[t[1]] && <p className="total">{totals[t[1]]}</p>}
        {t[0] === 'Calendar' ? <Calendar key="travel" kinds={['travel']} addKind="travel" fields={travel} store={store} />
          : <Section key={page + t[0]} kind={t[1]} fields={t[2]} store={store} />}
      </>}
    </main></>
}
