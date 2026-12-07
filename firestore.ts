// In-memory stand-in for firebase/firestore, used ONLY for UI smoke tests (VITE_FAKE_FIREBASE=true).
const store = new Map<string, Record<string, unknown>>(); const listeners = new Set<() => void>(); let n = 0;
const fire = () => listeners.forEach((f) => f());
type Ref = { path: string; id: string; parent: string };
const mk = (path: string): Ref => ({ path, id: path.split("/").pop()!, parent: path.split("/").slice(0, -1).join("/") });
export const initializeFirestore = () => ({});
export const persistentLocalCache = () => ({}); export const persistentMultipleTabManager = () => ({}); export const connectFirestoreEmulator = () => {};
export const doc = (_db: unknown, path: string) => mk(path);
export const collection = (_db: unknown, path: string) => ({ path, col: true });
export const orderBy = (f: string, d: string) => ({ f, d }); export const limit = (n: number) => ({ n });
export const query = (c: { path: string }, ...c2: { f?: string; d?: string; n?: number }[]) => ({ ...c, mods: c2 });
const docsIn = (path: string, mods: { f?: string; d?: string; n?: number }[] = []) => {
  let rows = [...store.entries()].filter(([k]) => k.startsWith(path + "/") && !k.slice(path.length + 1).includes("/")).map(([k, v]) => ({ id: k.split("/").pop()!, ref: mk(k), data: () => structuredClone(v) }));
  const o = mods.find((m) => m.f); if (o) rows.sort((a, b) => ((a.data() as never)[o.f!] as number) - ((b.data() as never)[o.f!] as number)), o.d === "desc" && rows.reverse();
  const l = mods.find((m) => m.n); if (l) rows = rows.slice(0, l.n); return rows;
};
export const onSnapshot = (t: { path: string; col?: boolean; mods?: never[] }, cb: (s: unknown) => void) => {
  const run = () => cb(t.col ? { docs: docsIn(t.path, t.mods) } : { data: () => (store.has(t.path) ? structuredClone(store.get(t.path)) : undefined) });
  listeners.add(run); setTimeout(run, 0); return () => listeners.delete(run);
};
export const getDocs = async (c: { path: string }) => ({ docs: docsIn(c.path) });
export const setDoc = async (r: Ref, d: Record<string, unknown>) => { store.set(r.path, structuredClone(d)); fire(); };
export const updateDoc = async (r: Ref, d: Record<string, unknown>) => { if (!store.has(r.path)) throw new Error("No document to update"); store.set(r.path, { ...store.get(r.path), ...structuredClone(d) }); fire(); };
export const addDoc = async (c: { path: string }, d: Record<string, unknown>) => { const r = mk(`${c.path}/d${++n}`); store.set(r.path, structuredClone(d)); fire(); return r; };
export const deleteDoc = async (r: Ref) => { store.delete(r.path); fire(); };
export const writeBatch = () => { const ops: (() => void)[] = []; return { update: (r: Ref, d: Record<string, unknown>) => ops.push(() => store.set(r.path, { ...store.get(r.path), ...d })), set: (r: Ref, d: Record<string, unknown>) => ops.push(() => store.set(r.path, structuredClone(d))), delete: (r: Ref) => ops.push(() => store.delete(r.path)), commit: async () => { ops.forEach((f) => f()); fire(); } }; };
