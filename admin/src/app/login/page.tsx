"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

const EMAIL_KEY = "truck-stop-admin-email";

export default function LoginPage() {
  const router = useRouter();
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [remember,setRemember] = useState(true);
  const [showPassword,setShowPassword] = useState(false);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);

  useEffect(() => {
    setEmail(window.localStorage.getItem(EMAIL_KEY) || "");
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (remember) window.localStorage.setItem(EMAIL_KEY, email);
      else window.localStorage.removeItem(EMAIL_KEY);
      setPassword("");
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
      <label className="muted">Password<div style={{display:"flex",gap:8}}><input className="input" style={{flex:1}} type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} /><button className="pill" type="button" onClick={()=>setShowPassword(v=>!v)}>{showPassword ? "Hide" : "Show"}</button></div></label>
      <label style={{display:"flex",gap:9,alignItems:"center",fontSize:13,color:"var(--muted)"}}><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)} /> Remember my email on this device</label>
      {error && <p role="alert" style={{color:"#ff9b83",fontSize:13}}>{error}</p>}
      <button className="button" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
    <p className="muted" style={{fontSize:12,marginTop:22}}>The email can be remembered on this device; your password is never stored by the app. Supabase persists the signed-in session in browser cookies, so you normally stay signed in until the session expires or you sign out. Public registration is disabled.</p>
  </main>;
}