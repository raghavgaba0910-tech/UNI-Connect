import { NextResponse, type NextRequest } from "next/server";
import { getSafeRedirectPath } from "@/lib/safe-redirect";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const destination = getSafeRedirectPath(request.nextUrl.searchParams.get("next"));
  const supabase = getSupabaseServerClient();

  if (!supabase) {
    const login = new URL("/login", request.url);
    login.searchParams.set("issue", "setup");
    return NextResponse.redirect(login);
  }

  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    const login = new URL("/login", request.url);
    login.searchParams.set("issue", "link");
    return NextResponse.redirect(login);
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    const login = new URL("/login", request.url);
    login.searchParams.set("issue", "link");
    return NextResponse.redirect(login);
  }

  return NextResponse.redirect(new URL(destination, request.url));
}
