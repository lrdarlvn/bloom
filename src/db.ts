export type Data = Record<string, string>
const open = new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('bloom', 1)
  r.onupgradeneeded = () => { r.result.createObjectStore('sheets') }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
export async function load(k: string) { const d = await open; return new Promise<Data>((ok, no) => {
  const r = d.transaction('sheets').objectStore('sheets').get(k); r.onsuccess = () => ok(r.result ?? {}); r.onerror = () => no(r.error) }) }
export async function save(k: string, v: Data) { const d = await open; return new Promise<void>((ok, no) => {
  const t = d.transaction('sheets', 'readwrite'); t.objectStore('sheets').put(v, k); t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error) }) }
