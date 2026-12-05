"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, CircleHelp, KeyRound, Mail, ShieldCheck, Sparkles, UsersRound } from "lucide-react";
import { getSafeRedirectPath } from "@/lib/safe-redirect";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Feedback = { kind: "error" | "success" | "info"; text: string };
type AuthError = { message: string; status?: number; code?: string | null };

function describeAuthError(error: AuthError, step: "send" | "verify"): string {
  const detail = `${error.code ?? ""} ${error.message}`.toLowerCase();
  if (step === "send" && detail.includes("email address not authorized")) {
    return "Supabase's default email service only sends to project-team addresses. Configure custom SMTP for student email, or use an authorized test address.";
  }
  if (error.status === 429 || detail.includes("rate limit") || detail.includes("too many")) {
    return "Supabase is rate-limiting email requests. Wait before retrying; the shared test mail service has a very low sending limit.";
  }
  if (step === "send" && (error.status === 500 || detail.includes("smtp") || detail.includes("email provider") || detail.includes("sending email"))) {
    return "Supabase couldn't deliver the email. The project email provider or SMTP settings may need attention.";
  }
  if (step === "verify" && (detail.includes("expired") || detail.includes("invalid") || detail.includes("otp"))) {
    return "That code may be incorrect or expired. Request a fresh code and try again.";
  }
  return error.message || "Something went wrong. Please try again.";
}

export default function LoginPage() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [sentEmail, setSentEmail] = useState("");
  const [token, setToken] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    const issue = new URLSearchParams(window.location.search).get("issue");
    if (issue === "link") {
      setFeedback({ kind: "error", text: "That sign-in link has expired or was already used. Request a fresh email." });
    } else if (issue === "setup") {
      setFeedback({ kind: "error", text: "Sign-in isn't configured yet. Ask the campus app administrator to check Supabase settings." });
    }
  }, []);

  function getSafeRedirectUrl(): string {
    const params = new URLSearchParams(window.location.search);
    return getSafeRedirectPath(params.get("next"));
  }

  async function requestCode() {
    setFeedback(null);
    if (cooldown > 0) {
      setFeedback({ kind: "info", text: `Please wait ${cooldown} seconds before requesting another email.` });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFeedback({ kind: "error", text: "Enter a valid email address and try again." });
      return;
    }
    const cleanDisplayName = displayName.trim();
    if (mode === "register" && cleanDisplayName.length < 2) {
      setFeedback({ kind: "error", text: "Enter your name to create your campus profile." });
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setFeedback({ kind: "error", text: "Sign-in is not connected yet. Ask the app administrator to configure Supabase." });
      return;
    }

    setBusy(true);
    try {
      const emailRedirectTo = new URL("/auth/callback", window.location.origin);
      emailRedirectTo.searchParams.set("next", getSafeRedirectUrl());
      const { error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: mode === "register",
          emailRedirectTo: emailRedirectTo.toString(),
          ...(mode === "register" ? { data: { display_name: cleanDisplayName } } : {}),
        },
      });
      if (error) {
        setFeedback({ kind: "error", text: describeAuthError(error, "send") });
        return;
      }

      setSent(true);
      setSentEmail(cleanEmail);
      setToken("");
      setCooldown(60);
      setFeedback({ kind: "success", text: "Email requested. Check your inbox, Spam, and Promotions. If nothing arrives, open the email delivery tips below." });
    } catch {
      setFeedback({ kind: "error", text: "We couldn't reach Supabase Auth. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  async function sendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await requestCode();
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    const cleanToken = token.trim();
    if (!cleanToken) {
      setFeedback({ kind: "error", text: "Enter the one-time code from your email." });
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setFeedback({ kind: "error", text: "Sign-in isn't connected. Ask the app administrator to check Supabase settings." });
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: sentEmail,
        token: cleanToken,
        type: "email",
      });
      if (error) {
        setFeedback({ kind: "error", text: describeAuthError(error, "verify") });
        return;
      }
      window.location.assign(getSafeRedirectUrl());
    } catch {
      setFeedback({ kind: "error", text: "We couldn't verify the code. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  function changeEmail() {
    setSent(false);
    setToken("");
    setSentEmail("");
    setFeedback(null);
  }

  return (
    <main className="auth-page">
      <div className="auth-orb auth-orb-one" aria-hidden="true" />
      <div className="auth-orb auth-orb-two" aria-hidden="true" />
      <Link href="/" className="auth-brand" aria-label="UniConnect campus home">
        <span className="brand-mark">u.</span>
        <span><strong>UniConnect</strong><small>COER CAMPUS</small></span>
      </Link>

      <div className="auth-layout">
        <section className="auth-story">
          <div className="auth-story-kicker"><Sparkles size={14} /> YOUR CAMPUS, YOUR PEOPLE</div>
          <h1>Big campus energy.<br /><span>Better together.</span></h1>
          <p>Find your people, share what you know, and get support when it matters.</p>
          <div className="auth-benefits">
            <div><UsersRound size={17} /><span>Meet your campus community</span></div>
            <div><ShieldCheck size={17} /><span>Your privacy comes first</span></div>
          </div>
          <div className="auth-sticker" aria-hidden="true"><span>made for</span><strong>campus life</strong><Sparkles size={18} /></div>
        </section>

        <section className="auth-card" aria-labelledby="auth-title">
          <Link href="/" className="auth-back"><ArrowLeft size={15} /> Back to campus</Link>
          <div className="auth-card-heading">
            <div className="auth-icon">{sent ? <KeyRound size={21} /> : <Mail size={21} />}</div>
            <div className="auth-step">{sent ? "STEP 2 OF 2" : "STUDENT ACCESS"}</div>
            <h2 id="auth-title">{sent ? "Check your inbox" : mode === "login" ? "Welcome back" : "Join your campus"}</h2>
            <p>{sent ? <>Enter the sign-in code sent to <strong>{sentEmail}</strong>.</> : "Your campus account, one quick email away."}</p>
          </div>

          {!sent ? (
            <form className="auth-form" onSubmit={sendCode}>
              {mode === "register" && <>
                <label className="auth-label" htmlFor="display-name">Your name</label>
                <input
                  id="display-name"
                  className="auth-input"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={100}
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Name shown on your profile"
                />
              </>}
              <label className="auth-label" htmlFor="email">Student email</label>
              <input
                id="email"
                className="auth-input"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@coer.ac.in"
                aria-describedby="email-hint"
              />
              <p className="auth-hint" id="email-hint">Use the address connected to your student account.</p>
              <button className="auth-submit" type="submit" disabled={busy || cooldown > 0}>
                {busy ? "Sending email…" : cooldown > 0 ? `Try again in ${cooldown}s` : "Send me a sign-in code"}
                <ArrowRight size={17} />
              </button>
            </form>
          ) : (
            <form className="auth-form" onSubmit={verifyCode}>
              <label className="auth-label" htmlFor="otp">One-time code</label>
              <input
                id="otp"
                className="auth-input auth-otp-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                required
                maxLength={12}
                value={token}
                onChange={(event) => setToken(event.target.value)}
                placeholder="Enter your email code"
                aria-describedby="otp-hint"
              />
              <p className="auth-hint" id="otp-hint">Codes expire for security. Use the newest email if you requested more than one.</p>
              <button className="auth-submit" type="submit" disabled={busy}>
                {busy ? "Verifying…" : "Verify and continue"}
                <Check size={17} />
              </button>
              <button className="auth-secondary" type="button" onClick={() => void requestCode()} disabled={busy || cooldown > 0}>
                {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
              </button>
              <button className="auth-text-button" type="button" onClick={changeEmail}>Use a different email</button>
            </form>
          )}

          {feedback && <p className={`auth-feedback ${feedback.kind}`} role={feedback.kind === "error" ? "alert" : "status"}>{feedback.text}</p>}

          <details className="auth-troubleshooting">
            <summary><CircleHelp size={15} /> Email not showing up?</summary>
            <ul>
              <li>Double-check the address, then look in Spam, Junk, and Promotions.</li>
              <li>Supabase&apos;s shared test mail service only sends to project-team addresses and is limited to about two emails per hour. Use an authorized test address or configure custom SMTP for student email.</li>
              <li>Wait at least 60 seconds before resending. Supabase applies a default one-request-per-minute cooldown.</li>
              <li>For numeric codes, include <code>{"{{ .Token }}"}</code> in both the Magic link or OTP and Confirm sign up email templates.</li>
            </ul>
          </details>

          {!sent && <p className="auth-mode-toggle">
            {mode === "login" ? "New to UniConnect?" : "Already have an account?"}
            <button type="button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setFeedback(null); }}>
              {mode === "login" ? "Create an account" : "Sign in"}
            </button>
          </p>}

          <div className="auth-footnote"><ShieldCheck size={14} /> Your code is private. Never share it with anyone.</div>
        </section>
      </div>

      <footer className="auth-footer">COER UNIVERSITY · ROORKEE <span>BUILT FOR CAMPUS LIFE</span></footer>
    </main>
  );
}
