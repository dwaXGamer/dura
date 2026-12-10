"use client";

import { useActionState, useState } from "react";
import { placeOrder } from "@/actions/orders";
import { EMPTY } from "@/lib/form";
import { PROVINCES } from "@/lib/zw";

type Defaults = { deliveryName: string; deliveryPhone: string; deliveryAddress: string; deliveryCity: string; province: string };
type Group = { key: string; name: string; place: string; delivery: boolean; collection: boolean; note: string; subtotal: string };

export function CheckoutForm({ defaults, groups, total }: { defaults: Defaults; groups: Group[]; total: string }) {
  const [state, action, pending] = useActionState(placeOrder, EMPTY);
  const f: Record<string, string> = { ...defaults, notes: "", paymentMethod: "CASH_ON_DELIVERY", ...state.fields };
  const [ways, setWays] = useState<Record<string, string>>(() =>
    Object.fromEntries(groups.map((g) => [g.key, f[`fulfil:${g.key}`] ?? (g.delivery ? "DELIVERY" : "COLLECTION")])));
  const anyDelivery = Object.values(ways).includes("DELIVERY");
  return (
    <form action={action} className="card pad">
      {state.message && <p className="notice err" role="alert">{state.message}</p>}
      <h2>How you get your goods</h2>
      {groups.map((g) => (
        <fieldset key={g.key} className="field fulfil" aria-label={`Delivery or collection for ${g.name}`}>
          <legend><strong>{g.name}</strong> <span className="small muted">{g.subtotal}{g.place ? ` · ${g.place}` : ""}</span></legend>
          <div className="paypick">
            {g.delivery && <label><input type="radio" name={`fulfil:${g.key}`} value="DELIVERY" checked={ways[g.key] === "DELIVERY"} onChange={() => setWays({ ...ways, [g.key]: "DELIVERY" })} /><span><strong>Delivery</strong><br /><span className="small muted">The supplier quotes a fee if there is one. You approve it before anything is final.</span></span></label>}
            {g.collection && <label><input type="radio" name={`fulfil:${g.key}`} value="COLLECTION" checked={ways[g.key] === "COLLECTION"} onChange={() => setWays({ ...ways, [g.key]: "COLLECTION" })} /><span><strong>Collect</strong><br /><span className="small muted">Pick it up from the supplier{g.place ? ` in ${g.place}` : ""}. Free.</span></span></label>}
          </div>
          {g.note && <p className="small muted">Supplier says: "{g.note}"</p>}
        </fieldset>
      ))}

      <h2>{anyDelivery ? "Delivery details" : "Your details"}</h2>
      <div className="grid2">
        <div className="field"><label htmlFor="deliveryName">{anyDelivery ? "Receiver's name" : "Name of the person collecting"}</label><input id="deliveryName" name="deliveryName" autoComplete="name" defaultValue={f.deliveryName} required /></div>
        <div className="field"><label htmlFor="deliveryPhone">Phone</label><input id="deliveryPhone" name="deliveryPhone" type="tel" autoComplete="tel" defaultValue={f.deliveryPhone} required /></div>
      </div>
      {anyDelivery && (
        <>
          <div className="field"><label htmlFor="deliveryAddress">Address</label><input id="deliveryAddress" name="deliveryAddress" autoComplete="street-address" placeholder="House number, street, suburb or farm name" defaultValue={f.deliveryAddress} required /></div>
          <div className="field"><label htmlFor="deliveryCity">Town or city</label><input id="deliveryCity" name="deliveryCity" autoComplete="address-level2" defaultValue={f.deliveryCity} required /></div>
        </>
      )}
      <div className="field">
        <label htmlFor="province">Your province</label>
        <select id="province" name="province" defaultValue={f.province} required>
          <option value="">Choose...</option>
          {PROVINCES.map((p) => <option key={p}>{p}</option>)}
        </select>
      </div>
      <div className="field"><label htmlFor="notes">Notes for the supplier (optional)</label><textarea id="notes" name="notes" rows={3} placeholder={anyDelivery ? "Best time to deliver, directions" : "When you plan to collect"} defaultValue={f.notes} /></div>
      <h2>Payment</h2>
      <fieldset className="paypick field" aria-label="Payment method">
        <label><input type="radio" name="paymentMethod" value="CASH_ON_DELIVERY" defaultChecked={f.paymentMethod === "CASH_ON_DELIVERY"} /><span><strong>Cash</strong><br /><span className="small muted">Pay the supplier when you get your goods.</span></span></label>
        <label><input type="radio" name="paymentMethod" value="ECOCASH" defaultChecked={f.paymentMethod === "ECOCASH"} /><span><strong>EcoCash</strong><br /><span className="small muted">The supplier's EcoCash details show on your order once they accept it.</span></span></label>
        <label><input type="radio" name="paymentMethod" value="BANK_TRANSFER" defaultChecked={f.paymentMethod === "BANK_TRANSFER"} /><span><strong>Bank transfer</strong><br /><span className="small muted">For bigger orders. Bank details show on your order once the supplier accepts it.</span></span></label>
      </fieldset>
      <button className="btn lg block" disabled={pending}>{pending ? "Placing order..." : `Place order · ${total}`}</button>
    </form>
  );
}
