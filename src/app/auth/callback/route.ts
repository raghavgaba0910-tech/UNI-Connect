import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { getSafeRedirectPath } from "@/lib/safe-redirect";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const allowedOtpTypes = new Set<EmailOtpType>(["signup", "invite", "magiclink", "recovery", "email_change", "email"]);

export async function GET(request: NextRequest) {
  const rawNext = request.nextUrl.searchParams.get("next");
  const destination = rawNext ? getSafeRedirectPath(rawNext) : "/set-password";
  const supabase = getSupabaseServerClient();

  if (!supabase) {
    const login = new URL("/login", request.url);
    login.searchParams.set("issue", "setup");
    return NextResponse.redirect(login);
  }

  const code = request.nextUrl.searchParams.get("code");
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const typeParam = request.nextUrl.searchParams.get("type");

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      const login = new URL("/login", request.url);
      login.searchParams.set("issue", "link");
      return NextResponse.redirect(login);
    }
    return NextResponse.redirect(new URL(destination, request.url));
  }

  if (tokenHash && typeParam && allowedOtpTypes.has(typeParam as EmailOtpType)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: typeParam as EmailOtpType,
    });
    if (error) {
      const login = new URL("/login", request.url);
      login.searchParams.set("issue", "link");
      return NextResponse.redirect(login);
    }
    return NextResponse.redirect(new URL(destination, request.url));
  }

  const login = new URL("/login", request.url);
  login.searchParams.set("issue", "link");
  return NextResponse.redirect(login);
}
