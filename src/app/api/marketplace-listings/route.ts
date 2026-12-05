import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/sanitize";
import { getAuthenticatedUser, getSupabaseServerClient } from "@/lib/supabase/server";

const listingInput = z.object({
  title: z.string().trim().min(3).max(160),
  category: z.string().trim().min(2).max(60),
  price: z.number().finite().min(0).max(10000000),
  condition: z.string().trim().min(2).max(60),
  description: z.string().trim().max(3000).default(""),
});

export async function GET(request: Request) {
  const rateLimitResponse = enforceRateLimit(request, { limit: 60, windowMs: 60 * 1000, prefix: "marketplace-get" });
  if (rateLimitResponse) return rateLimitResponse;

  const supabase = getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Service configuration error." }, { status: 503 });

  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const { data, error } = await supabase
    .from("marketplace_listings")
    .select("id,title,category,price,condition,description,status,is_sold,created_at")
    .eq("status", "active")
    .eq("is_sold", false)
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: "Unable to load marketplace listings." }, { status: 400 });
  return NextResponse.json({ listings: data });
}

export async function POST(request: Request) {
  const rateLimitResponse = enforceRateLimit(request, { limit: 10, windowMs: 60 * 60 * 1000, prefix: "marketplace-post" });
  if (rateLimitResponse) return rateLimitResponse;

  const supabase = getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Service configuration error." }, { status: 503 });

  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = listingInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Check the item details and try again.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const input = parsed.data;
  const { data, error } = await supabase
    .from("marketplace_listings")
    .insert({
      seller_id: user.id,
      title: sanitizeText(input.title),
      category: sanitizeText(input.category),
      price: input.price,
      condition: sanitizeText(input.condition),
      description: sanitizeText(input.description),
    })
    .select("id,title,category,price,condition,description,status,is_sold,created_at")
    .single();

  if (error || !data) return NextResponse.json({ error: "Your item could not be listed." }, { status: 400 });
  return NextResponse.json({ listing: data }, { status: 201 });
}
