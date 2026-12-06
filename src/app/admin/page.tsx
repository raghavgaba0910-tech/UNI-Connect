import Link from "next/link";
import { redirect } from "next/navigation";
import { FileWarning, Megaphone, ShieldCheck, UsersRound } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AdminWorkQueues } from "@/components/admin-work-queues";
import { getAuthenticatedUser, getSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminPage() {
  const supabase = getSupabaseServerClient();

  if (!supabase) {
    redirect("/admin/login?issue=setup");
  }

  const user = await getAuthenticatedUser(supabase);

  // Strict server-side verification: unauthorized users cannot view this page
  if (!user) {
    redirect("/admin/login");
  }

  if (user.role !== "admin") {
    return (
      <AppShell>
        <div className="page-content module-page">
          <div className="eyebrow"><ShieldCheck size={13} /> ADMIN ACCESS</div>
          <h1>This account isn&apos;t an administrator.</h1>
          <p className="welcome-copy">Admin access must be provisioned by a trusted project owner. Use an authorized account or contact the UniConnect administrator.</p>
          <Link className="primary-button" href="/admin/login?issue=unauthorized">Sign in with an admin account</Link>
          <Link className="text-link" href="/">Return to campus</Link>
        </div>
      </AppShell>
    );
  }

  const [complaints, supportRequests, profiles, draftNotices, accommodation] = await Promise.all([
    supabase.from("complaints").select("id", { count: "exact", head: true }).in("status", ["submitted", "under_review", "in_progress"]),
    supabase.from("support_requests").select("id", { count: "exact", head: true }).in("status", ["pending", "assigned", "in_progress"]),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("notices").select("id", { count: "exact", head: true }).eq("is_published", false),
    supabase.from("accommodation_listings").select("id", { count: "exact", head: true }).eq("is_verified", false).eq("status", "active"),
  ]);
  const countText = (result: { count: number | null; error: { message: string } | null }) =>
    result.error ? "Unavailable" : String(result.count ?? 0);
  const hasCountError = [complaints, supportRequests, profiles, draftNotices, accommodation].some((result) => result.error);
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
          <div className="service-card">
            <div className="service-icon" style={{ background: "#e5eff0", color: "#467579" }}>
              <ShieldCheck />
            </div>
            <h3>{countText(accommodation)}</h3>
            <p>CoLiving listings awaiting review</p>
          </div>
        </div>

        <AdminWorkQueues />
      </div>
    </AppShell>
  );
}
