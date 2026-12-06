"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, CalendarDays, ChevronDown, ChevronUp, CircleHelp, Filter, LoaderCircle, MapPin, Plus, Search, ShieldCheck, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { CampusHospitalBanner } from "@/components/campus-hospital-banner";

type RecordItem = {
  title: string;
  description: string;
  category: string;
  meta: string;
  tag?: string;
  imageUrl?: string;
  extraDetails?: { label: string; value: string }[];
};
type ApiRecord = Record<string, unknown>;
type LiveFeed = "community" | "lost-found" | "notices" | "support" | "accommodation" | "market";
type ModuleConfig = {
  title: string;
  intro: string;
  eyebrow: string;
  action: string;
  search: string;
  records: readonly RecordItem[];
  signedInRequired?: boolean;
  actionHref?: string;
  liveFeed?: LiveFeed;
  actionEnabled?: boolean;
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
  medicines: "Medicines",
  hospital: "Hospital & medical help",
  career: "Career & mentoring",
};

function isApiRecord(value: unknown): value is ApiRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function formatDate(value: unknown): string {
  if (typeof value !== "string") return "Recently";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Recently"
    : new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(date);
}

function mapFeed(feed: LiveFeed, item: ApiRecord): RecordItem {
  if (feed === "community") {
    const postType = text(item.type, "conversation");
    return {
      title: text(item.title, "Community post"),
      description: text(item.description),
      category: text(item.category, "Community"),
      meta: `${communityTypeLabels[postType] ?? postType} · ${formatDate(item.created_at)}`,
      tag: Array.isArray(item.skills_needed) && item.skills_needed.length > 0
        ? `${item.skills_needed.length} TOPICS`
        : communityTypeLabels[postType]?.toUpperCase(),
    };
  }
  if (feed === "lost-found") {
    const contactSummary = [text(item.contact_name), text(item.contact_phone)].filter(Boolean).join(" · ");
    return {
      title: `${text(item.type, "Item") === "found" ? "Found" : "Lost"}: ${text(item.item_name, "Campus item")}`,
      description: text(item.description),
      category: text(item.type, "Item"),
      meta: `${text(item.location, "COER campus")} · ${formatDate(item.created_at)}`,
      tag: text(item.status, "ACTIVE").toUpperCase(),
      imageUrl: text(item.image_url) || undefined,
      extraDetails: contactSummary ? [{ label: "Contact", value: contactSummary }] : undefined,
    };
  }
  if (feed === "notices") {
    return {
      title: text(item.title, "Campus notice"),
      description: text(item.description),
      category: text(item.department, "Updates"),
      meta: `${text(item.priority, "Notice")} · ${formatDate(item.published_at)}`,
      tag: text(item.priority, "NOTICE").toUpperCase(),
    };
  }
  if (feed === "support") {
    const supportType = text(item.type, "counselling");
    return {
      title: `${supportTypeLabels[supportType] ?? supportType.replaceAll("_", " ")} request`,
      description: text(item.message),
      category: text(item.category, "Support"),
      meta: `Submitted ${formatDate(item.created_at)}`,
      tag: text(item.status, "PENDING").replaceAll("_", " ").toUpperCase(),
    };
  }
  if (feed === "accommodation") {
    const rent = typeof item.rent === "number" ? item.rent : Number(item.rent);
    const deposit = typeof item.deposit === "number" ? item.deposit : Number(item.deposit);
    const genderPreference = text(item.gender_preference, "both");
    const genderLabel = genderPreference === "girls" ? "Girls only" : genderPreference === "boys" ? "Boys only" : "Girls & boys";
    const roomSharing = roomSharingLabels[text(item.room_sharing)] ?? "";
    const roomDetails = text(item.room_details);
    const contactName = text(item.contact_name);
    const contactPhone = text(item.contact_phone);
    const details = [
      `₹${Number.isFinite(rent) ? rent.toLocaleString("en-IN") : "—"} / month`,
      Number.isFinite(deposit) && deposit > 0 ? `Deposit ₹${deposit.toLocaleString("en-IN")}` : "",
      text(item.address),
      genderLabel,
    ].filter(Boolean);
    const extraDetails: { label: string; value: string }[] = [];
    const roomSummary = [roomSharing, roomDetails].filter(Boolean).join(" · ");
    if (roomSummary) extraDetails.push({ label: "Room", value: roomSummary });
    const contactSummary = [contactName, contactPhone].filter(Boolean).join(" · ");
    if (contactSummary) extraDetails.push({ label: "Contact", value: contactSummary });
    return {
      title: text(item.title, "Accommodation listing"),
      description: text(item.description, "Contact the listing host for availability and visit timings."),
      category: text(item.type, "Accommodation"),
      meta: `${details.join(" · ")} · Verified`,
      tag: "VERIFIED",
      imageUrl: text(item.image_url) || undefined,
      extraDetails,
    };
  }
  const price = typeof item.price === "number" ? item.price : Number(item.price);
  const formattedPrice = Number.isFinite(price) ? `₹${price.toLocaleString("en-IN")}` : "—";
  const contactSummary = [text(item.contact_name), text(item.contact_phone)].filter(Boolean).join(" · ");
  const marketDetails: { label: string; value: string }[] = [{ label: "Price", value: formattedPrice }];
  if (contactSummary) marketDetails.push({ label: "Contact", value: contactSummary });
  return {
    title: text(item.title, "Marketplace listing"),
    description: text(item.description),
    category: text(item.category, "For sale"),
    meta: `${formattedPrice} · ${text(item.condition, "Condition not listed")}`,
    tag: "AVAILABLE",
    imageUrl: text(item.image_url) || undefined,
    extraDetails: marketDetails,
  };
}

export function CampusModule({ config }: { config: ModuleConfig }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [liveRecords, setLiveRecords] = useState<RecordItem[]>([]);
  const [loading, setLoading] = useState(Boolean(config.liveFeed));
  const [loadError, setLoadError] = useState("");
  const [expandedRecord, setExpandedRecord] = useState<string | null>(null);

  useEffect(() => {
    const configuredFeed = config.liveFeed;
    if (configuredFeed === undefined) return;
    const feed: LiveFeed = configuredFeed;
    const controller = new AbortController();

    async function loadFeed() {
      setLoading(true);
      setLoadError("");
      try {
        const apiPath = {
          community: "help-requests",
          "lost-found": "lost-found",
          notices: "notices",
          support: "support-requests",
          accommodation: "accommodation-listings",
          market: "marketplace-listings",
        }[feed];
        const response = await fetch(`/api/${apiPath}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const body: unknown = await response.json();
        if (!response.ok) {
          const errorMessage =
            typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
              ? body.error
              : "We couldn't load this campus feed.";
          setLoadError(response.status === 401
            ? "Sign in with your student account to see current posts."
            : errorMessage);
          return;
        }

        const key = feed === "community" || feed === "support"
          ? "requests"
          : feed === "lost-found"
            ? "posts"
            : feed === "notices"
              ? "notices"
              : "listings";
        const rows = isApiRecord(body) && key in body
          ? body[key]
          : null;
        if (!Array.isArray(rows)) {
          setLoadError("The campus feed returned an unexpected response. Please try again later.");
          return;
        }
        setLiveRecords(rows.filter(isApiRecord).map((item) => mapFeed(feed, item)));
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError("We couldn't reach the campus feed. Check your connection and try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadFeed();
    return () => controller.abort();
  }, [config.liveFeed]);

  const sourceRecords = config.liveFeed ? liveRecords : config.records;
  const normalizedQuery = query.trim().toLowerCase();
  const categories = ["All", ...Array.from(new Set(sourceRecords.map((record) => record.category)))];
  const records = useMemo(() => sourceRecords.filter((record) => {
    const searchText = `${record.title} ${record.description} ${record.category} ${record.meta} ${record.tag ?? ""}`.toLowerCase();
    const matchesText = searchText.includes(normalizedQuery);
    return matchesText && (filter === "All" || record.category === filter);
  }), [sourceRecords, filter, normalizedQuery]);
  const hasActiveFilters = normalizedQuery.length > 0 || filter !== "All";

  return <AppShell><div className="page-content module-page">
    <div className="eyebrow"><span className="live-dot" /> {config.eyebrow}</div>
    <h1>{config.title}</h1><p className="welcome-copy">{config.intro}</p>
    {config.liveFeed === "support" && <CampusHospitalBanner />}
    <div className="module-toolbar">
      <label className="search-box">
        <Search size={16} aria-hidden="true" />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={config.search} aria-label={config.search} />
      </label>
      <div className="module-toolbar-actions">
        <label className="filter-button">
          <Filter size={14} aria-hidden="true" />
          <select aria-label="Filter category" value={filter} onChange={(event) => setFilter(event.target.value)}>
            {categories.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        {config.actionEnabled !== false && (
          <Link className="primary-button" style={{ marginTop: 0 }} href={config.actionHref ?? "/login?next=new-post"}><Plus size={15} />{config.action}</Link>
        )}
      </div>
    </div>
    {!loading && !loadError && <div className="module-results">
      <p className="module-result-count" aria-live="polite">
        {config.liveFeed
          ? `${records.length} current ${records.length === 1 ? "post" : "posts"}`
          : `${records.length} safety ${records.length === 1 ? "resource" : "resources"}`}
      </p>
      {hasActiveFilters && (
        <button className="clear-filters" type="button" onClick={() => { setQuery(""); setFilter("All"); }}>
          <X size={13} /> Clear filters
        </button>
      )}
    </div>}
    <div className={`module-list${config.liveFeed === "notices" ? " module-list-notices" : ""}`}>
      {loading && <div className="panel empty-state" role="status"><LoaderCircle className="loading-icon" size={19} />Loading current campus posts…</div>}
      {loadError && <div className="panel empty-state feed-error" role="alert">
        <CircleHelp size={19} style={{ display: "block", margin: "0 auto 9px" }} />
        <p>{loadError}</p>
        {loadError.startsWith("Sign in") && <Link className="text-link" href={`/login?next=${encodeURIComponent(typeof window === "undefined" ? "/" : window.location.pathname)}`}>Sign in to continue <ArrowRight size={12} /></Link>}
      </div>}
      {!loading && !loadError && records.map((record) => {
        const recordKey = `${record.title}-${record.meta}`;
        const expanded = expandedRecord === recordKey;
        const noticePriority = record.tag?.toLowerCase() ?? "normal";
        return <article className={`module-item campus-post-card${config.liveFeed === "notices" ? " notice-board-card" : ""}`} key={recordKey}>
          {record.imageUrl && <Image className="campus-post-image" src={record.imageUrl} alt={record.title} width={900} height={520} unoptimized />}
          <div className="campus-post-body">
            <div className="campus-post-kicker">
              <span>{record.category}</span>
              {record.tag && <span className={`badge ${noticePriority === "urgent" ? "urgent" : noticePriority === "important" ? "important" : "academic"}`}>{record.tag}</span>}
            </div>
            <h3>{record.title}</h3>
            <p className={`campus-post-description${expanded ? " expanded" : ""}`}>{record.description}</p>
            {record.description.length > 180 && <button className="post-expand-button" type="button" aria-expanded={expanded} onClick={() => setExpandedRecord(expanded ? null : recordKey)}>
              {expanded ? "Show less" : config.liveFeed === "notices" ? "Read full notice" : "Read more"}
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>}
            {record.extraDetails && record.extraDetails.length > 0 && (
              <dl className="campus-post-details">
                {record.extraDetails.map((detail) => (
                  <div key={detail.label}>
                    <dt>{detail.label}</dt>
                    <dd>{detail.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="module-meta"><CalendarDays size={13} />{record.meta}{config.liveFeed === "community" || config.liveFeed === "lost-found" ? <><span>·</span><MapPin size={13} />COER campus</> : null}</div>
          </div>
        </article>;
      })}
      {!loading && !loadError && records.length === 0 && <div className="panel empty-state"><CircleHelp size={19} style={{ display: "block", margin: "0 auto 9px" }} />{config.liveFeed
        ? config.liveFeed === "accommodation"
          ? "No verified listings are available just yet."
          : config.liveFeed === "support"
            ? "You haven't sent a support request yet."
            : config.liveFeed === "market"
              ? "No items are listed right now."
              : "No current posts yet. Start the conversation."
        : "No matches yet. Try a different search or category."}</div>}
    </div>
    <p className="module-note"><ShieldCheck size={12} />{config.liveFeed === "support"
      ? "Support requests are visible only to you and authorized campus support staff."
      : config.liveFeed === "accommodation"
        ? "Only verified listings are shown. New listings need campus review before appearing here."
        : config.liveFeed === "market"
          ? "Item photos, price, and contact details are visible to signed-in campus students."
          : config.liveFeed
            ? "Current posts are shown to signed-in students. Keep personal contact details private."
      : "This area is a preview; its live posting and account workflows are not enabled yet."}
      {!config.liveFeed && <Link href="/login">Sign in <ArrowRight size={10} /></Link>}
    </p>
  </div></AppShell>;
}
