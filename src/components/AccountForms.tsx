"use client";

import { useActionState } from "react";
import { changePassword, openShop, saveProfile, saveShop, sendPhoneCode, verifyPhone } from "@/actions/account";
import { EMPTY } from "@/lib/form";
import { PROVINCES } from "@/lib/zw";

type U = { name: string; phone: string; province: string; district: string; avatarUrl: string | null; alertsPhone: boolean; alertsEmail: boolean; phoneVerified: boolean };

function Msg({ s }: { s: { ok: boolean; message: string } }) {
  return s.message ? <p className={`notice ${s.ok ? "ok" : "err"}`} role="status">{s.message}</p> : null;
}

export function ProfileForm({ u }: { u: U }) {
  const [state, action, pending] = useActionState(saveProfile, EMPTY);
  return (
    <form action={action} className="card pad">
      <h2>Your details</h2>
      <Msg s={state} />
      <div className="row field">
        {u.avatarUrl ? <img className="avatar xl" src={u.avatarUrl} alt="" width={96} height={96} /> : <span className="avatar xl">{u.name.slice(0, 1)}</span>}
        <div className="grow field no-m"><label htmlFor="avatar">Profile photo or shop logo</label><input id="avatar" name="avatar" type="file" accept="image/jpeg,image/png,image/webp" /></div>
      </div>
      <div className="grid2">
        <div className="field"><label htmlFor="name">Your name</label><input id="name" name="name" defaultValue={u.name} required /></div>
        <div className="field"><label htmlFor="phone">Phone {u.phoneVerified ? <span className="badge green">verified</span> : <span className="badge gold">not verified</span>}</label><input id="phone" name="phone" type="tel" defaultValue={u.phone} required /></div>
      </div>
      <div className="grid2">
        <div className="field"><label htmlFor="province">Province</label><select id="province" name="province" defaultValue={u.province}><option value="">Choose...</option>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select></div>
        <div className="field"><label htmlFor="district">Town or district</label><input id="district" name="district" defaultValue={u.district} /></div>
      </div>
      <fieldset className="field">
        <legend><strong>Order alerts</strong> <span className="small muted">for new orders, delivery fees, goods on the way and problems</span></legend>
        <label className="check"><input type="checkbox" name="alertsPhone" defaultChecked={u.alertsPhone} /> <span>By SMS or WhatsApp to my phone</span></label>
        <label className="check"><input type="checkbox" name="alertsEmail" defaultChecked={u.alertsEmail} /> <span>By email</span></label>
      </fieldset>
      <button className="btn" disabled={pending}>{pending ? "Saving..." : "Save"}</button>
    </form>
  );
}

export function PhoneVerifyForm({ phone }: { phone: string }) {
  const [sent, send, sending] = useActionState(sendPhoneCode, EMPTY);
  const [state, verify, verifying] = useActionState(verifyPhone, EMPTY);
  const ticket = state.fields?.ticket ?? sent.fields?.ticket;
  if (state.ok) return <div className="card pad"><Msg s={state} /></div>;
  return (
    <div className="card pad stack">
      <h2>Verify your phone</h2>
      <p className="small muted">We send order alerts and password reset codes to {phone}. Check it works.</p>
      <Msg s={sent.ok && !state.message ? sent : state.message ? state : sent} />
      {ticket ? (
        <form action={verify} className="row">
          <input type="hidden" name="ticket" value={ticket} />
          <label className="sr-only" htmlFor="phonecode">Code</label>
          <input id="phonecode" className="input" name="code" inputMode="numeric" autoComplete="one-time-code" placeholder="6 digit code" maxLength={6} required />
          <button className="btn" disabled={verifying}>{verifying ? "Checking..." : "Verify"}</button>
        </form>
      ) : (
        <form action={send}><button className="btn ghost" disabled={sending}>{sending ? "Sending..." : "Send me a code"}</button></form>
      )}
    </div>
  );
}

type Shop = { businessName: string; bio: string; offersDelivery: boolean; offersCollection: boolean; deliveryNote: string; payEcocash: string; payBank: string };

export function ShopForm({ s }: { s: Shop }) {
  const [state, action, pending] = useActionState(saveShop, EMPTY);
  return (
    <form action={action} className="stack">
      <Msg s={state} />
      <div className="card pad">
        <h2>About your shop</h2>
        <div className="field"><label htmlFor="businessName">Farm or business name</label><input id="businessName" name="businessName" defaultValue={s.businessName} required /></div>
        <div className="field"><label htmlFor="bio">About your farm or shop</label><textarea id="bio" name="bio" maxLength={1000} rows={4} defaultValue={s.bio} placeholder="What you grow or sell, how long you have been farming" /></div>
      </div>
      <div className="card pad">
        <h2>How buyers get their goods</h2>
        <label className="check field"><input type="checkbox" name="offersDelivery" defaultChecked={s.offersDelivery} /> <span><strong>I deliver.</strong> When you accept an order you can add a delivery fee; the buyer approves it first.</span></label>
        <label className="check field"><input type="checkbox" name="offersCollection" defaultChecked={s.offersCollection} /> <span><strong>Buyers can collect</strong> from my farm or shop.</span></label>
        <div className="field"><label htmlFor="deliveryNote">Delivery note shown to buyers (optional)</label><input id="deliveryNote" name="deliveryNote" maxLength={300} defaultValue={s.deliveryNote} placeholder="e.g. Free delivery in Marondera, $5 to Harare, elsewhere quoted" /></div>
      </div>
      <div className="card pad">
        <h2>Where buyers pay you</h2>
        <p className="small muted">Shown to the buyer only after you accept their order.</p>
        <div className="field"><label htmlFor="payEcocash">EcoCash number and name</label><input id="payEcocash" name="payEcocash" maxLength={120} defaultValue={s.payEcocash} placeholder="e.g. 077 123 4567 (T. Moyo)" /></div>
        <div className="field"><label htmlFor="payBank">Bank details</label><textarea id="payBank" name="payBank" maxLength={500} rows={3} defaultValue={s.payBank} placeholder="Bank, branch, account name and number" /></div>
      </div>
      <div><button className="btn lg" disabled={pending}>{pending ? "Saving..." : "Save shop settings"}</button></div>
    </form>
  );
}

export function OpenShopForm({ defaults }: { defaults: { businessName: string; province: string; district: string } }) {
  const [state, action, pending] = useActionState(openShop, EMPTY);
  const f = { ...defaults, ...state.fields };
  return (
    <form action={action} className="card pad">
      <h2>Open your shop</h2>
      <p className="muted small">Same account, same sign in. You can keep buying as before.</p>
      <Msg s={state} />
      <div className="field"><label htmlFor="businessName">Farm or business name</label><input id="businessName" name="businessName" autoComplete="organization" defaultValue={f.businessName} required /></div>
      <div className="grid2">
        <div className="field"><label htmlFor="province">Province you sell from</label><select id="province" name="province" defaultValue={f.province} required><option value="">Choose...</option>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select></div>
        <div className="field"><label htmlFor="district">Town or district (optional)</label><input id="district" name="district" defaultValue={f.district} /></div>
      </div>
      <label className="check field"><input type="checkbox" name="terms" required /> <span>I will describe my products honestly, keep stock up to date and deliver what buyers pay for.</span></label>
      <button className="btn lg" disabled={pending}>{pending ? "Opening..." : "Open my shop"}</button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, EMPTY);
  return (
    <form action={action} className="card pad">
      <h2>Password</h2>
      <Msg s={state} />
      <div className="field"><label htmlFor="current">Current password</label><input id="current" name="current" type="password" autoComplete="current-password" required /></div>
      <div className="field"><label htmlFor="next">New password</label><input id="next" name="next" type="password" autoComplete="new-password" minLength={12} required /><span className="hint">At least 12 characters.</span></div>
      <button className="btn ghost" disabled={pending}>{pending ? "Changing..." : "Change password"}</button>
    </form>
  );
}
