import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, FileWarning, Megaphone, ShieldCheck, UsersRound } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { getAuthenticatedUser, getSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminPage() {
  const supabase = getSupabaseServerClient();

  if (!supabase) {
    redirect("/login");
  }

  const user = await getAuthenticatedUser(supabase);

  // Strict server-side verification: unauthorized users cannot view this page
  if (!user) {
    redirect("/login?next=/admin");
  }

  if (user.role !== "admin") {
    redirect("/");
  }

  const [complaints, supportRequests, openCommunityPosts, profiles, draftNotices] = await Promise.all([
    supabase.from("complaints").select("id", { count: "exact", head: true }).in("status", ["submitted", "under_review", "in_progress"]),
    supabase.from("support_requests").select("id", { count: "exact", head: true }).in("status", ["pending", "assigned", "in_progress"]),
    supabase.from("help_requests").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("notices").select("id", { count: "exact", head: true }).eq("is_published", false),
  ]);
  const countText = (result: { count: number | null; error: { message: string } | null }) =>
    result.error ? "Unavailable" : String(result.count ?? 0);
  const hasCountError = [complaints, supportRequests, openCommunityPosts, profiles, draftNotices].some((result) => result.error);
  const queues = [
    { title: "Review reports", detail: "Private reports and campus concerns", count: countText(complaints), countLabel: "OPEN", href: "/safety", icon: FileWarning, tint: "#ffe9e2", ink: "#bd5b43" },
    { title: "Manage notices", detail: "Draft and published campus updates", count: countText(draftNotices), countLabel: "DRAFTS", href: "/notices", icon: Megaphone, tint: "#fff1d1", ink: "#9b7326" },
    { title: "Community moderation", detail: "Open help and collaboration posts", count: countText(openCommunityPosts), countLabel: "OPEN", href: "/community", icon: UsersRound, tint: "#e5f2d7", ink: "#557637" },
  ];

  return (
    <AppShell>
      <div className="page-content module-page">
        <div className="eyebrow">
          <ShieldCheck size={13} /> SECURED ADMIN WORKSPACE
        </div>
        <h1>Good work starts with good care.</h1>
        <p className="welcome-copy">
          Authorized campus administrator session ({user.email ?? "Admin"}).
        </p>

        <div className="section-head">
          <div>
            <h2>Live overview</h2>
            <p>Live totals from campus records visible to your administrator account.</p>
          </div>
        </div>

        {hasCountError && <p className="form-alert" role="alert">Some dashboard totals could not be loaded. Unavailable figures are shown explicitly; check the database configuration and permissions.</p>}

        <div className="service-grid admin-metrics">
          <div className="service-card">
            <div className="service-icon" style={{ background: "#ffe9e2", color: "#bd5b43" }}>
              <FileWarning />
            </div>
            <h3>{countText(complaints)}</h3>
            <p>Concerns awaiting resolution</p>
          </div>
          <div className="service-card">
            <div className="service-icon" style={{ background: "#ffe9e2", color: "#bd5b43" }}>
              <ShieldCheck />
            </div>
            <h3>{countText(supportRequests)}</h3>
            <p>Open student support requests</p>
          </div>
          <div className="service-card">
            <div className="service-icon" style={{ background: "#e5eff0", color: "#467579" }}>
              <UsersRound />
            </div>
            <h3>{countText(profiles)}</h3>
            <p>Campus profiles</p>
          </div>
          <div className="service-card">
            <div className="service-icon" style={{ background: "#fff1d1", color: "#9b7326" }}>
              <Megaphone />
            </div>
            <h3>{countText(draftNotices)}</h3>
            <p>Unpublished notices</p>
          </div>
        </div>

        <div className="section-head">
          <div>
            <h2>Work queues</h2>
            <p>Open the related student-facing area to review current records.</p>
          </div>
          <Link className="primary-button admin-notice-action" href="/notices/new"><Megaphone size={14} /> Create notice</Link>
        </div>

        <div className="module-list">
          {queues.map(({ title, detail, count, countLabel, href, icon: Icon, tint, ink }) => (
            <Link className="module-item" href={href} key={title} style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div className="service-icon" style={{ background: tint, color: ink, margin: 0, flexShrink: 0 }}>
                <Icon />
              </div>
              <div style={{ flex: 1 }}>
                <h3>{title}</h3>
                <p>{detail}</p>
              </div>
              <span className="badge academic">{count} {countLabel}</span>
              <ArrowRight size={15} color="#899080" />
            </Link>
          ))}
        </div>
        <p className="module-note admin-limitation"><ShieldCheck size={12} />Notice publishing is available. Complaint review and community moderation controls are not enabled yet.</p>
      </div>
    </AppShell>
  );
}
