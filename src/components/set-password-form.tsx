"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, KeyRound, ShieldCheck } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export function SetPasswordForm({ nextPath }: { nextPath: string }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The passwords don't match.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Password setup isn't connected. Ask the app administrator to check Supabase settings.");
      return;
    }

    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(updateError.message || "Your password couldn't be saved. Try another password.");
        return;
      }
      window.location.assign(nextPath);
    } catch {
      setError("We couldn't reach the account service. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <Link href="/" className="auth-brand" aria-label="UniConnect campus home">
        <span className="brand-mark">u.</span>
        <span><strong>UniConnect</strong><small>COER CAMPUS</small></span>
      </Link>
      <div className="auth-layout auth-layout-single">
        <section className="auth-card" aria-labelledby="password-title">
          <Link href="/login" className="auth-back"><ArrowLeft size={15} /> Sign in</Link>
          <div className="auth-card-heading">
            <div className="auth-icon"><KeyRound size={21} /></div>
            <div className="auth-step">ONE-TIME SETUP</div>
            <h2 id="password-title">Create your password</h2>
            <p>Your email is verified. Set a password to use for future UniConnect sign-ins.</p>
          </div>
          <form className="auth-form" onSubmit={savePassword}>
            <label className="auth-label" htmlFor="new-password">New password</label>
            <input id="new-password" className="auth-input" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} />
            <label className="auth-label" htmlFor="confirm-password">Confirm password</label>
            <input id="confirm-password" className="auth-input" type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
            <p className="auth-hint">Use at least 8 characters. Keep it private.</p>
            {error && <p className="auth-feedback error" role="alert">{error}</p>}
            <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Saving password…" : "Save password"} <ArrowRight size={17} /></button>
          </form>
          <div className="auth-footnote"><ShieldCheck size={14} /> Email codes are for verification and recovery, not routine sign-in.</div>
        </section>
      </div>
    </main>
  );
}
