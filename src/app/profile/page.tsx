import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ProfileDashboard, type ProfileActivityPayload, type ProfileFormValues } from "@/components/profile-dashboard";
import { getSupabaseServerClient } from "@/lib/supabase/server";

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseActivity(value: unknown): ProfileActivityPayload | null {
  if (!isRecord(value) || !isRecord(value.counts) || !Array.isArray(value.items)) return null;

  const counts: Record<string, number> = {};
  for (const [key, count] of Object.entries(value.counts)) {
    if (typeof count === "number" && Number.isFinite(count)) counts[key] = count;
  }

  const items = value.items.flatMap((item) => {
    if (!isRecord(item)
      || typeof item.kind !== "string"
      || typeof item.title !== "string"
      || typeof item.status !== "string"
      || typeof item.createdAt !== "string") {
      return [];
    }
    return [{ kind: item.kind, title: item.title, status: item.status, createdAt: item.createdAt }];
  });

  return { counts, items };
}

function metadataString(metadata: unknown, key: string): string {
  if (!isRecord(metadata)) return "";
  const value = metadata[key];
  return typeof value === "string" ? value.trim() : "";
}

function metadataInt(metadata: unknown, key: string, min: number, max: number): number | null {
  if (!isRecord(metadata)) return null;
  const raw = metadata[key];
  const parsed = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() ? Number(raw.trim()) : NaN;
  return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

function userRole(metadata: unknown): string {
  if (!isRecord(metadata) || typeof metadata.role !== "string") return "student";
  return metadata.role;
}

function GuestProfile() {
  return (
    <div className="page-content profile-page">
      <div className="eyebrow"><span className="live-dot" /> YOUR CAMPUS IDENTITY</div>
      <h1>My profile</h1>
      <p className="welcome-copy">Sign in to see your verified account, campus details, and activity.</p>
      <section className="panel profile-message">
        <ShieldCheck size={22} />
        <h2>Your profile is private</h2>
        <p>Sign in with the email you verified to view or update your campus profile.</p>
        <Link className="primary-button" href="/login?next=%2Fprofile">Sign in to continue <ArrowRight size={14} /></Link>
      </section>
    </div>
  );
}

export default async function ProfilePage() {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return <AppShell><GuestProfile /></AppShell>;
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return <AppShell><GuestProfile /></AppShell>;
  }

  const [profileQueryResult, { data: activityData, error: activityQueryError }] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name,roll_number,department,year_of_study,semester,is_verified,created_at")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.rpc("get_my_profile_activity"),
  ]);

  let profile: {
    display_name: string | null;
    roll_number: string | null;
    department: string | null;
    year_of_study: number | null;
    semester?: number | null;
    is_verified: boolean | null;
    created_at: string;
  } | null = profileQueryResult.data;
  let profileQueryError = profileQueryResult.error;

  if (profileQueryError && (profileQueryError.code === "42703" || profileQueryError.message.includes("semester"))) {
    const fallback = await supabase
      .from("profiles")
      .select("display_name,roll_number,department,year_of_study,is_verified,created_at")
      .eq("id", user.id)
      .maybeSingle();
    profile = fallback.data;
    profileQueryError = fallback.error;
  }

  const profileError = profileQueryError
    ? "Campus details couldn't load. Check that the profile database migrations are applied."
    : "";
  const parsedActivity = parseActivity(activityData);
  const activityError = activityQueryError || !parsedActivity
    ? "Activity history couldn't load. Apply supabase/migrations/008_profile_activity.sql in Supabase, then reload."
    : "";
  const metadataDisplayName = metadataString(user.user_metadata, "display_name");
  const displayName = profile?.display_name?.trim() || metadataDisplayName;
  const rawYear = profile?.year_of_study ?? metadataInt(user.user_metadata, "year_of_study", 1, 5);
  const initialProfile: ProfileFormValues = {
    rollNumber: profile?.roll_number ?? metadataString(user.user_metadata, "roll_number"),
    department: profile?.department ?? metadataString(user.user_metadata, "department"),
    yearOfStudy: rawYear !== null && rawYear >= 1 && rawYear <= 5 ? rawYear : null,
    semester: profile?.semester ?? metadataInt(user.user_metadata, "semester", 1, 10),
  };

  return (
    <AppShell>
      <ProfileDashboard
        email={user.email ?? ""}
        displayName={displayName}
        role={userRole(user.app_metadata)}
        emailVerified={Boolean(user.email_confirmed_at)}
        campusVerified={profile?.is_verified === true}
        memberSince={user.created_at}
        initialProfile={initialProfile}
        profileError={profileError}
        activity={parsedActivity ?? { counts: {}, items: [] }}
        activityError={activityError}
      />
    </AppShell>
  );
}
