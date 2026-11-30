"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export default function LoginPage() {
  const router = useRouter();
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      router.replace("/dashboard");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed.");
    } finally { setBusy(false); }
  }

  return <main className="login panel">
    <div className="eyebrow">YOUR CAB. YOUR WORLD.</div>
    <h1 className="brand" style={{marginTop:12}}>TRUCK <span>STOP</span></h1>
    <p className="muted">Owner sign in · AI Business OS</p>
    <form onSubmit={submit} style={{display:"grid",gap:14,marginTop:28}}>
      <label className="muted">Email<input className="input" type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} /></label>
      <label className="muted">Password<input className="input" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} /></label>
      {error && <p role="alert" style={{color:"#ff9b83",fontSize:13}}>{error}</p>}
      <button className="button" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
    <p className="muted" style={{fontSize:12,marginTop:22}}>Private owner access. Public registration is disabled.</p>
  </main>;
}