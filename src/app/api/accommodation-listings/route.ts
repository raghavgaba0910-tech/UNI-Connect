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
  genderPreference: z.enum(["girls", "boys", "both"]),
  address: z.string().trim().min(5).max(250),
  roomSharing: z.enum(["single", "double", "triple", "quad_plus", "entire"]),
  roomDetails: z.string().trim().min(3).max(300),
  contactName: z.string().trim().min(2).max(100),
  contactPhone: z
    .string()
    .trim()
    .min(7)
    .max(25)
    .regex(/^[0-9+\-\s()]{7,25}$/, "Enter a valid phone or WhatsApp number"),
  description: z.string().trim().max(5000).default(""),
  imagePath: z.string().max(100).optional(),
});

function isOwnedImagePath(path: string | undefined, userId: string): path is string {
  return Boolean(path && path.startsWith(`${userId}/`) && /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path));
}

export async function GET(request: Request) {
  const rateLimitResponse = enforceRateLimit(request, { limit: 60, windowMs: 60 * 1000, prefix: "accommodation-get" });
  if (rateLimitResponse) return rateLimitResponse;

  const supabase = getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Service configuration error." }, { status: 503 });

  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const primaryResult = await supabase
    .from("accommodation_listings")
    .select("id,title,type,rent,deposit,address,gender_preference,room_sharing,room_details,contact_name,contact_phone,description,is_verified,status,image_path,created_at")
    .eq("status", "active")
    .eq("is_verified", true)
    .order("created_at", { ascending: false });

  let data: Array<Record<string, unknown> & { image_path?: string | null }> | null = primaryResult.data;
  let error = primaryResult.error;

  if (error && (error.code === "42703" || error.message.includes("room_sharing") || error.message.includes("contact_name"))) {
    const fallbackResult = await supabase
      .from("accommodation_listings")
      .select("id,title,type,rent,deposit,address,gender_preference,description,is_verified,status,image_path,created_at")
      .eq("status", "active")
      .eq("is_verified", true)
      .order("created_at", { ascending: false });
    data = fallbackResult.data;
    error = fallbackResult.error;
  }

  if (error || !data) return NextResponse.json({ error: "Unable to load verified accommodation listings." }, { status: 400 });
  const listings = data.map((listing) => ({
    ...listing,
    image_url: listing.image_path ? supabase.storage.from("campus-listing-images").getPublicUrl(listing.image_path).data.publicUrl : null,
  }));
  return NextResponse.json({ listings });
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
  if (input.imagePath && !isOwnedImagePath(input.imagePath, user.id)) {
    return NextResponse.json({ error: "The selected image does not belong to this account." }, { status: 400 });
  }
  const { data, error } = await supabase
    .from("accommodation_listings")
    .insert({
      owner_id: user.id,
      title: sanitizeText(input.title),
      type: input.type,
      rent: input.rent,
      deposit: input.deposit,
      gender_preference: input.genderPreference,
      address: sanitizeText(input.address),
      room_sharing: input.roomSharing,
      room_details: sanitizeText(input.roomDetails),
      contact_name: sanitizeText(input.contactName),
      contact_phone: sanitizeText(input.contactPhone),
      description: sanitizeText(input.description),
      image_path: input.imagePath ?? null,
    })
    .select("id,title,type,rent,deposit,address,gender_preference,room_sharing,room_details,contact_name,contact_phone,description,is_verified,status,image_path,created_at")
    .single();

  if (error || !data) {
    const missingColumns = error?.code === "42703" || error?.message?.includes("room_sharing") || error?.message?.includes("contact_name");
    return NextResponse.json(
      {
        error: missingColumns
          ? "CoLiving room and contact columns are not in Supabase yet. Apply migration 015 first."
          : "Your accommodation listing could not be submitted.",
      },
      { status: missingColumns ? 500 : 400 }
    );
  }
  return NextResponse.json({
    listing: {
      ...data,
      image_url: data.image_path ? supabase.storage.from("campus-listing-images").getPublicUrl(data.image_path).data.publicUrl : null,
    },
  }, { status: 201 });
}
