import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/sanitize";
import { getAuthenticatedUser, getSupabaseServerClient } from "@/lib/supabase/server";

const noticeInput = z.object({
  title: z.string().trim().min(4).max(180),
  description: z.string().trim().min(10).max(10000),
  department: z.string().trim().max(120).optional(),
  priority: z.enum(["normal", "important", "urgent"]),
  categoryId: z.string().uuid().optional(),
  expiresAt: z.string().date().optional(),
  publish: z.boolean().default(true),
});

export async function GET(request: Request) {
  const rateLimitResponse = enforceRateLimit(request, { limit: 60, windowMs: 60 * 1000, prefix: "notices-get" });
  if (rateLimitResponse) return rateLimitResponse;

  const supabase = getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Service configuration error." }, { status: 503 });

  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const { data, error } = await supabase
    .from("notices")
    .select("id,category_id,title,description,department,priority,published_at,expires_at,target_batch")
    .eq("is_published", true)
    .order("published_at", { ascending: false });

  if (error) return NextResponse.json({ error: "Unable to load notices." }, { status: 400 });

  return NextResponse.json({ notices: data });
}

export async function POST(request: Request) {
  const rateLimitResponse = enforceRateLimit(request, { limit: 10, windowMs: 60 * 60 * 1000, prefix: "notice-post" });
  if (rateLimitResponse) return rateLimitResponse;

  const supabase = getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Service configuration error." }, { status: 503 });

  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!["admin", "moderator"].includes(user.role)) {
    return NextResponse.json({ error: "Only authorized campus staff can publish notices." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = noticeInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Check the notice details and try again.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const input = parsed.data;
  const { data, error } = await supabase
    .from("notices")
    .insert({
      published_by: user.id,
      category_id: input.categoryId,
      title: sanitizeText(input.title),
      description: sanitizeText(input.description),
      department: input.department ? sanitizeText(input.department) : null,
      priority: input.priority,
      is_published: input.publish,
      published_at: input.publish ? new Date().toISOString() : null,
      expires_at: input.expiresAt ?? null,
    })
    .select("id,title,department,priority,is_published,published_at,expires_at")
    .single();

  if (error || !data) return NextResponse.json({ error: "The notice could not be saved." }, { status: 400 });
  return NextResponse.json({ notice: data }, { status: 201 });
}
