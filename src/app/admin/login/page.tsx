import { redirect } from "next/navigation";
import { PasswordAuthPage } from "@/components/password-auth-page";
import { getAuthenticatedUser, getSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminLoginPage() {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const user = await getAuthenticatedUser(supabase);
    if (user?.role === "admin") redirect("/admin");
  }

  return <PasswordAuthPage nextPath="/admin" adminMode />;
}
