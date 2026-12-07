import { redirect } from "next/navigation";
import { SetPasswordForm } from "@/components/set-password-form";
import { getSafeRedirectPath } from "@/lib/safe-redirect";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export default async function SetPasswordPage({ searchParams }: { searchParams?: { next?: string } }) {
  const supabase = getSupabaseServerClient();
  if (!supabase) redirect("/login?issue=setup");

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?issue=password-session");

  const defaultDestination = user.app_metadata?.role === "admin" ? "/admin" : "/profile";
  const nextPath = getSafeRedirectPath(searchParams?.next ?? defaultDestination);
  return <SetPasswordForm nextPath={nextPath} />;
}
