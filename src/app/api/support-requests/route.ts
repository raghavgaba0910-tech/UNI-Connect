import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/sanitize";
import { getAuthenticatedUser, getSupabaseServerClient } from "@/lib/supabase/server";

const requestInput = z.object({
  type: z.enum(["counselling", "career"]),
  category: z.string().trim().min(2).max(100),
  message: z.string().trim().min(10).max(5000),
  isConfidential: z.boolean().default(true),
});

export async function GET(request: Request) {
  const rateLimitResponse = enforceRateLimit(request, { limit: 30, windowMs: 60 * 1000, prefix: "support-get" });
  if (rateLimitResponse) return rateLimitResponse;

  const supabase = getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Service configuration error." }, { status: 503 });

  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const { data, error } = await supabase
    .from("support_requests")
    .select("id,type,category,message,status,is_confidential,created_at,updated_at")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return NextResponse.json({ error: "Unable to load your support requests." }, { status: 400 });
  return NextResponse.json({ requests: data });
}

export async function POST(request: Request) {
  const rateLimitResponse = enforceRateLimit(request, { limit: 5, windowMs: 60 * 60 * 1000, prefix: "support-post" });
  if (rateLimitResponse) return rateLimitResponse;

  const supabase = getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Service configuration error." }, { status: 503 });

  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = requestInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Check the request details and try again.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const input = parsed.data;
  const { data, error } = await supabase
    .from("support_requests")
    .insert({
      user_id: user.id,
      type: input.type,
      category: sanitizeText(input.category),
      message: sanitizeText(input.message),
      is_confidential: input.isConfidential,
    })
    .select("id,type,category,status,is_confidential,created_at")
    .single();

  if (error || !data) return NextResponse.json({ error: "Your support request could not be submitted." }, { status: 400 });
  return NextResponse.json({ request: data }, { status: 201 });
}
