import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/sanitize";
import { getAuthenticatedUser, getSupabaseServerClient } from "@/lib/supabase/server";

const postInput = z.object({
  type: z.enum(["lost", "found"]),
  itemName: z.string().trim().min(2, "Item name must be at least 2 characters").max(120, "Item name cannot exceed 120 characters"),
  category: z.string().trim().min(2, "Category must be at least 2 characters").max(60, "Category cannot exceed 60 characters"),
  description: z.string().trim().min(5, "Description must be at least 5 characters").max(3000, "Description cannot exceed 3000 characters"),
  location: z.string().trim().min(2, "Location must be at least 2 characters").max(200, "Location cannot exceed 200 characters"),
  incidentDate: z.string().date("Invalid date format").optional(),
  imagePath: z.string().max(100).optional(),
});

function isOwnedImagePath(path: string | undefined, userId: string): path is string {
  return Boolean(path && path.startsWith(`${userId}/`) && /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path));
}

export async function GET(request: Request) {
  const rateLimitResponse = enforceRateLimit(request, { limit: 60, windowMs: 60 * 1000, prefix: "lost-found-get" });
  if (rateLimitResponse) return rateLimitResponse;

  const supabase = getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Service configuration error." }, { status: 503 });

  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const { data, error } = await supabase
    .from("lost_found_posts")
    .select("id,type,item_name,category,description,location,incident_date,status,is_claimed,image_path,created_at")
    .eq("status", "active")
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: "Unable to load lost and found posts." }, { status: 400 });

  const posts = data.map((post) => ({
    ...post,
    image_url: post.image_path ? supabase.storage.from("campus-listing-images").getPublicUrl(post.image_path).data.publicUrl : null,
  }));
  return NextResponse.json({ posts });
}

export async function POST(request: Request) {
  const rateLimitResponse = enforceRateLimit(request, { limit: 10, windowMs: 60 * 1000, prefix: "lost-found-post" });
  if (rateLimitResponse) return rateLimitResponse;

  const supabase = getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Service configuration error." }, { status: 503 });

  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = postInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Check the item details and try again.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const input = parsed.data;
  if (input.imagePath && !isOwnedImagePath(input.imagePath, user.id)) {
    return NextResponse.json({ error: "The selected image does not belong to this account." }, { status: 400 });
  }

  // Sanitize fields against XSS
  const cleanItemName = sanitizeText(input.itemName);
  const cleanCategory = sanitizeText(input.category);
  const cleanDescription = sanitizeText(input.description);
  const cleanLocation = sanitizeText(input.location);

  const { data, error } = await supabase
    .from("lost_found_posts")
    .insert({
      user_id: user.id,
      type: input.type,
      item_name: cleanItemName,
      category: cleanCategory,
      description: cleanDescription,
      location: cleanLocation,
      incident_date: input.incidentDate,
      image_path: input.imagePath ?? null,
    })
    .select("id,type,item_name,category,location,incident_date,status,image_path,created_at")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "The item could not be posted." }, { status: 400 });
  }

  return NextResponse.json({
    post: {
      ...data,
      image_url: data.image_path ? supabase.storage.from("campus-listing-images").getPublicUrl(data.image_path).data.publicUrl : null,
    },
  }, { status: 201 });
}
