import { createServerClient } from "@supabase/ssr";
import type { CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const path = request.nextUrl.pathname;

  // Forward PKCE/OTP auth callbacks if Supabase falls back to the root Site URL
  if (path === "/") {
    const hasAuthCode = request.nextUrl.searchParams.has("code")
      || (request.nextUrl.searchParams.has("token_hash") && request.nextUrl.searchParams.has("type"));
    if (hasAuthCode) {
      const callbackUrl = request.nextUrl.clone();
      callbackUrl.pathname = "/auth/callback";
      if (!callbackUrl.searchParams.has("next")) {
        callbackUrl.searchParams.set("next", "/set-password");
      }
      return NextResponse.redirect(callbackUrl);
    }
    return NextResponse.next({ request });
  }

  const isAdminLoginRoute = path === "/admin/login" || path.startsWith("/admin/login/");
  const isAdminRoute = path.startsWith("/admin") && !isAdminLoginRoute;
  const isProfileRoute = path.startsWith("/profile");
  const isProtectedRoute = isAdminRoute || isProfileRoute;

  // Clone headers for response to append security headers
  let response = NextResponse.next({ request });

  if (!url || !anonKey) {
    if (isProtectedRoute) {
      const destination = request.nextUrl.clone();
      destination.pathname = isAdminRoute ? "/admin/login" : "/login";
      if (isAdminRoute) destination.searchParams.set("issue", "setup");
      return NextResponse.redirect(destination);
    }
    return response;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet: { name: string; value: string; options: CookieOptions }[]) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // Verify auth session against Supabase Auth API
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  // If on protected route and authentication fails
  if (isProtectedRoute) {
    if (error || !user) {
      const destination = request.nextUrl.clone();
      if (isAdminRoute) {
        destination.pathname = "/admin/login";
      } else {
        destination.pathname = "/login";
        // Prevent open-redirect vulnerabilities: only set local relative path
        const safeNext = path.startsWith("/") && !path.startsWith("//") ? path : "/";
        destination.searchParams.set("next", safeNext);
      }
      return NextResponse.redirect(destination);
    }

    // Role-based authorization for admin routes
    if (isAdminRoute) {
      const metadata = user.app_metadata;
      const role =
        metadata && typeof metadata === "object" && "role" in metadata && typeof metadata.role === "string"
          ? metadata.role
          : null;

      if (role !== "admin") {
        // Forbidden: send non-admin users to the admin sign-in prompt with an explicit message
        const destination = request.nextUrl.clone();
        destination.pathname = "/admin/login";
        destination.search = "?issue=unauthorized";
        return NextResponse.redirect(destination);
      }
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/",
    "/admin/:path*",
    "/profile/:path*",
  ],
};
