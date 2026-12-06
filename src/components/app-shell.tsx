"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { Bell, BookOpen, BriefcaseBusiness, Compass, HeartHandshake, Home, LogIn, LogOut, Menu, Megaphone, MoonStar, PackageSearch, ShieldAlert, ShieldCheck, Sun, UserRound, UsersRound, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const navigation: { label: string; href: string; icon: LucideIcon }[] = [
  { label: "Campus home", href: "/", icon: Home },
  { label: "Community", href: "/community", icon: UsersRound },
  { label: "Safety & care", href: "/safety", icon: ShieldAlert },
  { label: "Lost & found", href: "/lost-found", icon: PackageSearch },
  { label: "Notice board", href: "/notices", icon: Megaphone },
  { label: "Student support", href: "/support", icon: HeartHandshake },
  { label: "CoLiving", href: "/accommodation", icon: Compass },
  { label: "UniMarket", href: "/market", icon: BriefcaseBusiness },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const reduceMotion = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [campusUser, setCampusUser] = useState<{ label: string; initials: string; role: string } | null>(null);
  const [authError, setAuthError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const activeHref = pathname === "/" ? "/" : `/${pathname.split("/")[1]}`;
  const isDark = mounted && theme === "dark";

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if (!user) {
        setCampusUser(null);
        return;
      }

      const metadata = user.user_metadata;
      const displayName = metadata && typeof metadata === "object" && "display_name" in metadata && typeof metadata.display_name === "string"
        ? metadata.display_name.trim()
        : "";
      const label = displayName || user.email || "Campus student";
      const initials = displayName
        ? displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()
        : (user.email?.slice(0, 2) ?? "UC").toUpperCase();
      const appMeta = user.app_metadata;
      const role = appMeta && typeof appMeta === "object" && "role" in appMeta && typeof appMeta.role === "string"
        ? appMeta.role
        : "student";
      setCampusUser({ label, initials, role });
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;

    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [menuOpen]);

  async function signOut() {
    if (signingOut) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setAuthError("Sign-out is unavailable because Supabase is not configured.");
      return;
    }

    setAuthError("");
    setSigningOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        setAuthError("We couldn't sign you out. Please try again.");
        return;
      }
      router.replace("/login");
      router.refresh();
    } catch {
      setAuthError("We couldn't reach the sign-in service. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link href="/" className="brand" aria-label="UniConnect campus home">
          <span className="brand-mark">u.</span>
          <span><span className="brand-name">UniConnect</span><span className="brand-sub">COER CAMPUS / 2026</span></span>
        </Link>
        <p className="nav-caption">Your campus</p>
        <nav className="nav-list" aria-label="Campus navigation">
          {navigation.map(({ label, href, icon: Icon }) => {
            const selected = activeHref === href || (href !== "/" && activeHref.startsWith(href));
            return <Link className={`nav-link${selected ? " active" : ""}`} href={href} key={href} aria-current={selected ? "page" : undefined}>
              <Icon className="nav-icon" strokeWidth={1.8} /><span>{label}</span>
            </Link>;
          })}
        </nav>
        <div className="nav-spacer" />
        <div className="sidebar-bottom">
          <p className="nav-caption">Your space</p>
          <Link className={`nav-link${activeHref === "/profile" ? " active" : ""}`} href="/profile"><UserRound className="nav-icon" /><span>My profile</span></Link>
          <Link className={`nav-link${activeHref === "/admin" ? " active" : ""}`} href="/admin"><ShieldCheck className="nav-icon" /><span>Admin workspace</span></Link>
          <div className="campus-card"><p>Connected campus</p><strong>COER University · Roorkee</strong></div>
          <div className="profile-mini"><div className="avatar">{campusUser?.initials ?? "UC"}</div><div><strong>{campusUser?.label ?? "Campus guest"}</strong><span>{campusUser ? (campusUser.role === "admin" ? "Administrator" : "Signed in") : "Explore as a guest"}</span></div></div>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="mobile-menu icon-button"
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={menuOpen ? "Close campus navigation" : "Open campus navigation"}
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
            >
              {menuOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
            <BookOpen size={13} style={{ verticalAlign: "-2px", marginRight: 7 }} />COER UNIVERSITY
            <span style={{ margin: "0 8px", color: "#b5baae" }}>/</span>
            <strong>{activeHref === "/" ? "CAMPUS HOME" : activeHref.slice(1).replaceAll("-", " ").toUpperCase()}</strong>
          </div>
          <div className="top-actions">
            <button className="icon-button" onClick={() => setTheme(isDark ? "light" : "dark")} title={`Switch to ${isDark ? "light" : "dark"} mode`} aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}>{isDark ? <Sun size={16} /> : <MoonStar size={16} />}</button>
            {campusUser
              ? <button className="sign-out-button" type="button" onClick={() => void signOut()} disabled={signingOut} title="Sign out" aria-label="Sign out"><LogOut size={16} /><span>{signingOut ? "Signing out…" : "Sign out"}</span></button>
              : <Link className="icon-button" href="/login" title="Sign in" aria-label="Sign in"><LogIn size={16} /></Link>}
            <span className="top-separator" />
            <Link className="icon-button" href="/notices" title="Notifications and notices" aria-label="Open notices"><Bell size={16} /></Link>
            {campusUser && <Link className="avatar" href="/profile" aria-label={`Profile for ${campusUser.label}`}>{campusUser.initials}</Link>}
          </div>
        </header>
        {authError && <p className="auth-shell-feedback" role="alert">{authError}</p>}
        {menuOpen && (
          <>
            <button
              className="mobile-drawer-backdrop"
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close campus navigation"
            />
            <nav className="mobile-drawer" id="mobile-navigation" aria-label="More campus destinations">
              <div className="mobile-drawer-head">
                <span>Explore campus</span>
                <button className="icon-button" type="button" onClick={() => setMenuOpen(false)} aria-label="Close campus navigation">
                  <X size={16} />
                </button>
              </div>
              {navigation.slice(5).map(({ label, href, icon: Icon }) => (
                <Link className="mobile-drawer-link" href={href} key={href}>
                  <Icon size={17} strokeWidth={1.8} />
                  <span>{label}</span>
                </Link>
              ))}
              <Link className="mobile-drawer-link" href="/profile">
                <UserRound size={17} strokeWidth={1.8} />
                <span>My profile</span>
              </Link>
              <Link className="mobile-drawer-link" href="/admin">
                <ShieldCheck size={17} strokeWidth={1.8} />
                <span>Admin workspace</span>
              </Link>
              {campusUser
                ? <button className="mobile-drawer-link mobile-drawer-action" type="button" onClick={() => void signOut()} disabled={signingOut}><LogOut size={17} strokeWidth={1.8} /><span>{signingOut ? "Signing out…" : "Sign out"}</span></button>
                : <Link className="mobile-drawer-link" href="/login"><LogIn size={17} strokeWidth={1.8} /><span>Sign in</span></Link>}
            </nav>
          </>
        )}
        <motion.div key={pathname} initial={reduceMotion ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.22 }}>
          {children}
        </motion.div>
      </main>
      <footer className="mobile-nav-space" aria-hidden="true" />
    </div>
  );
}
