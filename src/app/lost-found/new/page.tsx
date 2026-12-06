"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, PackageSearch } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ListingPhotoUpload, uploadListingPhoto } from "@/components/listing-photo-upload";

export default function NewLostFoundPage() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    if (!values.incidentDate) delete values.incidentDate;

    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (photoFile) values.imagePath = await uploadListingPhoto(photoFile);
      const response = await fetch("/api/lost-found", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        const errMessage = typeof result === "object" && result !== null && "error" in result && typeof result.error === "string"
          ? result.error
          : "The item could not be posted.";
        setError(response.status === 401 ? "Sign in with your student account before posting." : errMessage);
        return;
      }
      setMessage("Your item is now on the campus board.");
      setPhotoFile(null);
      form.reset();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <div className="page-content module-page">
        <Link href="/lost-found" className="text-link"><ArrowLeft size={13} /> Lost & found</Link>
        <div className="eyebrow form-eyebrow"><PackageSearch size={13} /> CAMPUS ITEM BOARD</div>
        <h1>Help an item find its person</h1>
        <p className="welcome-copy">Add item details and contact info so signed-in campus students can coordinate a quick return.</p>

        <form onSubmit={submit} className="module-item post-form">
          <div className="form-grid">
            <label className="field-label">Posting type
              <select name="type" required className="field-control" defaultValue="lost">
                <option value="lost">I lost something</option>
                <option value="found">I found something</option>
              </select>
            </label>
            <label className="field-label">Category
              <input name="category" required minLength={2} maxLength={60} className="field-control" placeholder="Books, ID card, electronics…" />
            </label>
          </div>
          <label className="field-label">Item name
            <input name="itemName" required minLength={2} maxLength={120} className="field-control" placeholder="A short, clear description" />
          </label>
          <ListingPhotoUpload file={photoFile} onChange={setPhotoFile} />
          <label className="field-label">Details
            <textarea name="description" required minLength={5} maxLength={3000} rows={4} className="field-control" placeholder="Color, identifying details, or where to collect it." />
          </label>
          <div className="form-grid">
            <label className="field-label">Campus location
              <input name="location" required minLength={2} maxLength={200} className="field-control" placeholder="Block, library, or common area" />
            </label>
            <label className="field-label">Date
              <input type="date" name="incidentDate" className="field-control" />
            </label>
          </div>
          <div className="form-grid">
            <label className="field-label">Contact person
              <input name="contactName" required minLength={2} maxLength={100} className="field-control" placeholder="Your name" />
            </label>
            <label className="field-label">Contact number
              <input name="contactPhone" type="tel" required minLength={7} maxLength={25} className="field-control" placeholder="Phone or WhatsApp number" />
            </label>
          </div>
          <p className="privacy-hint">Contact details are shown only to signed-in campus students.</p>
          {message && <p role="status" className="form-success">{message}</p>}
          {error && <p role="alert" className="form-alert">{error} {error.startsWith("Sign in") && <Link href="/login">Sign in <ArrowRight size={11} /></Link>}</p>}
          <div className="form-actions">
            <Link className="secondary-button" href="/lost-found">Cancel</Link>
            <button className="primary-button" type="submit" disabled={busy}>{busy ? "Posting…" : "Post item"} <ArrowRight size={14} /></button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
