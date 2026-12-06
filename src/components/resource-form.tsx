"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BriefcaseBusiness, HeartHandshake, Home } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { CampusHospitalBanner } from "@/components/campus-hospital-banner";
import { ListingPhotoUpload, uploadListingPhoto } from "@/components/listing-photo-upload";

type ResourceKind = "support" | "accommodation" | "market";

const config: Record<ResourceKind, { title: string; intro: string; eyebrow: string; endpoint: string; backHref: string; success: string }> = {
  support: {
    title: "Ask for support",
    intro: "Request confidential mental health & counselling support, medicines, hospital help, or career guidance. Your request goes directly to the campus admin panel and is never posted publicly.",
    eyebrow: "PRIVATE STUDENT SUPPORT",
    endpoint: "/api/support-requests",
    backHref: "/support",
    success: "Your request has been sent privately to the campus admin team. Nothing is posted publicly — an administrator or support staff member will reach out to you soon.",
  },
  accommodation: {
    title: "Submit an accommodation listing",
    intro: "Listings are reviewed before they appear publicly. Please provide accurate rent and property details.",
    eyebrow: "VERIFICATION REQUIRED",
    endpoint: "/api/accommodation-listings",
    backHref: "/accommodation",
    success: "Your listing was submitted for campus verification.",
  },
  market: {
    title: "List an item",
    intro: "Give useful student items a second life with a clear photo, price, and contact details.",
    eyebrow: "STUDENT MARKETPLACE",
    endpoint: "/api/marketplace-listings",
    backHref: "/market",
    success: "Your item is now listed on UniMarket.",
  },
};

function getErrorMessage(body: unknown): string {
  if (typeof body === "object" && body !== null && "error" in body && typeof body.error === "string") {
    return body.error;
  }
  return "Your request could not be completed. Please try again.";
}

export function ResourceForm({ kind }: { kind: ResourceKind }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submittedContact, setSubmittedContact] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const details = config[kind];
  const Icon = kind === "support" ? HeartHandshake : kind === "accommodation" ? Home : BriefcaseBusiness;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    try {
      const values = new FormData(form);
      let payload: Record<string, unknown>;

      if (kind === "support") {
        payload = {
          type: values.get("type"),
          category: values.get("category"),
          contactName: values.get("contactName"),
          contactPhone: values.get("contactPhone"),
          message: values.get("message"),
          isConfidential: true,
        };
      } else if (kind === "accommodation") {
        const deposit = String(values.get("deposit") ?? "").trim();
        payload = {
          title: values.get("title"),
          type: values.get("type"),
          rent: Number(values.get("rent")),
          ...(deposit ? { deposit: Number(deposit) } : {}),
          address: values.get("address"),
          genderPreference: values.get("genderPreference"),
          roomSharing: values.get("roomSharing"),
          roomDetails: values.get("roomDetails"),
          contactName: values.get("contactName"),
          contactPhone: values.get("contactPhone"),
          description: values.get("description"),
        };
        if (photoFile) payload.imagePath = await uploadListingPhoto(photoFile);
      } else {
        payload = {
          title: values.get("title"),
          category: values.get("category"),
          price: Number(values.get("price")),
          condition: values.get("condition"),
          contactName: values.get("contactName"),
          contactPhone: values.get("contactPhone"),
          description: values.get("description"),
        };
        if (photoFile) payload.imagePath = await uploadListingPhoto(photoFile);
      }

      const response = await fetch(details.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setError(response.status === 401
          ? "Sign in with your student account before submitting."
          : getErrorMessage(body));
        return;
      }
      setSubmittedContact(
        kind === "support"
          ? [String(values.get("contactName") ?? "").trim(), String(values.get("contactPhone") ?? "").trim()].filter(Boolean).join(" · ")
          : ""
      );
      setSubmitted(true);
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
        <Link href={details.backHref} className="text-link"><ArrowLeft size={13} /> Back to {kind === "market" ? "UniMarket" : kind === "support" ? "Student support" : "CoLiving"}</Link>
        <div className="eyebrow form-eyebrow"><Icon size={13} /> {details.eyebrow}</div>
        <h1>{details.title}</h1>
        <p className="welcome-copy">{details.intro}</p>

        {kind === "support" && <CampusHospitalBanner />}

        {submitted ? (
          <section className="panel submission-confirmation" role="status">
            <div className="eyebrow"><span className="live-dot" /> {kind === "support" ? "SENT TO ADMIN PANEL" : "SUBMITTED"}</div>
            <h2>{kind === "support" ? "Request received privately." : "Thanks for reaching out."}</h2>
            <p>{details.success}</p>
            {kind === "support" && submittedContact && (
              <p className="privacy-hint">Our team will contact you using: <strong>{submittedContact}</strong> (or your registered campus email). For urgent medical care, call the 24/7 campus hospital helpline above.</p>
            )}
            <div className="form-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => { setSubmitted(false); setSubmittedContact(""); }}
              >
                Submit another
              </button>
              <Link className="primary-button" href={details.backHref}>Return to {kind === "market" ? "UniMarket" : kind === "support" ? "Student support" : "CoLiving"} <ArrowRight size={14} /></Link>
            </div>
          </section>
        ) : (
          <form onSubmit={submit} className="module-item post-form">
            {kind === "support" && <>
              <label className="field-label">What kind of support do you need?
                <select name="type" required className="field-control" defaultValue="counselling">
                  <option value="counselling">Mental health &amp; counselling</option>
                  <option value="medicines">Medicines request</option>
                  <option value="hospital">Hospital &amp; medical help</option>
                  <option value="career">Career &amp; mentoring</option>
                </select>
              </label>
              <label className="field-label">Topic
                <input name="category" required minLength={2} maxLength={100} className="field-control" placeholder="e.g. anxiety or stress, fever medicines, hospital visit, internships" />
              </label>
              <div className="form-grid">
                <label className="field-label">Your name
                  <input name="contactName" required minLength={2} maxLength={100} className="field-control" placeholder="Name for staff follow-up" />
                </label>
                <label className="field-label">Phone / WhatsApp number
                  <input name="contactPhone" type="tel" required minLength={7} maxLength={25} className="field-control" placeholder="Number where the team can reach you" />
                </label>
              </div>
              <label className="field-label">What would you like help with?
                <textarea name="message" required minLength={10} maxLength={5000} rows={6} className="field-control" placeholder="Share what you need (mental health support, medicine names & hostel/location, hospital assistance, or career guidance)." />
              </label>
              <p className="privacy-hint">Your request is sent directly to the campus admin panel and is never posted on a public board. For urgent medical needs right away, call the 24/7 campus hospital helpline above or dial 112.</p>
            </>}
            {kind === "accommodation" && <>
              <label className="field-label">Listing title
                <input name="title" required minLength={4} maxLength={160} className="field-control" placeholder="A clear description of the room or property" />
              </label>
              <div className="form-grid">
                <label className="field-label">Property type
                  <select name="type" required className="field-control" defaultValue="room">
                    <option value="room">Room</option><option value="flat">Flat</option><option value="hostel">Hostel</option><option value="pg">PG</option>
                  </select>
                </label>
                <label className="field-label">Monthly rent (₹)
                  <input name="rent" type="number" min={0} max={10000000} step="1" required className="field-control" placeholder="e.g. 8000" />
                </label>
              </div>
              <div className="form-grid">
                <label className="field-label">For
                  <select name="genderPreference" required className="field-control" defaultValue="both">
                    <option value="girls">Girls only</option>
                    <option value="boys">Boys only</option>
                    <option value="both">Girls and boys</option>
                  </select>
                </label>
                <label className="field-label">Address / locality
                  <input name="address" required minLength={5} maxLength={250} className="field-control" placeholder="Street or area, nearby landmark, city" />
                </label>
              </div>
              <p className="privacy-hint">The address is shown to signed-in students after approval. Avoid including private access codes.</p>
              <div className="form-grid">
                <label className="field-label">Room sharing / occupancy
                  <select name="roomSharing" required className="field-control" defaultValue="double">
                    <option value="single">Single room</option>
                    <option value="double">Double sharing</option>
                    <option value="triple">Triple sharing</option>
                    <option value="quad_plus">4+ sharing</option>
                    <option value="entire">Entire flat</option>
                  </select>
                </label>
                <label className="field-label">Deposit (₹, optional)
                  <input name="deposit" type="number" min={0} max={10000000} step="1" className="field-control" placeholder="If applicable" />
                </label>
              </div>
              <label className="field-label">Room details &amp; facilities
                <input name="roomDetails" required minLength={3} maxLength={300} className="field-control" placeholder="e.g. Furnished, attached washroom, AC, Wi-Fi, study desk" />
              </label>
              <div className="form-grid">
                <label className="field-label">Contact person
                  <input name="contactName" required minLength={2} maxLength={100} className="field-control" placeholder="Owner or caretaker name" />
                </label>
                <label className="field-label">Contact number
                  <input name="contactPhone" type="tel" required minLength={7} maxLength={25} className="field-control" placeholder="Phone or WhatsApp number" />
                </label>
              </div>
              <p className="privacy-hint">Room and contact details are shown only to signed-in campus students after verification.</p>
              <ListingPhotoUpload file={photoFile} onChange={setPhotoFile} />
              <label className="field-label">Details
                <textarea name="description" maxLength={5000} rows={5} className="field-control" placeholder="Describe amenities, availability, and general location. Avoid personal contact details." />
              </label>
              <p className="privacy-hint">New listings stay hidden until campus staff verify them.</p>
            </>}
            {kind === "market" && <>
              <label className="field-label">Item name
                <input name="title" required minLength={3} maxLength={160} className="field-control" placeholder="e.g. Data Structures textbook" />
              </label>
              <div className="form-grid">
                <label className="field-label">Category
                  <input name="category" required minLength={2} maxLength={60} className="field-control" placeholder="Books, electronics, supplies…" />
                </label>
                <label className="field-label">Price (₹)
                  <input name="price" type="number" min={0} max={10000000} step="1" required className="field-control" placeholder="0 for free" />
                </label>
              </div>
              <label className="field-label">Condition
                <input name="condition" required minLength={2} maxLength={60} className="field-control" placeholder="New, good, gently used…" />
              </label>
              <div className="form-grid">
                <label className="field-label">Contact person
                  <input name="contactName" required minLength={2} maxLength={100} className="field-control" placeholder="Your name" />
                </label>
                <label className="field-label">Contact number
                  <input name="contactPhone" type="tel" required minLength={7} maxLength={25} className="field-control" placeholder="Phone or WhatsApp number" />
                </label>
              </div>
              <ListingPhotoUpload file={photoFile} onChange={setPhotoFile} />
              <label className="field-label">Description
                <textarea name="description" maxLength={3000} rows={5} className="field-control" placeholder="Add helpful item details, pickup spot, and availability." />
              </label>
              <p className="privacy-hint">Item photos, price, and contact details are visible to signed-in campus students.</p>
            </>}
            {error && <p role="alert" className="form-alert">{error} {error.startsWith("Sign in") && <Link href={`/login?next=${encodeURIComponent(typeof window === "undefined" ? "/" : window.location.pathname)}`}>Sign in <ArrowRight size={11} /></Link>}</p>}
            <div className="form-actions">
              <Link className="secondary-button" href={details.backHref}>Cancel</Link>
              <button className="primary-button" type="submit" disabled={busy}>{busy ? "Submitting…" : kind === "market" ? "List item" : kind === "accommodation" ? "Submit for review" : "Send request"} <ArrowRight size={14} /></button>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  );
}
