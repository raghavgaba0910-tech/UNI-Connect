"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, CalendarDays, GraduationCap, ShieldCheck, UserRound } from "lucide-react";

export type ProfileFormValues = {
  displayName: string;
  rollNumber: string;
  department: string;
  yearOfStudy: number | null;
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
  emailVerified,
  campusVerified,
  memberSince,
  initialProfile,
  profileError,
  activity,
  activityError,
}: Props) {
  const [values, setValues] = useState(initialProfile);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const headingName = displayName || email.split("@")[0] || "Student";

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
            ? body.error
            : "Your profile couldn't be saved. Please try again.";
        setFeedback({ kind: "error", text: message });
        return;
      }

      setFeedback({ kind: "success", text: "Your profile is up to date." });
    } catch {
      setFeedback({ kind: "error", text: "We couldn't reach the server. Check your connection and try again." });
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

  return (
    <div className="page-content profile-page">
      <div className="eyebrow"><span className="live-dot" /> YOUR CAMPUS IDENTITY</div>
      <h1>My profile</h1>
      <p className="welcome-copy">Your verified account, campus details, and activity in one place.</p>

      <section className="panel profile-hero">
        <div className="profile-avatar" aria-hidden="true">{initialsFor(displayName, email)}</div>
        <div className="profile-identity">
          <span className="profile-kicker">STUDENT ACCOUNT</span>
          <h2>{headingName}</h2>
          <p>{email}</p>
        </div>
        <div className="profile-badges">
          <span className={`profile-badge${emailVerified ? " verified" : ""}`}>
            <BadgeCheck size={14} /> {emailVerified ? "Email verified" : "Email not verified"}
          </span>
          <span className={`profile-badge${campusVerified ? " verified" : ""}`}>
            <GraduationCap size={14} /> {campusVerified ? "Campus verified" : "Campus verification pending"}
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
        <section className="panel profile-card">
          <div className="profile-card-heading">
            <div className="profile-card-icon"><UserRound size={17} /></div>
            <div><h2>Campus details</h2><p>Keep your profile information current.</p></div>
          </div>

          {profileError && <p className="form-alert" role="alert">{profileError}</p>}

          <form className="profile-form" onSubmit={saveProfile}>
            <label className="field-label">
              Verified sign-in email
              <input className="field-control" type="email" value={email} readOnly aria-readonly="true" />
            </label>
            <label className="field-label">
              Your name
              <input
                className="field-control"
                required
                minLength={2}
                maxLength={100}
                value={values.displayName}
                onChange={(event) => setValues({ ...values, displayName: event.target.value })}
                placeholder="Enter your name"
              />
            </label>
            <div className="profile-form-grid">
              <label className="field-label">
                Roll number
                <input
                  className="field-control"
                  maxLength={40}
                  value={values.rollNumber}
                  onChange={(event) => setValues({ ...values, rollNumber: event.target.value })}
                  placeholder="Your campus roll number"
                />
              </label>
              <label className="field-label">
                Year of study
                <select
                  className="field-control"
                  value={values.yearOfStudy ?? ""}
                  onChange={(event) => setValues({ ...values, yearOfStudy: event.target.value ? Number(event.target.value) : null })}
                >
                  <option value="">Select year</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((year) => <option value={year} key={year}>Year {year}</option>)}
                </select>
              </label>
            </div>
            <label className="field-label">
              Department
              <input
                className="field-control"
                maxLength={100}
                value={values.department}
                onChange={(event) => setValues({ ...values, department: event.target.value })}
                placeholder="e.g. Computer Science"
              />
            </label>
            <div className="profile-member-since"><CalendarDays size={14} /> Member since {formatDate(memberSince)}</div>
            {feedback && <p className={feedback.kind === "error" ? "form-alert" : "form-success"} role={feedback.kind === "error" ? "alert" : "status"}>{feedback.text}</p>}
            <button className="primary-button" type="submit" disabled={busy || Boolean(profileError)}>
              {busy ? "Saving profile…" : "Save profile"} <ArrowRight size={14} />
            </button>
          </form>
        </section>

        <section className="panel profile-card">
          <div className="profile-card-heading">
            <div className="profile-card-icon"><CalendarDays size={17} /></div>
            <div><h2>Recent activity</h2><p>Your posts and requests, visible only to you here.</p></div>
          </div>

          {activityError ? (
            <p className="form-alert" role="alert">{activityError}</p>
          ) : activity.items.length === 0 ? (
            <div className="profile-empty">
              <ShieldCheck size={19} />
              <p>No activity yet. Your campus posts and requests will appear here.</p>
              <Link className="text-link" href="/community/new">Start with the community <ArrowRight size={12} /></Link>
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
    </div>
  );
}
