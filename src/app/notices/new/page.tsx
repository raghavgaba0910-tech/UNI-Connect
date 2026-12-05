import { redirect } from "next/navigation";
import { NoticeForm } from "@/components/notice-form";
import { getAuthenticatedUser, getSupabaseServerClient } from "@/lib/supabase/server";

export default async function NewNoticePage() {
  const supabase = getSupabaseServerClient();
  if (!supabase) redirect("/login?next=%2Fnotices%2Fnew");

  const user = await getAuthenticatedUser(supabase);
  if (!user) redirect("/login?next=%2Fnotices%2Fnew");
  if (!["admin", "moderator"].includes(user.role)) redirect("/");

  return <NoticeForm />;
}
