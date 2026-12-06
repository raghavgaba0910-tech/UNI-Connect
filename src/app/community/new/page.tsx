"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, UsersRound } from "lucide-react";
import { AppShell } from "@/components/app-shell";

export default function NewCommunityPostPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const teamSize = String(values.get("teamSize") ?? "").trim();
    const skills = String(values.get("skillsNeeded") ?? "")
      .split(",")
      .map((skill) => skill.trim())
      .filter(Boolean);

    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/help-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: values.get("type"),
          title: values.get("title"),
          description: values.get("description"),
          category: values.get("category"),
          skillsNeeded: skills,
          teamSize: teamSize ? Number(teamSize) : undefined,
          techStack: [],
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
            ? body.error
            : "Your post couldn't be published. Please try again.";
        setError(response.status === 401 ? "Sign in with your student account before posting." : message);
        return;
      }
      setSubmitted(true);
      form.reset();
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <div className="page-content module-page">
        <Link href="/community" className="text-link"><ArrowLeft size={13} /> Community Connect</Link>
        <div className="eyebrow form-eyebrow"><UsersRound size={13} /> YOUR CAMPUS, TOGETHER</div>
        <h1>Start a conversation</h1>
        <p className="welcome-copy">Share a normal thought, start a casual campus chat, ask for help, or find collaborators.</p>

        {submitted ? (
          <section className="panel submission-confirmation" role="status">
            <div className="eyebrow"><span className="live-dot" /> POST PUBLISHED</div>
            <h2>Your post is on the community board.</h2>
            <p>Thanks for helping make campus a more connected place.</p>
            <Link className="primary-button" href="/community">View Community Connect <ArrowRight size={14} /></Link>
          </section>
        ) : (
          <form onSubmit={submit} className="module-item post-form">
            <label className="field-label">
              What kind of post is this?
              <select name="type" required className="field-control" defaultValue="conversation">
                <option value="conversation">Campus chat</option>
                <option value="thoughts">Thoughts &amp; ideas sharing</option>
                <option value="help">Help or study support</option>
                <option value="collaboration">A project collaborator</option>
              </select>
            </label>
            <label className="field-label">
              Category or topic
              <input name="category" required minLength={2} maxLength={60} className="field-control" placeholder="Campus life, thoughts, general chat, study group, design…" />
            </label>
            <label className="field-label">
              Title
              <input name="title" required minLength={4} maxLength={140} className="field-control" placeholder="A clear, friendly headline" />
            </label>
            <label className="field-label">
              Share with the community
              <textarea name="description" required minLength={10} maxLength={5000} rows={5} className="field-control" placeholder="What's on your mind? Start a casual chat, share a thought, or describe what help you're looking for." />
            </label>
            <div className="form-grid">
              <label className="field-label">
                Topics or skills (optional)
                <input name="skillsNeeded" maxLength={500} className="field-control" placeholder="e.g. hostel life, Python, music, photography" />
              </label>
              <label className="field-label">
                Group / team size (optional)
                <input name="teamSize" type="number" min={1} max={30} className="field-control" placeholder="If looking for a group" />
              </label>
            </div>
            <p className="privacy-hint">Posts use a campus alias. Avoid sharing phone numbers or other private details.</p>
            {error && <p role="alert" className="form-alert">{error} {error.startsWith("Sign in") && <Link href="/login?next=%2Fcommunity%2Fnew">Sign in <ArrowRight size={11} /></Link>}</p>}
            <div className="form-actions">
              <Link className="secondary-button" href="/community">Cancel</Link>
              <button className="primary-button" type="submit" disabled={busy}>{busy ? "Publishing…" : "Publish post"} <ArrowRight size={14} /></button>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  );
}
