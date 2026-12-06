"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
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
  contact_name?: string;
  contact_phone?: string;
  message: string;
  status: string;
  is_confidential: boolean;
  created_at: string;
};

type AccommodationItem = {
  id: string;
  title: string;
  type: string;
  rent: number;
  deposit: number | null;
  address: string;
  gender_preference: "girls" | "boys" | "both";
  room_sharing?: string;
  room_details?: string;
  contact_name?: string;
  contact_phone?: string;
  description: string;
  image_url: string | null;
  status: string;
  created_at: string;
};

const communityTypeLabels: Record<string, string> = {
  conversation: "Campus chat",
  thoughts: "Thoughts & ideas",
  help: "Study & help",
  collaboration: "Collaboration",
};

const roomSharingLabels: Record<string, string> = {
  single: "Single room",
  double: "Double sharing",
  triple: "Triple sharing",
  quad_plus: "4+ sharing",
  entire: "Entire flat",
};

const supportTypeLabels: Record<string, string> = {
  counselling: "Mental health & counselling",
  medicines: "Medicines request",
  hospital: "Hospital & medical help",
  career: "Career & mentoring",
};

type QueueData = {
  complaints: ComplaintItem[];
  community: CommunityItem[];
  support: SupportItem[];
  accommodation: AccommodationItem[];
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
  accommodation: [
    { value: "approve", label: "Approve" },
    { value: "reject", label: "Reject" },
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
          <p>Review reports, moderate community posts, manage support requests, and verify CoLiving listings.</p>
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
          <QueueSection title="CoLiving approvals" queue="accommodation" items={queues.accommodation} busyItem={busyItem} onUpdate={updateStatus} />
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
  items: Array<ComplaintItem | CommunityItem | SupportItem | AccommodationItem>;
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
            ? `${item.anonymous_alias} · ${communityTypeLabels[item.type] ?? item.type} · ${item.category}`
            : "gender_preference" in item
              ? `${item.type} · ${item.gender_preference === "both" ? "Girls & boys" : `${item.gender_preference} only`}`
              : `${supportTypeLabels[item.type] ?? item.type} · ${item.category}${"is_confidential" in item && item.is_confidential ? " · confidential" : ""}`;
        const titleText = "title" in item ? item.title : "Student support request";
        const accommodation = "gender_preference" in item ? item : null;
        const supportItem = "is_confidential" in item ? item : null;
        return (
          <article className="admin-queue-card" key={key}>
            <div className="admin-queue-card-meta"><span>{label}</span><time dateTime={item.created_at}>{formatDate(item.created_at)}</time></div>
            {accommodation?.image_url && <Image className="admin-queue-image" src={accommodation.image_url} alt="" width={600} height={360} unoptimized />}
            <h4>{titleText}</h4>
            <p className="admin-queue-description">{detail}</p>
            {supportItem && (supportItem.contact_name || supportItem.contact_phone) && (
              <p className="admin-queue-location">
                Contact: {[supportItem.contact_name, supportItem.contact_phone].filter(Boolean).join(" · ")}
              </p>
            )}
            {accommodation && <>
              <p className="admin-queue-location">Address: {accommodation.address}</p>
              <p className="admin-queue-location">Rent: ₹{accommodation.rent.toLocaleString("en-IN")}{accommodation.deposit ? ` · Deposit: ₹${accommodation.deposit.toLocaleString("en-IN")}` : ""}</p>
              {(accommodation.room_sharing || accommodation.room_details) && (
                <p className="admin-queue-location">
                  Room: {[accommodation.room_sharing ? roomSharingLabels[accommodation.room_sharing] ?? accommodation.room_sharing : "", accommodation.room_details].filter(Boolean).join(" · ")}
                </p>
              )}
              {(accommodation.contact_name || accommodation.contact_phone) && (
                <p className="admin-queue-location">
                  Contact: {[accommodation.contact_name, accommodation.contact_phone].filter(Boolean).join(" · ")}
                </p>
              )}
            </>}
            {"location" in item && item.location && <p className="admin-queue-location">Location: {item.location}</p>}
            {accommodation ? (
              <div className="admin-queue-actions">
                <form onSubmit={(event) => void onUpdate(event, queue, item.id)}>
                  <input type="hidden" name="status" value="approve" />
                  <button type="submit" disabled={busyItem === key}>{busyItem === key ? "Saving…" : "Approve listing"}</button>
                </form>
                <form onSubmit={(event) => void onUpdate(event, queue, item.id)}>
                  <input type="hidden" name="status" value="reject" />
                  <button type="submit" disabled={busyItem === key}>Reject</button>
                </form>
              </div>
            ) : (
              <form className="admin-queue-actions" onSubmit={(event) => void onUpdate(event, queue, item.id)}>
                <label className="sr-only" htmlFor={`status-${key}`}>Status for {titleText}</label>
                <select id={`status-${key}`} name="status" defaultValue={item.status} aria-label={`Status for ${titleText}`}>
                  {statusOptions[queue].map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
                </select>
                <button type="submit" disabled={busyItem === key}>{busyItem === key ? "Saving…" : "Save status"}</button>
              </form>
            )}
            {!accommodation && <span className="admin-queue-current">Current: {formatStatus(item.status)}</span>}
          </article>
        );
      })}
      {items.length === 50 && <p className="admin-queue-limit">Showing the 50 most recent items in this queue.</p>}
    </section>
  );
}
