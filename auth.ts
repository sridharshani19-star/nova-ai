// In-memory stand-in for firebase/auth, used ONLY for UI smoke tests (VITE_FAKE_FIREBASE=true).
type U = { uid: string; email: string; displayName?: string };
const users: Record<string, { u: U; pw: string }> = {};
let current: U | null = null; const subs = new Set<(u: U | null) => void>();
const emit = () => subs.forEach((f) => f(current));
const err = (code: string) => Object.assign(new Error(code), { code });
export const getAuth = () => ({ get currentUser() { return current; } });
export const connectAuthEmulator = () => {};
export const onAuthStateChanged = (_a: unknown, f: (u: U | null) => void) => { subs.add(f); setTimeout(() => f(current), 0); return () => subs.delete(f); };
export const createUserWithEmailAndPassword = async (_a: unknown, email: string, pw: string) => {
  if (users[email]) throw err("auth/email-already-in-use");
  const u = { uid: "u" + Object.keys(users).length, email }; users[email] = { u, pw }; current = u; emit(); return { user: u };
};
export const signInWithEmailAndPassword = async (_a: unknown, email: string, pw: string) => {
  if (users[email]?.pw !== pw) throw err("auth/invalid-credential"); current = users[email].u; emit(); return { user: current };
};
export const signOut = async () => { current = null; emit(); };
export const updateProfile = async (u: U, p: { displayName: string }) => { u.displayName = p.displayName; };
export const EmailAuthProvider = { credential: (email: string, pw: string) => ({ email, pw }) };
export const reauthenticateWithCredential = async (_u: U, c: { email: string; pw: string }) => { if (users[c.email]?.pw !== c.pw) throw err("auth/invalid-credential"); };
export const deleteUser = async (u: U) => { delete users[u.email]; current = null; emit(); };
export type User = U;
export class GoogleAuthProvider {}
export const signInWithPopup = async (_a: unknown, _p: unknown) => { throw err("auth/popup-blocked"); };
export const sendPasswordResetEmail = async (_a: unknown, email: string) => { if (!users[email]) return; };
