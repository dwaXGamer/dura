"use client";

import { useActionState } from "react";
import { acceptOrder, openDispute, submitPaymentRef } from "@/actions/orders";
import { EMPTY } from "@/lib/form";

function Msg({ s }: { s: { ok: boolean; message: string } }) {
  return s.message ? <p className={`notice ${s.ok ? "ok" : "err"}`} role="status">{s.message}</p> : null;
}

export function AcceptForm({ orderId, delivery, currency }: { orderId: string; delivery: boolean; currency: string }) {
  const [state, action, pending] = useActionState(acceptOrder, EMPTY);
  return (
    <form action={action} className="stack">
      <Msg s={state} />
      <input type="hidden" name="orderId" value={orderId} />
      {delivery && (
        <div className="field no-m">
          <label htmlFor="deliveryFee">Delivery fee ({currency === "ZWG" ? "ZiG" : "USD"})</label>
          <input id="deliveryFee" name="deliveryFee" inputMode="decimal" placeholder="Leave empty for free delivery" />
          <span className="hint">With a fee, the buyer approves it before the order is confirmed.</span>
        </div>
      )}
      <div className="field no-m"><label htmlFor="acceptNote">Message to the buyer (optional)</label><input id="acceptNote" name="note" placeholder={delivery ? "e.g. Delivering on Thursday morning" : "e.g. Collect from the farm gate after 2pm"} /></div>
      <div><button className="btn" disabled={pending}>{pending ? "Saving..." : "Accept order"}</button></div>
    </form>
  );
}

export function PaymentRefForm({ orderId, method }: { orderId: string; method: string }) {
  const [state, action, pending] = useActionState(submitPaymentRef, EMPTY);
  if (state.ok) return <Msg s={state} />;
  return (
    <form action={action} className="stack">
      <Msg s={state} />
      <input type="hidden" name="orderId" value={orderId} />
      <div className="field no-m"><label htmlFor="paymentRef">Already paid? Enter the {method === "ECOCASH" ? "EcoCash" : "bank"} reference</label><input id="paymentRef" name="paymentRef" placeholder="e.g. MP240611.1234.A56789" /></div>
      <div><button className="btn ghost sm" disabled={pending}>{pending ? "Sending..." : "Tell the supplier I paid"}</button></div>
    </form>
  );
}

export function DisputeForm({ orderId }: { orderId: string }) {
  const [state, action, pending] = useActionState(openDispute, EMPTY);
  if (state.ok) return <Msg s={state} />;
  return (
    <details className="dispute">
      <summary>Something wrong with this order?</summary>
      <form action={action} className="stack">
        <Msg s={state} />
        <input type="hidden" name="orderId" value={orderId} />
        <div className="field no-m">
          <label htmlFor="reason">What went wrong</label>
          <select id="reason" name="reason" required defaultValue="">
            <option value="" disabled>Choose...</option>
            <option value="NOT_RECEIVED">I did not receive it</option>
            <option value="SHORT">Less than I ordered</option>
            <option value="DAMAGED">Damaged or spoiled</option>
            <option value="NOT_AS_DESCRIBED">Not as described</option>
            <option value="OTHER">Something else</option>
          </select>
        </div>
        <div className="field no-m"><label htmlFor="details">What happened</label><textarea id="details" name="details" rows={3} required minLength={10} placeholder="e.g. 2 of the 5 bags were wet and mouldy" /></div>
        <p className="small muted">Try messaging the supplier first. Reporting stops the order from completing automatically, and the Dura team decides.</p>
        <div><button className="btn danger sm" disabled={pending}>{pending ? "Sending..." : "Report a problem"}</button></div>
      </form>
    </details>
  );
}
