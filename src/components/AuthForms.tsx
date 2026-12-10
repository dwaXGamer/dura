"use client";

import { useActionState, useState } from "react";
import { login, register, requestReset, resetPassword } from "@/actions/auth";
import { EMPTY } from "@/lib/form";
import { PROVINCES } from "@/lib/zw";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(login, EMPTY);
  return (
    <form action={action}>
      {state.message && <p className="notice err" role="alert">{state.message}</p>}
      <input type="hidden" name="next" value={next} />
      <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="username" defaultValue={state.fields?.email} required autoFocus /></div>
      <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required /><a className="hint" href="/forgot">Forgot your password?</a></div>
      <button className="btn block lg" disabled={pending}>{pending ? "Signing in..." : "Sign in"}</button>
    </form>
  );
}

export function RegisterForm({ initialSell, next }: { initialSell: boolean; next: string }) {
  const [state, action, pending] = useActionState(register, EMPTY);
  const f = state.fields ?? {};
  const [seller, setSeller] = useState<boolean>(f.sell !== undefined ? f.sell === "on" : initialSell);
  return (
    <form action={action}>
      {state.message && <p className="notice err" role="alert">{state.message}</p>}
      <input type="hidden" name="next" value={next} />
      <div className="field"><label htmlFor="name">Full name</label><input id="name" name="name" autoComplete="name" defaultValue={f.name} required /></div>
      <div className="grid2">
        <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" defaultValue={f.email} required /></div>
        <div className="field"><label htmlFor="phone">Phone (WhatsApp)</label><input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="077 123 4567" defaultValue={f.phone} required /></div>
      </div>
      <label className="role sell-toggle">
        <input type="checkbox" name="sell" checked={seller} onChange={(e) => setSeller(e.target.checked)} />
        <span><strong>I also want to sell</strong><small>Open a shop for produce, livestock, inputs or machinery. You can also do this later.</small></span>
      </label>
      {seller && <div className="field"><label htmlFor="businessName">Farm or business name</label><input id="businessName" name="businessName" autoComplete="organization" defaultValue={f.businessName} required /></div>}
      <div className="grid2">
        <div className="field">
          <label htmlFor="province">Province{seller ? "" : " (optional)"}</label>
          <select id="province" name="province" defaultValue={f.province ?? ""} required={seller}>
            <option value="">Choose...</option>
            {PROVINCES.map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>
        <div className="field"><label htmlFor="district">Town or district (optional)</label><input id="district" name="district" defaultValue={f.district} /></div>
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={12} required />
        <span className="hint">At least 12 characters. A short sentence is easy to remember.</span>
      </div>
      <label className="check field"><input type="checkbox" name="terms" required /> <span>I will describe products honestly and treat other members fairly.</span></label>
      {seller && <p className="notice info small">New shops are checked by our team before products go live. This usually takes a day. You can buy straight away.</p>}
      <button className="btn block lg" disabled={pending}>{pending ? "Creating account..." : seller ? "Create account and shop" : "Create account"}</button>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestReset, EMPTY);
  return (
    <form action={action}>
      {state.message && <p className="notice err" role="alert">{state.message}</p>}
      <div className="field"><label htmlFor="who">Email or phone number</label><input id="who" name="who" autoComplete="username" defaultValue={state.fields?.who} required autoFocus /></div>
      <button className="btn block lg" disabled={pending}>{pending ? "Sending..." : "Send me a code"}</button>
    </form>
  );
}

export function ResetForm({ ticket }: { ticket: string }) {
  const [state, action, pending] = useActionState(resetPassword, EMPTY);
  return (
    <form action={action}>
      {state.message && <p className="notice err" role="alert">{state.message}</p>}
      <input type="hidden" name="t" value={ticket} />
      <div className="field"><label htmlFor="code">6 digit code</label><input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus /></div>
      <div className="field"><label htmlFor="password">New password</label><input id="password" name="password" type="password" autoComplete="new-password" minLength={12} required /><span className="hint">At least 12 characters.</span></div>
      <button className="btn block lg" disabled={pending}>{pending ? "Saving..." : "Set new password"}</button>
    </form>
  );
}
