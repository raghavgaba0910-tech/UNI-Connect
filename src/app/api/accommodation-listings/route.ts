import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/sanitize";
import { getAuthenticatedUser, getSupabaseServerClient } from "@/lib/supabase/server";

const listingInput = z.object({
  title: z.string().trim().min(4).max(160),
  type: z.enum(["room", "flat", "hostel", "pg"]),
  rent: z.number().finite().min(0).max(10000000),
  deposit: z.number().finite().min(0).max(10000000).optional(),
  description: z.string().trim().max(5000).default(""),
});

export async function GET(request: Request) {
  const rateLimitResponse = enforceRateLimit(request, { limit: 60, windowMs: 60 * 1000, prefix: "accommodation-get" });
  if (rateLimitResponse) return rateLimitResponse;

  const supabase = getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Service configuration error." }, { status: 503 });

  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const { data, error } = await supabase
    .from("accommodation_listings")
    .select("id,title,type,rent,deposit,description,is_verified,status,created_at")
    .eq("status", "active")
    .eq("is_verified", true)
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: "Unable to load verified accommodation listings." }, { status: 400 });
  return NextResponse.json({ listings: data });
}

export async function POST(request: Request) {
  const rateLimitResponse = enforceRateLimit(request, { limit: 5, windowMs: 60 * 60 * 1000, prefix: "accommodation-post" });
  if (rateLimitResponse) return rateLimitResponse;

  const supabase = getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Service configuration error." }, { status: 503 });

  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = listingInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Check the listing details and try again.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const input = parsed.data;
  const { data, error } = await supabase
    .from("accommodation_listings")
    .insert({
      owner_id: user.id,
      title: sanitizeText(input.title),
      type: input.type,
      rent: input.rent,
      deposit: input.deposit,
      description: sanitizeText(input.description),
    })
    .select("id,title,type,rent,deposit,description,is_verified,status,created_at")
    .single();

  if (error || !data) return NextResponse.json({ error: "Your accommodation listing could not be submitted." }, { status: 400 });
  return NextResponse.json({ listing: data }, { status: 201 });
}
