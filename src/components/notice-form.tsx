"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Megaphone } from "lucide-react";
import { AppShell } from "@/components/app-shell";

export function NoticeForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const expiresAt = String(values.get("expiresAt") ?? "").trim();

    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch("/api/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: values.get("title"),
          description: values.get("description"),
          department: values.get("department"),
          priority: values.get("priority"),
          expiresAt: expiresAt || undefined,
          publish: values.get("publish") === "on",
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        const message = typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
          ? body.error
          : "The notice could not be published.";
        setError(message);
        return;
      }
      setSuccess(values.get("publish") === "on" ? "Your notice is live on the campus board." : "Your notice was saved as a draft.");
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
        <Link href="/admin" className="text-link"><ArrowLeft size={13} /> Admin workspace</Link>
        <div className="eyebrow form-eyebrow"><Megaphone size={13} /> CAMPUS COMMUNICATIONS</div>
        <h1>Publish a campus notice</h1>
        <p className="welcome-copy">Notices are published under your authorized staff account.</p>

        {success && <p className="form-success notice-success" role="status">{success}</p>}
        <form onSubmit={submit} className="module-item post-form">
          <label className="field-label">Notice title
            <input name="title" required minLength={4} maxLength={180} className="field-control" placeholder="A clear, useful headline" />
          </label>
          <div className="form-grid">
            <label className="field-label">Department or organizer (optional)
              <input name="department" maxLength={120} className="field-control" placeholder="e.g. Examination Cell" />
            </label>
            <label className="field-label">Priority
              <select name="priority" required defaultValue="normal" className="field-control">
                <option value="normal">Normal</option>
                <option value="important">Important</option>
                <option value="urgent">Urgent</option>
              </select>
            </label>
          </div>
          <label className="field-label">Details
            <textarea name="description" required minLength={10} maxLength={10000} rows={6} className="field-control" placeholder="Include dates, locations, and any action students need to take." />
          </label>
          <label className="field-label">Optional expiry date
            <input name="expiresAt" type="date" className="field-control" />
          </label>
          <label className="publish-toggle">
            <input name="publish" type="checkbox" defaultChecked />
            <span>Publish immediately</span>
          </label>
          {error && <p role="alert" className="form-alert">{error}</p>}
          <div className="form-actions">
            <Link className="secondary-button" href="/admin">Cancel</Link>
            <button className="primary-button" type="submit" disabled={busy}>{busy ? "Saving…" : "Save notice"} <ArrowRight size={14} /></button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
