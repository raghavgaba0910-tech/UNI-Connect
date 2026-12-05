"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, CircleHelp, Filter, LoaderCircle, MapPin, Plus, Search, ShieldCheck, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";

type RecordItem = { title: string; description: string; category: string; meta: string; tag?: string };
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
    return {
      title: text(item.title, "Community post"),
      description: text(item.description),
      category: text(item.category, "Community"),
      meta: `${text(item.type, "Post")} · ${formatDate(item.created_at)}`,
      tag: Array.isArray(item.skills_needed) && item.skills_needed.length > 0
        ? `${item.skills_needed.length} SKILLS`
        : undefined,
    };
  }
  if (feed === "lost-found") {
    return {
      title: `${text(item.type, "Item") === "found" ? "Found" : "Lost"}: ${text(item.item_name, "Campus item")}`,
      description: text(item.description),
      category: text(item.type, "Item"),
      meta: `${text(item.location, "COER campus")} · ${formatDate(item.created_at)}`,
      tag: text(item.status, "ACTIVE").toUpperCase(),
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
    return {
      title: `${text(item.type, "Support").replaceAll("_", " ")} request`,
      description: text(item.message),
      category: text(item.category, "Support"),
      meta: `Submitted ${formatDate(item.created_at)}`,
      tag: text(item.status, "PENDING").replaceAll("_", " ").toUpperCase(),
    };
  }
  if (feed === "accommodation") {
    const rent = typeof item.rent === "number" ? item.rent : Number(item.rent);
    return {
      title: text(item.title, "Accommodation listing"),
      description: text(item.description, "Contact the student support desk for listing details."),
      category: text(item.type, "Accommodation"),
      meta: `₹${Number.isFinite(rent) ? rent.toLocaleString("en-IN") : "—"} / month · Verified`,
      tag: "VERIFIED",
    };
  }
  const price = typeof item.price === "number" ? item.price : Number(item.price);
  return {
    title: text(item.title, "Marketplace listing"),
    description: text(item.description),
    category: text(item.category, "For sale"),
    meta: `₹${Number.isFinite(price) ? price.toLocaleString("en-IN") : "—"} · ${text(item.condition, "Condition not listed")}`,
    tag: "AVAILABLE",
  };
}

export function CampusModule({ config }: { config: ModuleConfig }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [liveRecords, setLiveRecords] = useState<RecordItem[]>([]);
  const [loading, setLoading] = useState(Boolean(config.liveFeed));
  const [loadError, setLoadError] = useState("");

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
          : `${records.length} preview ${records.length === 1 ? "item" : "items"}`}
      </p>
      {hasActiveFilters && (
        <button className="clear-filters" type="button" onClick={() => { setQuery(""); setFilter("All"); }}>
          <X size={13} /> Clear filters
        </button>
      )}
    </div>}
    <div className="module-list">
      {loading && <div className="panel empty-state" role="status"><LoaderCircle className="loading-icon" size={19} />Loading current campus posts…</div>}
      {loadError && <div className="panel empty-state feed-error" role="alert">
        <CircleHelp size={19} style={{ display: "block", margin: "0 auto 9px" }} />
        <p>{loadError}</p>
        {loadError.startsWith("Sign in") && <Link className="text-link" href={`/login?next=${encodeURIComponent(typeof window === "undefined" ? "/" : window.location.pathname)}`}>Sign in to continue <ArrowRight size={12} /></Link>}
      </div>}
      {!loading && !loadError && records.map((record) => <article className="module-item" key={`${record.title}-${record.meta}`}>
        <div className="module-item-heading"><h3>{record.title}</h3>{record.tag && <span className="badge academic">{record.tag}</span>}</div>
        <p>{record.description}</p>
        <div className="module-meta"><CalendarDays size={13} />{record.meta}<span>·</span><MapPin size={13} />COER campus</div>
      </article>)}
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
          ? "Listings are visible to signed-in students. Buyer-seller messaging is not available yet."
          : config.liveFeed
            ? "Current posts are shown to signed-in students. Keep personal contact details private."
      : "This area is a preview; its live posting and account workflows are not enabled yet."}
      {!config.liveFeed && <Link href="/login">Sign in <ArrowRight size={10} /></Link>}
    </p>
  </div></AppShell>;
}
