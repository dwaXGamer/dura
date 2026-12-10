import { redirect } from "next/navigation";
import { currentUser, homeFor } from "@/lib/auth";
import { RegisterForm } from "@/components/AuthForms";
import { safeNext } from "@/lib/text";

export const metadata = { title: "Create an account" };

export default async function Register({ searchParams }: { searchParams: Promise<{ as?: string; sell?: string; next?: string }> }) {
  const sp = await searchParams;
  const u = await currentUser();
  if (u) redirect(homeFor(u));
  return (
    <div className="auth-page">
      <div className="card pad auth-card fade-in">
        <h1>Join Dura</h1>
        <p className="muted">Free. One account to buy, and to sell if you want to.</p>
        <RegisterForm initialSell={sp.sell === "1" || sp.as === "supplier"} next={safeNext(sp.next, "")} />
        <p className="center small muted">Already have an account? <a href="/login">Sign in</a></p>
      </div>
    </div>
  );
}
