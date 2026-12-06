"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, KeyRound, Mail, ShieldCheck } from "lucide-react";
import { getSafeRedirectPath } from "@/lib/safe-redirect";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function getSafeNext(): string {
    return getSafeRedirectPath(new URLSearchParams(window.location.search).get("next"));
  }

  async function sendResetLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Enter a valid email address.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Password recovery isn't connected. Ask the app administrator to check Supabase settings.");
      return;
    }

    setBusy(true);
    try {
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      callbackUrl.searchParams.set("next", `/set-password?next=${encodeURIComponent(getSafeNext())}`);
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: callbackUrl.toString(),
      });
      if (resetError) {
        setError("Supabase couldn't send the reset email. Check the email address, SMTP settings, and provider logs.");
        return;
      }
      setSent(true);
    } catch {
      setError("We couldn't reach the password recovery service. Check your connection and try again.");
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
        <section className="auth-card" aria-labelledby="recovery-title">
          <Link href="/login" className="auth-back"><ArrowLeft size={15} /> Back to sign in</Link>
          <div className="auth-card-heading">
            <div className="auth-icon">{sent ? <KeyRound size={21} /> : <Mail size={21} />}</div>
            <div className="auth-step">ACCOUNT RECOVERY</div>
            <h2 id="recovery-title">{sent ? "Check your inbox" : "Set or reset your password"}</h2>
            <p>{sent ? <>If an account exists for <strong>{email.trim()}</strong>, Supabase sent a recovery link.</> : "We'll email a secure link so you can create a password and sign in without OTP next time."}</p>
          </div>
          {!sent && <form className="auth-form" onSubmit={sendResetLink}>
            <label className="auth-label" htmlFor="recovery-email">Account email</label>
            <input id="recovery-email" className="auth-input" type="email" autoComplete="email" autoCapitalize="none" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
            {error && <p className="auth-feedback error" role="alert">{error}</p>}
            <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Sending recovery link…" : "Email me a recovery link"} <ArrowRight size={17} /></button>
          </form>}
          {sent && <p className="auth-feedback success" role="status">Open the link on this device to choose a new password. Check Spam or Junk if it doesn&apos;t arrive.</p>}
          <div className="auth-footnote"><ShieldCheck size={14} /> Password recovery links are single-use.</div>
        </section>
      </div>
    </main>
  );
}
