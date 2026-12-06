import { NextResponse } from "next/server";
import { z } from "zod";
import { getListingImagePublicUrl, isOwnedListingImagePath } from "@/lib/listing-images";
import { enforceRateLimit } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/sanitize";
import { getAuthenticatedUser, getSupabaseServerClient } from "@/lib/supabase/server";

const listingInput = z.object({
  title: z.string().trim().min(3).max(160),
  category: z.string().trim().min(2).max(60),
  price: z.number().finite().min(0).max(10000000),
  condition: z.string().trim().min(2).max(60),
  contactName: z.string().trim().min(2).max(100),
  contactPhone: z
    .string()
    .trim()
    .min(7)
    .max(25)
    .regex(/^[0-9+\-\s()]{7,25}$/, "Enter a valid phone or WhatsApp number"),
  description: z.string().trim().max(3000).default(""),
  imagePath: z.string().max(100).optional(),
});

export async function GET(request: Request) {
  const rateLimitResponse = enforceRateLimit(request, { limit: 60, windowMs: 60 * 1000, prefix: "marketplace-get" });
  if (rateLimitResponse) return rateLimitResponse;

  const supabase = getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Service configuration error." }, { status: 503 });

  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const primaryResult = await supabase
    .from("marketplace_listings")
    .select("id,title,category,price,condition,contact_name,contact_phone,description,image_path,status,is_sold,created_at")
    .eq("status", "active")
    .eq("is_sold", false)
    .order("created_at", { ascending: false });

  let data: Array<Record<string, unknown> & { image_path?: string | null }> | null = primaryResult.data;
  let error = primaryResult.error;

  if (error && (error.code === "42703" || error.message.includes("contact_name") || error.message.includes("image_path"))) {
    const fallbackResult = await supabase
      .from("marketplace_listings")
      .select("id,title,category,price,condition,description,status,is_sold,created_at")
      .eq("status", "active")
      .eq("is_sold", false)
      .order("created_at", { ascending: false });
    data = fallbackResult.data;
    error = fallbackResult.error;
  }

  if (error || !data) return NextResponse.json({ error: "Unable to load marketplace listings." }, { status: 400 });
  const listings = data.map((listing) => ({
    ...listing,
    image_url: getListingImagePublicUrl(supabase, listing.image_path),
  }));
  return NextResponse.json({ listings });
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
  if (input.imagePath && !isOwnedListingImagePath(input.imagePath, user.id)) {
    return NextResponse.json({ error: "The selected image does not belong to this account." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("marketplace_listings")
    .insert({
      seller_id: user.id,
      title: sanitizeText(input.title),
      category: sanitizeText(input.category),
      price: input.price,
      condition: sanitizeText(input.condition),
      contact_name: sanitizeText(input.contactName),
      contact_phone: sanitizeText(input.contactPhone),
      description: sanitizeText(input.description),
      image_path: input.imagePath ?? null,
    })
    .select("id,title,category,price,condition,contact_name,contact_phone,description,image_path,status,is_sold,created_at")
    .single();

  if (error || !data) {
    const missingColumns = error?.code === "42703" || error?.message?.includes("contact_name") || error?.message?.includes("image_path");
    return NextResponse.json(
      {
        error: missingColumns
          ? "UniMarket photo and contact columns are not in Supabase yet. Apply migration 016 first."
          : "Your item could not be listed.",
      },
      { status: missingColumns ? 500 : 400 }
    );
  }
  return NextResponse.json({
    listing: {
      ...data,
      image_url: getListingImagePublicUrl(supabase, data.image_path),
    },
  }, { status: 201 });
}
