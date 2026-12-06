import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/sanitize";
import { getAuthenticatedUser, getSupabaseServerClient } from "@/lib/supabase/server";

const profileInput = z.object({
  rollNumber: z.string().trim().max(40).default(""),
  department: z.string().trim().max(100).default(""),
  yearOfStudy: z.number().int().min(1).max(5).nullable(),
  semester: z.number().int().min(1).max(10).nullable().optional().default(null),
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
    roll_number: sanitizeText(parsed.data.rollNumber) || null,
    department: sanitizeText(parsed.data.department) || null,
    year_of_study: parsed.data.yearOfStudy,
    semester: parsed.data.semester,
  };

  const { data: existing, error: lookupError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (lookupError) {
    console.error("Profile lookup failed", lookupError);
    return NextResponse.json({ error: "We couldn't load your profile for updating." }, { status: 500 });
  }

  if (!existing) {
    return NextResponse.json({ error: "Your registration profile is missing. Contact the campus administrator to restore it." }, { status: 409 });
  }
  const result = await supabase.from("profiles").update(profile).eq("id", user.id);

  if (result.error) {
    const missingSemesterColumn = result.error.code === "42703" || result.error.message?.includes("semester");
    if (missingSemesterColumn) {
      const legacyResult = await supabase
        .from("profiles")
        .update({
          roll_number: profile.roll_number,
          department: profile.department,
          year_of_study: profile.year_of_study,
        })
        .eq("id", user.id);

      if (!legacyResult.error) {
        return NextResponse.json({
          profile: { ...profile, semester: null },
          warning: "Details saved, except semester — apply migration 014_profile_semester_and_year_limit.sql in Supabase to store semester.",
        });
      }
    }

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
