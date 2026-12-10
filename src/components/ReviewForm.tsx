"use client";

import { useActionState } from "react";
import { submitReview } from "@/actions/orders";
import { EMPTY } from "@/lib/form";
import { Icon } from "./Icon";

export function ReviewForm({ orderId, productId, title }: { orderId: string; productId: string; title: string }) {
  const [state, action, pending] = useActionState(submitReview, EMPTY);
  if (state.ok) return <p className="notice ok">{state.message}</p>;
  const name = `r-${productId}`;
  return (
    <form action={action} className="stack">
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="productId" value={productId} />
      <strong>Rate {title}</strong>
      <div className="rating-pick" role="radiogroup" aria-label="Rating">
        {[5, 4, 3, 2, 1].map((n) => (
          <span key={n} className="contents">
            <input type="radio" id={`${name}-${n}`} name="rating" value={n} required />
            <label htmlFor={`${name}-${n}`} title={`${n} ${n === 1 ? "star" : "stars"}`}><Icon name="star" /><span className="sr-only">{n} stars</span></label>
          </span>
        ))}
      </div>
      <textarea className="input" name="comment" rows={3} maxLength={2000} placeholder="How was the quality, packaging and delivery?" aria-label="Your review" />
      {state.message && <p className="notice err">{state.message}</p>}
      <div><button className="btn sm" disabled={pending}>{pending ? "Sending..." : "Post review"}</button></div>
    </form>
  );
}
