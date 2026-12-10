import { redirect } from "next/navigation";
import { ResetForm } from "@/components/AuthForms";

export const metadata = { title: "Enter your code", robots: { index: false } };

export default async function Reset({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const t = ((await searchParams).t ?? "").slice(0, 64);
  if (!/^[\w-]{10,64}$/.test(t)) redirect("/forgot");
  return (
    <div className="auth-page">
      <div className="card pad auth-card fade-in">
        <h1>Check your phone</h1>
        <p className="muted">If that account exists, we sent a 6 digit code by SMS or WhatsApp and email. It works for 15 minutes.</p>
        <ResetForm ticket={t} />
        <p className="center small muted">No code? <a href="/forgot">Ask for a new one</a></p>
      </div>
    </div>
  );
}
