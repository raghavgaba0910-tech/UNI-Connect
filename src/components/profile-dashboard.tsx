"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, CalendarDays, GraduationCap, Pencil, ShieldCheck, UserRound, X } from "lucide-react";

export type ProfileFormValues = {
  rollNumber: string;
  department: string;
  yearOfStudy: number | null;
  semester: number | null;
};

export type ProfileActivity = {
  kind: string;
  title: string;
  status: string;
  createdAt: string;
};

export type ProfileActivityPayload = {
  counts: Record<string, number>;
  items: ProfileActivity[];
};

type Props = {
  email: string;
  displayName: string;
  role: string;
  emailVerified: boolean;
  campusVerified: boolean;
  memberSince: string;
  initialProfile: ProfileFormValues;
  profileError: string;
  activity: ProfileActivityPayload;
  activityError: string;
};

const activityLabels: Record<string, string> = {
  community: "Community post",
  lost_found: "Lost & found post",
  lost_found_claim: "Lost & found claim",
  safety: "Private concern",
  support: "Support request",
  accommodation: "Accommodation listing",
  marketplace: "Marketplace listing",
};

const statCards = [
  { key: "community", label: "Community posts" },
  { key: "lost_found", label: "Lost & found" },
  { key: "lost_found_claim", label: "Item claims" },
  { key: "marketplace", label: "Market listings" },
  { key: "support", label: "Support requests" },
  { key: "safety", label: "Private concerns" },
  { key: "accommodation", label: "Housing listings" },
];

function initialsFor(name: string, email: string): string {
  const source = name.trim() || email.split("@")[0] || "UC";
  return source.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function ProfileDashboard({
  email,
  displayName,
  role,
  emailVerified,
  campusVerified,
  memberSince,
  initialProfile,
  profileError,
  activity,
  activityError,
}: Props) {
  const [savedValues, setSavedValues] = useState(initialProfile);
  const [draftValues, setDraftValues] = useState(initialProfile);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [modalError, setModalError] = useState("");
  const headingName = displayName || email.split("@")[0] || "Student";
  const isAdmin = role === "admin";

  useEffect(() => {
    if (!editing) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        setEditing(false);
        setModalError("");
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [editing, busy]);

  function openEditor() {
    setDraftValues(savedValues);
    setModalError("");
    setFeedback(null);
    setEditing(true);
  }

  function closeEditor() {
    if (busy) return;
    setEditing(false);
    setModalError("");
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setModalError("");
    setFeedback(null);

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rollNumber: draftValues.rollNumber,
          department: draftValues.department,
          yearOfStudy: draftValues.yearOfStudy,
          semester: draftValues.semester,
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
            ? body.error
            : "Your profile couldn't be saved. Please try again.";
        setModalError(message);
        return;
      }

      const warning =
        typeof body === "object" && body !== null && "warning" in body && typeof body.warning === "string"
          ? body.warning
          : "";
      setSavedValues({
        rollNumber: draftValues.rollNumber.trim(),
        department: draftValues.department.trim(),
        yearOfStudy: draftValues.yearOfStudy,
        semester: draftValues.semester,
      });
      setEditing(false);
      setFeedback({
        kind: "success",
        text: warning || "Your campus details have been updated.",
      });
    } catch {
      setModalError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!email) {
    return <section className="panel profile-message" role="alert">
      <ShieldCheck size={20} />
      <h2>Account email unavailable</h2>
      <p>Sign out and sign in again with your verified student email.</p>
    </section>;
  }

  const detailItems: { label: string; value: string; muted?: boolean; mono?: boolean }[] = [
    { label: "Verified email", value: email },
    { label: "Registered name", value: displayName || "Not set", muted: !displayName },
    { label: "Roll number", value: savedValues.rollNumber || "Not added", muted: !savedValues.rollNumber, mono: Boolean(savedValues.rollNumber) },
    { label: "Department", value: savedValues.department || "Not added", muted: !savedValues.department },
    { label: "Year of study", value: savedValues.yearOfStudy ? `Year ${savedValues.yearOfStudy}` : "Not added", muted: !savedValues.yearOfStudy },
    { label: "Semester", value: savedValues.semester ? `Sem ${savedValues.semester}` : "Not added", muted: !savedValues.semester },
    { label: "Member since", value: formatDate(memberSince) },
  ];

  return (
    <div className="page-content profile-page">
      <div className="eyebrow"><span className="live-dot" /> YOUR CAMPUS IDENTITY</div>
      <h1>My profile</h1>
      <p className="welcome-copy">Your verified account, campus details, and activity in one place.</p>

      <section className="panel profile-hero">
        <div className="profile-avatar" aria-hidden="true">{initialsFor(displayName, email)}</div>
        <div className="profile-identity">
          <span className="profile-kicker">{isAdmin ? "ADMINISTRATOR ACCOUNT" : "STUDENT ACCOUNT"}</span>
          <h2>{headingName}</h2>
          <p>{email}</p>
        </div>
        <div className="profile-badges">
          <span className={`profile-badge${emailVerified ? " verified" : ""}`}>
            <BadgeCheck size={14} /> {emailVerified ? "Email verified" : "Email not verified"}
          </span>
          <span className={`profile-badge${campusVerified || isAdmin ? " verified" : ""}`}>
            <GraduationCap size={14} /> {isAdmin ? "Staff verified" : campusVerified ? "Campus verified" : "Campus verification pending"}
          </span>
        </div>
      </section>

      <section className="profile-stats" aria-label="Activity summary">
        {statCards.map(({ key, label }) => (
          <article className="panel profile-stat" key={key}>
            <span>{label}</span>
            <strong>{activity.counts[key] ?? 0}</strong>
          </article>
        ))}
      </section>

      <div className="profile-columns">
        <section className="panel profile-card profile-details-card">
          <div className="profile-card-heading profile-card-heading-split">
            <div className="profile-card-heading-main">
              <div className="profile-card-icon"><UserRound size={17} /></div>
              <div>
                <h2>Campus details</h2>
                <p>Account information saved at registration.</p>
              </div>
            </div>
            <button
              type="button"
              className="profile-edit-button"
              onClick={openEditor}
              disabled={Boolean(profileError)}
            >
              <Pencil size={13} /> Edit details
            </button>
          </div>

          {profileError && <p className="form-alert" role="alert">{profileError}</p>}
          {feedback && (
            <p className={feedback.kind === "error" ? "form-alert" : "form-success"} role={feedback.kind === "error" ? "alert" : "status"}>
              {feedback.text}
            </p>
          )}

          <dl className="profile-detail-list">
            {detailItems.map((item) => (
              <div className="profile-detail-row" key={item.label}>
                <dt>{item.label}</dt>
                <dd className={`${item.muted ? "muted" : ""}${item.mono ? " mono" : ""}`}>{item.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="panel profile-card profile-activity-card">
          <div className="profile-card-heading profile-card-heading-split">
            <div className="profile-card-heading-main">
              <div className="profile-card-icon"><CalendarDays size={17} /></div>
              <div>
                <h2>Recent activity</h2>
                <p>Your posts and requests, visible only to you here.</p>
              </div>
            </div>
            <span className="profile-activity-count">
              {activity.items.length} {activity.items.length === 1 ? "entry" : "entries"}
            </span>
          </div>

          {activityError ? (
            <p className="form-alert" role="alert">{activityError}</p>
          ) : activity.items.length === 0 ? (
            <div className="profile-empty">
              <div className="profile-empty-icon"><ShieldCheck size={22} /></div>
              <h3>No activity yet</h3>
              <p>Your community discussions, lost &amp; found posts, support requests, and listings will show up here as soon as you create them.</p>
              <div className="profile-empty-actions">
                <Link className="primary-button" href="/community/new">Start with the community <ArrowRight size={14} /></Link>
                <Link className="secondary-button" href="/lost-found/new">Post lost &amp; found</Link>
              </div>
            </div>
          ) : (
            <ol className="profile-activity-list">
              {activity.items.map((item, index) => (
                <li className="profile-activity-item" key={`${item.kind}-${item.createdAt}-${index}`}>
                  <span className="profile-activity-marker" aria-hidden="true" />
                  <div className="profile-activity-copy">
                    <div className="profile-activity-title">
                      <strong>{item.title}</strong>
                      <span className="badge academic">{item.status.replaceAll("_", " ")}</span>
                    </div>
                    <p>{activityLabels[item.kind] ?? "Campus activity"} · {formatDate(item.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {editing && (
        <div
          className="profile-modal-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeEditor();
          }}
        >
          <section className="panel profile-modal" role="dialog" aria-modal="true" aria-labelledby="edit-details-title">
            <div className="profile-modal-head">
              <div>
                <div className="eyebrow"><Pencil size={12} /> UPDATE PROFILE</div>
                <h2 id="edit-details-title">Edit campus details</h2>
                <p>Registered name and verified email stay fixed for campus identity.</p>
              </div>
              <button type="button" className="icon-button" onClick={closeEditor} aria-label="Close edit details">
                <X size={16} />
              </button>
            </div>

            <form className="profile-form" onSubmit={saveProfile}>
              <div className="profile-form-grid">
                <label className="field-label">
                  Roll number
                  <input
                    className="field-control"
                    maxLength={40}
                    value={draftValues.rollNumber}
                    onChange={(event) => setDraftValues({ ...draftValues, rollNumber: event.target.value })}
                    placeholder="Your campus roll number"
                  />
                </label>
                <label className="field-label">
                  Department
                  <input
                    className="field-control"
                    maxLength={100}
                    value={draftValues.department}
                    onChange={(event) => setDraftValues({ ...draftValues, department: event.target.value })}
                    placeholder="e.g. Computer Science"
                  />
                </label>
              </div>

              <div className="profile-form-grid">
                <label className="field-label">
                  Year of study
                  <select
                    className="field-control"
                    value={draftValues.yearOfStudy ?? ""}
                    onChange={(event) => setDraftValues({ ...draftValues, yearOfStudy: event.target.value ? Number(event.target.value) : null })}
                  >
                    <option value="">Select year</option>
                    {[1, 2, 3, 4, 5].map((year) => <option value={year} key={year}>Year {year}</option>)}
                  </select>
                </label>
                <label className="field-label">
                  Semester
                  <select
                    className="field-control"
                    value={draftValues.semester ?? ""}
                    onChange={(event) => setDraftValues({ ...draftValues, semester: event.target.value ? Number(event.target.value) : null })}
                  >
                    <option value="">Select semester</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((sem) => <option value={sem} key={sem}>Sem {sem}</option>)}
                  </select>
                </label>
              </div>

              {modalError && <p className="form-alert" role="alert">{modalError}</p>}

              <div className="profile-modal-actions">
                <button className="secondary-button" type="button" onClick={closeEditor} disabled={busy}>Cancel</button>
                <button className="primary-button" type="submit" disabled={busy}>
                  {busy ? "Saving…" : "Save changes"} <ArrowRight size={14} />
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
