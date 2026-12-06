import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/sanitize";
import { getAuthenticatedUser, getSupabaseServerClient } from "@/lib/supabase/server";

const requestInput = z.object({
  type: z.enum(["counselling", "medicines", "hospital", "career"]),
  category: z.string().trim().min(2).max(100),
  contactName: z.string().trim().min(2, "Enter your name").max(100),
  contactPhone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone or WhatsApp number")
    .max(25)
    .regex(/^[0-9+\-\s()]{7,25}$/, "Enter a valid phone or WhatsApp number"),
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
  if (!["admin", "moderator", "counselor", "mentor"].includes(user.role)) {
    return NextResponse.json({ error: "Support requests are private to the campus admin and support team." }, { status: 403 });
  }

  const primaryResult = await supabase
    .from("support_requests")
    .select("id,type,category,contact_name,contact_phone,message,status,is_confidential,created_at,updated_at")
    .order("created_at", { ascending: false })
    .limit(50);

  let data: Array<Record<string, unknown>> | null = primaryResult.data;
  let error = primaryResult.error;
  if (error && (error.code === "42703" || error.message.includes("contact_name"))) {
    const fallbackResult = await supabase
      .from("support_requests")
      .select("id,type,category,message,status,is_confidential,created_at,updated_at")
      .order("created_at", { ascending: false })
      .limit(50);
    data = fallbackResult.data;
    error = fallbackResult.error;
  }

  if (error || !data) return NextResponse.json({ error: "Unable to load support requests." }, { status: 400 });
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
      contact_name: sanitizeText(input.contactName),
      contact_phone: sanitizeText(input.contactPhone),
      message: sanitizeText(input.message),
      is_confidential: input.isConfidential,
    })
    .select("id,type,category,contact_name,contact_phone,status,is_confidential,created_at")
    .single();

  if (error || !data) {
    const missingEnumValue = error?.code === "22P02" || error?.message?.includes("support_type");
    const missingContactColumns = error?.code === "42703" || error?.message?.includes("contact_name");
    return NextResponse.json(
      {
        error: missingEnumValue
          ? "Medicine and hospital support options require migration 016 in Supabase."
          : missingContactColumns
            ? "Support contact details require migration 017 in Supabase."
            : "Your support request could not be submitted.",
      },
      { status: missingEnumValue || missingContactColumns ? 500 : 400 }
    );
  }
  return NextResponse.json({ request: data }, { status: 201 });
}
