import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { NovaOrb } from "../components/ui.tsx";
import { friendlyAuthError, login, loginWithGoogle, register, resetPassword } from "../lib/actions.ts";

export default function Auth({ mode }: { mode: "login" | "register" }) {
  const nav = useNavigate();
  const [err, setErr] = useState(""); const [info, setInfo] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr("");
    const f = new FormData(e.currentTarget);
    try {
      if (mode === "register") await register(String(f.get("name")), String(f.get("email")), String(f.get("password")));
      else await login(String(f.get("email")), String(f.get("password")));
      nav("/dashboard");
    } catch (x) { setErr(friendlyAuthError(x)); setBusy(false); }
  }
  async function reset(form: HTMLFormElement) {
    setErr(""); setInfo(""); const email = String(new FormData(form).get("email") ?? "").trim();
    if (!email) return setErr("Type your email above first, then press “Forgot password?”.");
    try { await resetPassword(email); setInfo("If an account exists for that email, a reset link has been sent. Check your inbox and spam folder."); } catch (x) { setErr(friendlyAuthError(x)); }
  }
  async function google() { setErr(""); setInfo(""); try { await loginWithGoogle(); nav("/dashboard"); } catch (x) { setErr(friendlyAuthError(x)); } }
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <form onSubmit={submit} className="glass w-full max-w-sm space-y-4 p-7">
        <div className="flex flex-col items-center gap-3 text-center"><NovaOrb size={64} />
          <h1 className="text-2xl font-extrabold">NOVA <span className="text-cyan">AI</span></h1>
          <p className="text-sm text-muted">{mode === "login" ? "Welcome back. Sign in to continue your preparation." : "Create your personal learning command centre."}</p></div>
        {mode === "register" && <div><label className="label" htmlFor="name">Name</label><input id="name" name="name" className="input" required maxLength={80} autoComplete="name" /></div>}
        <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" className="input" required autoComplete="email" /></div>
        <div><label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" className="input" required minLength={mode === "register" ? 8 : 1} autoComplete={mode === "login" ? "current-password" : "new-password"} />
          {mode === "register" && <p className="mt-1 text-xs text-muted">At least 8 characters.</p>}</div>
        {mode === "login" && <button type="button" className="text-xs text-cyan" onClick={(e) => reset(e.currentTarget.form!)}>Forgot password?</button>}
        {err && <p role="alert" className="text-sm text-bad">{err}</p>}{info && <p role="status" className="text-sm text-good">{info}</p>}
        <button className="btn btn-primary w-full justify-center" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
        <button type="button" className="btn w-full justify-center" onClick={google}>Continue with Google</button>
        <p className="text-center text-sm text-muted">{mode === "login" ? <>New here? <Link className="text-cyan" to="/register">Create an account</Link></> : <>Already registered? <Link className="text-cyan" to="/login">Sign in</Link></>}</p>
      </form>
    </main>
  );
}
