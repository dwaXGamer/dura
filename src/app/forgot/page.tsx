import { redirect } from "next/navigation";
import { currentUser, homeFor } from "@/lib/auth";
import { channelReady, phoneChannel } from "@/lib/messaging";
import { ForgotForm } from "@/components/AuthForms";
import { SITE } from "@/lib/site";

export const metadata = { title: "Reset your password" };

export default async function Forgot() {
  const u = await currentUser();
  if (u) redirect(homeFor(u));
  const ready = channelReady(phoneChannel()) || channelReady("EMAIL");
  return (
    <div className="auth-page">
      <div className="card pad auth-card fade-in">
        <h1>Forgot your password?</h1>
        {ready ? (
          <>
            <p className="muted">Enter the email or phone number on your account. We send a 6 digit code to your phone and email.</p>
            <ForgotForm />
          </>
        ) : (
          <p className="notice info">Password reset by code is not switched on yet. Email <a href={`mailto:${SITE.support}`}>{SITE.support}</a> from the address on your account and we will help.</p>
        )}
        <p className="center small muted"><a href="/login">Back to sign in</a></p>
      </div>
    </div>
  );
}
