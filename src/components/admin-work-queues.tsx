"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, Megaphone, RefreshCw, ShieldCheck } from "lucide-react";

type ComplaintItem = {
  id: string;
  reference_code: string;
  category: string;
  title: string;
  description: string;
  location: string | null;
  incident_date: string | null;
  status: string;
  created_at: string;
};

type CommunityItem = {
  id: string;
  anonymous_alias: string;
  type: string;
  title: string;
  description: string;
  category: string;
  status: string;
  created_at: string;
};

type SupportItem = {
  id: string;
  type: string;
  category: string;
  message: string;
  status: string;
  is_confidential: boolean;
  created_at: string;
};

type QueueData = {
  complaints: ComplaintItem[];
  community: CommunityItem[];
  support: SupportItem[];
};

type QueueName = keyof QueueData;

const statusOptions: Record<QueueName, { value: string; label: string }[]> = {
  complaints: [
    { value: "submitted", label: "Submitted" },
    { value: "under_review", label: "Under review" },
    { value: "in_progress", label: "In progress" },
    { value: "resolved", label: "Resolved" },
    { value: "closed", label: "Closed" },
  ],
  community: [
    { value: "open", label: "Open" },
    { value: "in_progress", label: "In progress" },
    { value: "closed", label: "Closed" },
    { value: "hidden", label: "Hidden" },
  ],
  support: [
    { value: "pending", label: "Pending" },
    { value: "assigned", label: "Assigned" },
    { value: "in_progress", label: "In progress" },
    { value: "resolved", label: "Resolved" },
    { value: "closed", label: "Closed" },
  ],
};

function formatStatus(status: string) {
  return status.replace(/_/g, " ");
}

function formatDate(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function AdminWorkQueues() {
  const [queues, setQueues] = useState<QueueData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyItem, setBusyItem] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadQueues = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/admin/queues", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Admin queues couldn't be loaded.");
      setQueues(result as QueueData);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Admin queues couldn't be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueues();
  }, [loadQueues]);

  async function updateStatus(event: FormEvent<HTMLFormElement>, queue: QueueName, id: string) {
    event.preventDefault();
    setError("");
    setNotice("");
    const formData = new FormData(event.currentTarget);
    const status = formData.get("status");
    if (typeof status !== "string") {
      setError("Choose a valid status.");
      return;
    }
    const itemKey = `${queue}:${id}`;
    setBusyItem(itemKey);
    try {
      const response = await fetch("/api/admin/queues", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queue, id, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The status could not be updated.");
      setNotice("Status updated and recorded.");
      await loadQueues();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "The status could not be updated.");
    } finally {
      setBusyItem("");
    }
  }

  return (
    <section className="admin-queues" aria-labelledby="admin-queues-title">
      <div className="section-head">
        <div>
          <h2 id="admin-queues-title">Actionable work queues</h2>
          <p>Review reports, moderate community posts, and manage student support requests.</p>
        </div>
        <div className="admin-queue-tools">
          <Link className="primary-button admin-notice-action" href="/notices/new"><Megaphone size={14} /> Create notice</Link>
          <button className="admin-refresh" type="button" onClick={() => void loadQueues()} disabled={loading}>
            <RefreshCw size={14} /> {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      {error && <p className="admin-queue-feedback error" role="alert"><AlertCircle size={15} />{error}</p>}
      {notice && <p className="admin-queue-feedback success" role="status"><ShieldCheck size={15} />{notice}</p>}
      {loading && !queues && <p className="admin-queue-empty">Loading secure admin queues…</p>}
      {!loading && !queues && !error && <p className="admin-queue-empty">No queue data is available.</p>}

      {queues && (
        <div className="admin-queue-columns">
          <QueueSection title="Concerns & reports" queue="complaints" items={queues.complaints} busyItem={busyItem} onUpdate={updateStatus} />
          <QueueSection title="Community moderation" queue="community" items={queues.community} busyItem={busyItem} onUpdate={updateStatus} />
          <QueueSection title="Student support" queue="support" items={queues.support} busyItem={busyItem} onUpdate={updateStatus} />
        </div>
      )}
    </section>
  );
}

function QueueSection({
  title,
  queue,
  items,
  busyItem,
  onUpdate,
}: {
  title: string;
  queue: QueueName;
  items: Array<ComplaintItem | CommunityItem | SupportItem>;
  busyItem: string;
  onUpdate: (event: FormEvent<HTMLFormElement>, queue: QueueName, id: string) => Promise<void>;
}) {
  return (
    <section className="admin-queue-section" aria-label={title}>
      <div className="admin-queue-section-heading"><h3>{title}</h3><span>{items.length}</span></div>
      {items.length === 0 && <p className="admin-queue-empty">Nothing to review right now.</p>}
      {items.map((item) => {
        const key = `${queue}:${item.id}`;
        const detail = "description" in item ? item.description : item.message;
        const label = "reference_code" in item
          ? `Ref ${item.reference_code} · ${item.category}`
          : "anonymous_alias" in item
            ? `${item.anonymous_alias} · ${item.category}`
            : `${item.type} · ${item.category}${"is_confidential" in item && item.is_confidential ? " · confidential" : ""}`;
        const titleText = "title" in item ? item.title : "Student support request";
        return (
          <article className="admin-queue-card" key={key}>
            <div className="admin-queue-card-meta"><span>{label}</span><time dateTime={item.created_at}>{formatDate(item.created_at)}</time></div>
            <h4>{titleText}</h4>
            <p className="admin-queue-description">{detail}</p>
            {"location" in item && item.location && <p className="admin-queue-location">Location: {item.location}</p>}
            <form className="admin-queue-actions" onSubmit={(event) => void onUpdate(event, queue, item.id)}>
              <label className="sr-only" htmlFor={`status-${key}`}>Status for {titleText}</label>
              <select id={`status-${key}`} name="status" defaultValue={item.status} aria-label={`Status for ${titleText}`}>
                {statusOptions[queue].map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
              </select>
              <button type="submit" disabled={busyItem === key}>{busyItem === key ? "Saving…" : "Save status"}</button>
            </form>
            <span className="admin-queue-current">Current: {formatStatus(item.status)}</span>
          </article>
        );
      })}
      {items.length === 50 && <p className="admin-queue-limit">Showing the 50 most recent items in this queue.</p>}
    </section>
  );
}
