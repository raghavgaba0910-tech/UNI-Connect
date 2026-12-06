import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getAuthenticatedUser, getSupabaseServerClient } from "@/lib/supabase/server";

const updateInput = z.discriminatedUnion("queue", [
  z.object({ queue: z.literal("complaints"), id: z.string().uuid(), status: z.enum(["submitted", "under_review", "in_progress", "resolved", "closed"]) }),
  z.object({ queue: z.literal("community"), id: z.string().uuid(), status: z.enum(["open", "in_progress", "closed", "hidden"]) }),
  z.object({ queue: z.literal("support"), id: z.string().uuid(), status: z.enum(["pending", "assigned", "in_progress", "resolved", "closed"]) }),
]);

async function getAdminClient() {
  const supabase = getSupabaseServerClient();
  if (!supabase) return { response: NextResponse.json({ error: "Service configuration error." }, { status: 503 }) };

  const user = await getAuthenticatedUser(supabase);
  if (!user) return { response: NextResponse.json({ error: "Sign in required." }, { status: 401 }) };
  if (user.role !== "admin") return { response: NextResponse.json({ error: "Administrator access required." }, { status: 403 }) };
  return { supabase, user };
}

export async function GET(request: Request) {
  const rateLimitResponse = enforceRateLimit(request, { limit: 30, windowMs: 60 * 1000, prefix: "admin-queues-get" });
  if (rateLimitResponse) return rateLimitResponse;

  const access = await getAdminClient();
  if ("response" in access) return access.response;

  const [complaints, community, support] = await Promise.all([
    access.supabase.from("complaints")
      .select("id,reference_code,category,title,description,location,incident_date,status,created_at")
      .order("created_at", { ascending: false }).limit(50),
    access.supabase.from("help_requests")
      .select("id,anonymous_alias,type,title,description,category,status,created_at")
      .order("created_at", { ascending: false }).limit(50),
    access.supabase.from("support_requests")
      .select("id,type,category,message,status,is_confidential,created_at")
      .order("created_at", { ascending: false }).limit(50),
  ]);

  if (complaints.error || community.error || support.error) {
    return NextResponse.json({ error: "Unable to load admin queues. Check database permissions and migrations." }, { status: 500 });
  }
  return NextResponse.json({
    complaints: complaints.data,
    community: community.data,
    support: support.data,
  });
}

export async function PATCH(request: Request) {
  const rateLimitResponse = enforceRateLimit(request, { limit: 30, windowMs: 60 * 1000, prefix: "admin-queues-update" });
  if (rateLimitResponse) return rateLimitResponse;

  const access = await getAdminClient();
  if ("response" in access) return access.response;

  const body = await request.json().catch(() => null);
  const parsed = updateInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose a valid queue item and status." }, { status: 400 });
  }

  const { queue, id, status } = parsed.data;
  const table = queue === "complaints" ? "complaints" : queue === "community" ? "help_requests" : "support_requests";
  const { data, error } = await access.supabase
    .from(table)
    .update({ status })
    .eq("id", id)
    .select("id,status")
    .maybeSingle();

  if (error) return NextResponse.json({ error: "The queue item could not be updated. Check database permissions and migrations." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "That queue item no longer exists or cannot be updated." }, { status: 404 });

  const { error: auditError } = await access.supabase.from("admin_audit_logs").insert({
    admin_id: access.user.id,
    action: "status_changed",
    target_type: queue,
    target_id: id,
    details: { status },
  });
  if (auditError) {
    return NextResponse.json({ error: "The status was updated, but its audit record could not be saved. Contact the database administrator." }, { status: 500 });
  }

  return NextResponse.json({ item: data });
}
