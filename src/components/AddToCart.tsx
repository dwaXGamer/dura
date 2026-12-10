"use client";

import { useActionState, useState } from "react";
import { addToCart } from "@/actions/cart";
import { EMPTY } from "@/lib/form";
import { formatMoney } from "@/lib/money";
import { unitPrice, type Tier } from "@/lib/pricing";
import { Icon } from "./Icon";

export function AddToCart({ productId, min, max, unit, signedIn, price, tiers, currency }: { productId: string; min: number; max: number; unit: string; signedIn: boolean; price: number; tiers: Tier[]; currency: "USD" | "ZWG" }) {
  const [state, action, pending] = useActionState(addToCart, EMPTY);
  const [qty, setQty] = useState(min);
  const clamp = (n: number) => Math.max(min, Math.min(max, Number.isFinite(n) ? n : min));
  if (state.message === "signin" || !signedIn) {
    return <a className="btn lg block" href={`/login?next=${encodeURIComponent(`/p/${productId}`)}`}>Sign in to order</a>;
  }
  return (
    <form action={action} className="stack">
      <input type="hidden" name="productId" value={productId} />
      <div className="row">
        <div className="qty">
          <button type="button" onClick={() => setQty((q) => clamp(q - 1))} aria-label="Less">−</button>
          <input name="quantity" type="number" inputMode="numeric" min={min} max={max} value={qty} onChange={(e) => setQty(clamp(Number(e.target.value)))} aria-label={`Quantity in ${unit}`} />
          <button type="button" onClick={() => setQty((q) => clamp(q + 1))} aria-label="More">+</button>
        </div>
        <span className="muted small">{unit}</span>
        <button className="btn lg grow" disabled={pending}><Icon name="cart" />{pending ? "Adding..." : "Add to cart"}</button>
      </div>
      <p className="small no-m">
        {(() => { const each = unitPrice(price, tiers, qty); return <>Total <strong>{formatMoney(each * qty, currency)}</strong>{each < price ? <> · bulk price {formatMoney(each, currency)} each</> : null}</>; })()}
      </p>
      {state.message && (
        <p className={`notice ${state.ok ? "ok" : "err"}`} role="status">
          {state.message} {state.ok && <a href="/cart">View cart and check out</a>}
        </p>
      )}
    </form>
  );
}
