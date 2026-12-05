"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bell, LoaderCircle } from "lucide-react";

type Notice = {
  id: string;
  title: string;
  description: string;
  department: string;
  priority: string;
  published_at: string;
};

function isNotice(value: unknown): value is Notice {
  if (typeof value !== "object" || value === null) return false;
  const notice = value as Record<string, unknown>;
  return typeof notice.id === "string"
    && typeof notice.title === "string"
    && typeof notice.description === "string"
    && typeof notice.published_at === "string";
}

export function HomeNotices() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function loadNotices() {
      try {
        const response = await fetch("/api/notices", { cache: "no-store", signal: controller.signal });
        const body: unknown = await response.json();
        if (!response.ok) {
          setError(response.status === 401
            ? "Sign in to see current campus announcements."
            : "Campus announcements are temporarily unavailable.");
          return;
        }
        const rows = typeof body === "object" && body !== null && "notices" in body
          ? body.notices
          : null;
        if (!Array.isArray(rows)) {
          setError("Campus announcements returned an unexpected response.");
          return;
        }
        setNotices(rows.filter(isNotice).slice(0, 3));
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError("We couldn't reach campus announcements. Check your connection and try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadNotices();
    return () => controller.abort();
  }, []);

  return (
    <section className="panel" aria-labelledby="notice-heading">
      <div className="panel-head"><h2 id="notice-heading">Around campus</h2><span>ANNOUNCEMENTS</span></div>
      {loading && <div className="home-feed-state" role="status"><LoaderCircle className="loading-icon" size={16} /> Loading announcements…</div>}
      {!loading && error && <div className="home-feed-state" role="status">
        <Bell size={16} />
        <span>{error}</span>
        {error.startsWith("Sign in") && <Link className="text-link" href="/login?next=%2Fnotices">Sign in <ArrowRight size={12} /></Link>}
      </div>}
      {!loading && !error && notices.length === 0 && <div className="home-feed-state">No current announcements. Check back soon.</div>}
      {!loading && !error && notices.length > 0 && <>
        <div className="notice-list">{notices.map((notice) => {
          const date = new Date(notice.published_at);
          const day = Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en", { day: "2-digit" }).format(date);
          const month = Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en", { month: "short" }).format(date).toUpperCase();
          const kind = notice.priority.toLowerCase() === "urgent" ? "urgent" : "academic";
          return <article className="notice-item" key={notice.id}>
            <div className="notice-date"><b>{day}</b><span>{month}</span></div>
            <div className="notice-info"><h3>{notice.title}</h3><p>{notice.department || "COER University"}</p></div>
            <span className={`badge ${kind}`}>{notice.priority.toUpperCase()}</span>
          </article>;
        })}</div>
        <div className="home-notice-footer"><Link className="text-link" href="/notices">All campus notices <ArrowRight size={12} /></Link></div>
      </>}
    </section>
  );
}
