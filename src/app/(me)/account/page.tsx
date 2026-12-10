import { requireUser, hasShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { PasswordForm, PhoneVerifyForm, ProfileForm } from "@/components/AccountForms";

export const metadata = { title: "Account" };

export default async function Account() {
  const me = await requireUser("/account");
  const u = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  return (
    <div className="me-page">
      <div className="page-head">
        <div><h1>Account settings</h1><p>{u.email}</p></div>
        {hasShop(me) ? <a className="btn ghost" href="/sell/settings">Shop settings</a> : me.role !== "ADMIN" && <a className="btn ghost" href="/sell/join">Open a shop</a>}
      </div>
      <div className="two-col">
        <ProfileForm u={{ name: u.name, phone: u.phone, province: u.province ?? "", district: u.district ?? "", avatarUrl: u.avatarUrl, alertsPhone: u.alertsPhone, alertsEmail: u.alertsEmail, phoneVerified: !!u.phoneVerifiedAt }} />
        <div className="stack">
          {!u.phoneVerifiedAt && <PhoneVerifyForm phone={u.phone} />}
          <PasswordForm />
        </div>
      </div>
    </div>
  );
}
