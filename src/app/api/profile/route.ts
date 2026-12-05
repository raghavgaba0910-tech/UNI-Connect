import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/sanitize";
import { getAuthenticatedUser, getSupabaseServerClient } from "@/lib/supabase/server";

const profileInput = z.object({
  displayName: z.string().trim().min(2).max(100),
  rollNumber: z.string().trim().max(40).default(""),
  department: z.string().trim().max(100).default(""),
  yearOfStudy: z.number().int().min(1).max(8).nullable(),
});

export async function PATCH(request: Request) {
  const rateLimitResponse = enforceRateLimit(request, { limit: 10, windowMs: 60 * 1000, prefix: "profile-update" });
  if (rateLimitResponse) return rateLimitResponse;

  const supabase = getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Service configuration error." }, { status: 503 });

  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const body: unknown = await request.json().catch(() => null);
  const parsed = profileInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Check your profile details and try again.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const profile = {
    display_name: sanitizeText(parsed.data.displayName),
    roll_number: sanitizeText(parsed.data.rollNumber) || null,
    department: sanitizeText(parsed.data.department) || null,
    year_of_study: parsed.data.yearOfStudy,
  };
  if (profile.display_name.length < 2) {
    return NextResponse.json({ error: "Enter a name with at least 2 characters." }, { status: 400 });
  }

  const { data: existing, error: lookupError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (lookupError) {
    console.error("Profile lookup failed", lookupError);
    return NextResponse.json({ error: "We couldn't load your profile for updating." }, { status: 500 });
  }

  const result = existing
    ? await supabase.from("profiles").update(profile).eq("id", user.id)
    : await supabase.from("profiles").insert({ id: user.id, ...profile });

  if (result.error) {
    console.error("Profile update failed", result.error);
    if (result.error.code === "23505") {
      return NextResponse.json({ error: "That roll number is already linked to another profile." }, { status: 409 });
    }
    return NextResponse.json(
      { error: "Your profile couldn't be saved. Check that the latest Supabase migrations are applied." },
      { status: 500 }
    );
  }

  return NextResponse.json({ profile });
}
