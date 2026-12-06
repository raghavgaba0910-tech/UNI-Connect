"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, CircleHelp, KeyRound, LockKeyhole, Mail, ShieldCheck, Sparkles, UsersRound } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Feedback = { kind: "error" | "success" | "info"; text: string };
type AuthError = { message: string; status?: number; code?: string | null };

function describeEmailError(error: AuthError): string {
  const detail = `${error.code ?? ""} ${error.message}`.toLowerCase();
  if (detail.includes("email address not authorized")) {
    return "Supabase's default email service only sends to project-team addresses. Configure custom SMTP or use an authorized test address.";
  }
  if (error.status === 429 || detail.includes("rate limit") || detail.includes("too many")) {
    return "Email requests are being rate-limited. Wait before trying again.";
  }
  if (error.status === 500 || detail.includes("smtp") || detail.includes("email provider")) {
    return "Supabase couldn't send the email. Check the project's SMTP settings and email-provider logs.";
  }
  return error.message || "The email request failed. Please try again.";
}

export function PasswordAuthPage({ nextPath, adminMode = false }: { nextPath: string; adminMode?: boolean }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [department, setDepartment] = useState("");
  const [yearOfStudy, setYearOfStudy] = useState("");
  const [semester, setSemester] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [sentEmail, setSentEmail] = useState("");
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
      setFeedback({ kind: "error", text: "That email link has expired or was already used. Request a fresh one." });
    } else if (issue === "setup") {
      setFeedback({ kind: "error", text: "Sign-in isn't configured yet. Ask the campus app administrator to check Supabase settings." });
    } else if (issue === "password-session") {
      setFeedback({ kind: "error", text: "Open the verification or password-recovery link first, then choose a password." });
    } else if (issue === "unauthorized") {
      setFeedback({ kind: "error", text: "This account isn't authorized for the admin workspace. Sign in with an admin account or ask the project owner to provision your role." });
    }
  }, []);

  function getSafeNext(): string {
    return nextPath;
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    const cleanEmail = email.trim().toLowerCase();
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setFeedback({ kind: "error", text: "Sign-in isn't connected. Ask the app administrator to configure Supabase." });
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (error) {
        setFeedback({
          kind: "error",
          text: "Email or password is incorrect. If you haven't set a password yet, use “Forgot password”.",
        });
        return;
      }
      window.location.assign(getSafeNext());
    } catch {
      setFeedback({ kind: "error", text: "We couldn't reach the sign-in service. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  async function sendSignupCode(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setFeedback(null);
    if (cooldown > 0) {
      setFeedback({ kind: "info", text: `Please wait ${cooldown} seconds before requesting another email.` });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = displayName.trim();
    const cleanRollNumber = rollNumber.trim();
    const cleanDepartment = department.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFeedback({ kind: "error", text: "Enter a valid email address and try again." });
      return;
    }
    if (cleanName.length < 2) {
      setFeedback({ kind: "error", text: "Enter your name to create your campus account." });
      return;
    }
    if (!cleanRollNumber || !cleanDepartment || !yearOfStudy || !semester) {
      setFeedback({ kind: "error", text: "Enter your roll number, department, year of study, and semester." });
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setFeedback({ kind: "error", text: "Sign-up isn't connected. Ask the app administrator to configure Supabase." });
      return;
    }

    setBusy(true);
    try {
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      callbackUrl.searchParams.set("next", `/set-password?next=${encodeURIComponent(getSafeNext())}`);
      const { error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: callbackUrl.toString(),
          data: {
            display_name: cleanName,
            roll_number: cleanRollNumber,
            department: cleanDepartment,
            year_of_study: yearOfStudy,
            semester,
          },
        },
      });
      if (error) {
        setFeedback({ kind: "error", text: describeEmailError(error) });
        return;
      }
      setSentEmail(cleanEmail);
      setOtpSent(true);
      setToken("");
      setCooldown(60);
      setFeedback({ kind: "success", text: "Verification code sent. After verifying your email, you'll create a password." });
    } catch {
      setFeedback({ kind: "error", text: "We couldn't reach Supabase Auth. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  async function verifySignupCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setFeedback({ kind: "error", text: "Sign-up isn't connected. Ask the app administrator to check Supabase settings." });
      return;
    }
    if (!token.trim()) {
      setFeedback({ kind: "error", text: "Enter the one-time code from your email." });
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: sentEmail,
        token: token.trim(),
        type: "email",
      });
      if (error) {
        setFeedback({ kind: "error", text: "That code is incorrect or expired. Request a fresh code and try again." });
        return;
      }
      const passwordUrl = new URL("/set-password", window.location.origin);
      passwordUrl.searchParams.set("next", getSafeNext());
      window.location.assign(passwordUrl.toString());
    } catch {
      setFeedback({ kind: "error", text: "We couldn't verify the code. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  function returnToSignupDetails() {
    setOtpSent(false);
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
          <div className="auth-story-kicker"><Sparkles size={14} /> {adminMode ? "SECURE CAMPUS OPERATIONS" : "YOUR CAMPUS, YOUR PEOPLE"}</div>
          <h1>{adminMode ? <>Admin access.<br /><span>Campus care.</span></> : <>Big campus energy.<br /><span>Better together.</span></>}</h1>
          <p>{adminMode ? "Sign in with an administrator account provisioned by your project owner. Student accounts cannot access this workspace." : "Verify your email once, set a password, and use it for future sign-ins."}</p>
          <div className="auth-benefits">
            {adminMode
              ? <><div><ShieldCheck size={17} /><span>Server-verified administrator access</span></div><div><LockKeyhole size={17} /><span>Protected campus records</span></div></>
              : <><div><UsersRound size={17} /><span>Meet your campus community</span></div><div><ShieldCheck size={17} /><span>Your privacy comes first</span></div></>}
          </div>
        </section>

        <section className="auth-card" aria-labelledby="auth-title">
          <Link href={adminMode ? "/login" : "/"} className="auth-back"><ArrowLeft size={15} /> {adminMode ? "Student sign in" : "Back to campus"}</Link>
          <div className="auth-card-heading">
            <div className="auth-icon">{otpSent ? <KeyRound size={21} /> : mode === "login" ? <LockKeyhole size={21} /> : <Mail size={21} />}</div>
            <div className="auth-step">{otpSent ? "EMAIL VERIFICATION" : adminMode ? "ADMINISTRATOR ACCESS" : "STUDENT ACCESS"}</div>
            <h2 id="auth-title">{otpSent ? "Verify your email" : adminMode ? "Admin sign in" : mode === "login" ? "Welcome back" : "Create your account"}</h2>
            <p>{otpSent
              ? <>Enter the code sent to <strong>{sentEmail}</strong>. Next, you&apos;ll create a password.</>
              : adminMode
                ? "Use your administrator email and password."
              : mode === "login"
                ? "Sign in with your email and password."
                : "Verify your student email once, then create a password."}</p>
          </div>

          {mode === "login" ? (
            <form className="auth-form" onSubmit={signIn}>
              <label className="auth-label" htmlFor="login-email">{adminMode ? "Administrator email" : "Student email"}</label>
              <input id="login-email" className="auth-input" type="email" autoComplete="email" autoCapitalize="none" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder={adminMode ? "admin@example.com" : "you@coeruniversity.ac.in"} />
              <label className="auth-label" htmlFor="login-password">Password</label>
              <input id="login-password" className="auth-input" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" />
              <Link className="auth-forgot-link" href={`/forgot-password?next=${encodeURIComponent(nextPath)}`}>Forgot password</Link>
              <button className="auth-submit" type="submit" disabled={busy}>
                {busy ? "Signing in…" : "Sign in"} <ArrowRight size={17} />
              </button>
            </form>
          ) : otpSent ? (
            <form className="auth-form" onSubmit={verifySignupCode}>
              <label className="auth-label" htmlFor="signup-otp">One-time verification code</label>
              <input id="signup-otp" className="auth-input auth-otp-input" type="text" inputMode="numeric" autoComplete="one-time-code" autoFocus required maxLength={12} value={token} onChange={(event) => setToken(event.target.value)} placeholder="Enter your email code" />
              <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Verifying…" : "Verify email"} <Check size={17} /></button>
              <button className="auth-secondary" type="button" onClick={() => void sendSignupCode()} disabled={busy || cooldown > 0}>
                {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
              </button>
              <button className="auth-text-button" type="button" onClick={returnToSignupDetails}>Change name or email</button>
            </form>
          ) : (
            <form className="auth-form" onSubmit={(event) => void sendSignupCode(event)}>
              <label className="auth-label" htmlFor="signup-name">Your name</label>
              <input id="signup-name" className="auth-input" type="text" autoComplete="name" minLength={2} maxLength={100} required value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Name shown on your profile" />
              <label className="auth-label" htmlFor="signup-email">Student email</label>
              <input id="signup-email" className="auth-input" type="email" autoComplete="email" autoCapitalize="none" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@coeruniversity.ac.in" />
              <label className="auth-label" htmlFor="signup-roll">Roll number</label>
              <input id="signup-roll" className="auth-input" type="text" autoComplete="off" minLength={1} maxLength={40} required value={rollNumber} onChange={(event) => setRollNumber(event.target.value)} placeholder="Your campus roll number" />
              <label className="auth-label" htmlFor="signup-department">Department</label>
              <input id="signup-department" className="auth-input" type="text" maxLength={100} required value={department} onChange={(event) => setDepartment(event.target.value)} placeholder="e.g. Computer Science" />
              <div className="auth-form-grid">
                <div>
                  <label className="auth-label" htmlFor="signup-year">Year of study</label>
                  <select id="signup-year" className="auth-input" required value={yearOfStudy} onChange={(event) => setYearOfStudy(event.target.value)}>
                    <option value="">Select year</option>
                    {[1, 2, 3, 4, 5].map((year) => <option value={year} key={year}>Year {year}</option>)}
                  </select>
                </div>
                <div>
                  <label className="auth-label" htmlFor="signup-semester">Semester</label>
                  <select id="signup-semester" className="auth-input" required value={semester} onChange={(event) => setSemester(event.target.value)}>
                    <option value="">Select sem</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((sem) => <option value={sem} key={sem}>Sem {sem}</option>)}
                  </select>
                </div>
              </div>
              <button className="auth-submit" type="submit" disabled={busy || cooldown > 0}>
                {busy ? "Sending code…" : cooldown > 0 ? `Try again in ${cooldown}s` : "Verify email"} <ArrowRight size={17} />
              </button>
            </form>
          )}

          {feedback && <p className={`auth-feedback ${feedback.kind}`} role={feedback.kind === "error" ? "alert" : "status"}>{feedback.text}</p>}

          {!adminMode && mode === "register" && !otpSent && <details className="auth-troubleshooting">
            <summary><CircleHelp size={15} /> Email not showing up?</summary>
            <ul>
              <li>Check Spam, Junk, and Promotions.</li>
              <li>Custom SMTP must be configured to deliver to student addresses.</li>
              <li>Wait at least 60 seconds before requesting another code.</li>
              <li>The Confirm sign up template must include <code>{"{{ .Token }}"}</code>.</li>
            </ul>
          </details>}

          {!adminMode && !otpSent && <p className="auth-mode-toggle">
            {mode === "login" ? "New to UniConnect?" : "Already have an account?"}
            <button type="button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setFeedback(null); }}>
              {mode === "login" ? "Create an account" : "Sign in"}
            </button>
          </p>}

          <div className="auth-footnote"><ShieldCheck size={14} /> {adminMode ? "Access is verified against the server-managed administrator role." : mode === "register" ? "Email OTP is used once to verify your account." : "Your password stays private and is securely managed by Supabase."}</div>
        </section>
      </div>

      <footer className="auth-footer">COER UNIVERSITY · ROORKEE <span>BUILT FOR CAMPUS LIFE</span></footer>
    </main>
  );
}
