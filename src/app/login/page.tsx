import { PasswordAuthPage } from "@/components/password-auth-page";
import { getSafeRedirectPath } from "@/lib/safe-redirect";

export default function LoginPage({ searchParams }: { searchParams?: { next?: string } }) {
  return <PasswordAuthPage nextPath={getSafeRedirectPath(searchParams?.next ?? null)} />;
}
