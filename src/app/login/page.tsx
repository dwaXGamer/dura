import { redirect } from "next/navigation";
import { currentUser, homeFor } from "@/lib/auth";
import { LoginForm } from "@/components/AuthForms";
import { safeNext } from "@/lib/text";

export const metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, "");
  const u = await currentUser();
  if (u) redirect(next || homeFor(u));
  return (
    <div className="auth-page">
      <div className="card pad auth-card fade-in">
        <h1>Welcome back</h1>
        <p className="muted">Sign in to buy, sell and track your orders.</p>
        <LoginForm next={next} />
        <p className="center small muted">New to Dura? <a href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Create an account</a></p>
      </div>
    </div>
  );
}
