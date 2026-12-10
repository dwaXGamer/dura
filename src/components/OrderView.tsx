import type { FullOrder } from "@/lib/orders";
import { actionLabel, canDispute, nextStatuses, statusLabel, TRACK, AUTOCOMPLETE_DAYS, EXPIRE_HOURS, type Actor } from "@/lib/orderflow";
import { formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/text";
import { moveOrder, setPayment } from "@/actions/orders";
import { StatusBadge } from "./StatusBadge";
import { ReviewForm } from "./ReviewForm";
import { AcceptForm, DisputeForm, PaymentRefForm } from "./OrderForms";
import { Icon, Stars } from "./Icon";

const PAY: Record<string, string> = { CASH_ON_DELIVERY: "Cash", ECOCASH: "EcoCash", BANK_TRANSFER: "Bank transfer" };
const REASON: Record<string, string> = { NOT_RECEIVED: "Not received", SHORT: "Less than ordered", DAMAGED: "Damaged or spoiled", NOT_AS_DESCRIBED: "Not as described", OTHER: "Other" };

export function OrderView({ o, actor, back }: { o: FullOrder; actor: Actor; back: string }) {
  const money = (c: number) => formatMoney(c, o.currency);
  const collect = o.fulfilment === "COLLECTION";
  const at = TRACK.indexOf(o.status === "QUOTED" ? "PENDING" : o.status);
  // Suppliers accept a new order with AcceptForm (it sets the delivery fee), so leave that move out here.
  const moves = actor === "SUPPLIER" && o.status === "PENDING" ? [] : nextStatuses(actor, o.status);
  const sellerName = o.seller.businessName || o.seller.name;
  const other = actor === "BUYER" ? { id: o.seller.id, name: sellerName, phone: o.seller.phone, role: "Supplier" } : { id: o.buyer.id, name: o.buyer.name, phone: o.buyer.phone, role: "Buyer" };
  const deadline = (hours: number) => formatDateTime(new Date(o.statusAt.getTime() + hours * 3600_000));
  const accepted = !["PENDING", "QUOTED", "CANCELLED"].includes(o.status);
  const payInfo = o.paymentMethod === "ECOCASH" ? o.seller.payEcocash : o.paymentMethod === "BANK_TRANSFER" ? o.seller.payBank : null;
  const payBadge = o.paymentStatus === "PAID" ? <span className="badge green">Paid</span> : o.paymentStatus === "REFUNDED" ? <span className="badge">Refunded</span> : <span className="badge">Not paid yet</span>;

  return (
    <div className="stack">
      <a href={back} className="small"><Icon name="back" className="ic-sm" /> Back</a>
      <div className="page-head">
        <div>
          <h1>Order {o.number}</h1>
          <p>Placed {formatDateTime(o.createdAt)} · {collect ? "Collection" : "Delivery"}</p>
        </div>
        <StatusBadge status={o.status} fulfilment={o.fulfilment} />
      </div>

      {o.status !== "CANCELLED" && (
        <div className="card pad">
          <div className="track" aria-label={`Progress: ${statusLabel(o.status, o.fulfilment)}`}>
            {TRACK.map((s, i) => <div key={s} className={[i <= at ? "done" : "", i === at ? "now" : ""].join(" ").trim() || undefined}>{s === "PENDING" ? "Placed" : statusLabel(s, o.fulfilment)}</div>)}
          </div>
        </div>
      )}

      {o.dispute && (
        <div className={`notice ${o.dispute.status === "OPEN" ? "warn" : "info"}`}>
          <strong>{o.dispute.status === "OPEN" ? "Problem reported, waiting for the Dura team" : `Problem decided: ${o.dispute.outcome === "REFUND_BUYER" ? "in the buyer's favour" : "in the supplier's favour"}`}</strong>
          <div className="small">{REASON[o.dispute.reason]}: "{o.dispute.details}"</div>
          {o.dispute.resolution && <div className="small">Dura: {o.dispute.resolution}</div>}
          {actor === "ADMIN" && o.dispute.status === "OPEN" && <a className="small" href="/admin/disputes">Decide it on the disputes page</a>}
        </div>
      )}

      {actor === "SUPPLIER" && o.status === "PENDING" && (
        <div className="card pad">
          <h3>New order</h3>
          <p className="small muted">Accept by {deadline(EXPIRE_HOURS)} or it is cancelled automatically and the stock goes back on sale.</p>
          <AcceptForm orderId={o.id} delivery={!collect} currency={o.currency} />
          <form action={moveOrder} className="section-xs">
            <input type="hidden" name="orderId" value={o.id} />
            <input type="hidden" name="to" value="CANCELLED" />
            <button className="link-btn danger small">Can't fill this order? Cancel it</button>
          </form>
        </div>
      )}

      {actor === "BUYER" && o.status === "QUOTED" && (
        <div className="card pad highlight">
          <h3>Approve the delivery fee</h3>
          <p>{sellerName} can deliver for <strong>{money(o.deliveryCents)}</strong>, making <strong>{money(o.totalCents)}</strong> in total.</p>
          <p className="small muted">Approve by {deadline(EXPIRE_HOURS)} or the order is cancelled automatically.</p>
        </div>
      )}

      {moves.length > 0 && (
        <div className="card pad">
          <h3>Next step</h3>
          {actor === "BUYER" && (o.status === "SHIPPED" || o.status === "DELIVERED") && <p className="small muted">Only confirm once you have the goods. This completes the order and lets you leave a review.{o.status === "DELIVERED" ? ` It completes automatically on ${deadline(AUTOCOMPLETE_DAYS * 24)} unless you report a problem.` : ""}</p>}
          {actor !== "BUYER" && o.status === "QUOTED" && <p className="small muted">Waiting for the buyer to approve the delivery fee of {money(o.deliveryCents)}. It cancels automatically on {deadline(EXPIRE_HOURS)}.</p>}
          {actor === "BUYER" && o.status === "PENDING" && <p className="small muted">Waiting for the supplier. If they do not answer by {deadline(EXPIRE_HOURS)}, the order is cancelled and nothing is owed.</p>}
          <div className="row">
            {moves.map((to) => (
              <form key={to} action={moveOrder} className="row">
                <input type="hidden" name="orderId" value={o.id} />
                <input type="hidden" name="to" value={to} />
                {to === "SHIPPED" && actor !== "BUYER" && !collect && (
                  <>
                    <input className="input" name="courier" placeholder="Courier or driver (optional)" aria-label="Courier" />
                    <input className="input" name="tracking" placeholder="Tracking or vehicle (optional)" aria-label="Tracking" />
                  </>
                )}
                <button className={`btn ${to === "CANCELLED" ? "danger" : ""}`}>{actionLabel(to, actor, o.fulfilment)}</button>
              </form>
            ))}
          </div>
        </div>
      )}

      <div className="two-col">
        <div className="stack">
          <div className="card">
            <div className="panel-head"><h3>Items</h3></div>
            {o.items.map((it) => (
              <div key={it.id} className="line">
                {it.product.images[0] ? <img src={it.product.images[0]} alt="" width={84} height={70} loading="lazy" /> : <div className="noimg"><Icon name="image" /></div>}
                <div>
                  <h3><a href={`/p/${it.productId}`}>{it.title}</a></h3>
                  <div className="small muted">{it.quantity} {it.unit} × {money(it.unitPriceCents)}</div>
                </div>
                <strong className="end">{money(it.totalCents)}</strong>
              </div>
            ))}
            <div className="pad sum">
              <div><span>Subtotal</span><span>{money(o.subtotalCents)}</span></div>
              <div><span>{collect ? "Collection" : "Delivery"}</span><span>{collect || accepted || o.status === "QUOTED" ? (o.deliveryCents > 0 ? money(o.deliveryCents) : "Free") : <span className="muted">Supplier will quote</span>}</span></div>
              <div className="total"><span>Total</span><span>{money(o.totalCents)}</span></div>
            </div>
          </div>

          {actor === "BUYER" && o.status === "COMPLETED" && (
            <div className="card pad stack">
              <h3>Reviews</h3>
              {o.items.map((it) => {
                const r = o.reviews.find((x) => x.productId === it.productId);
                return r ? (
                  <div key={it.id}><strong>{it.title}</strong><br /><Stars value={r.rating} /> {r.comment && <span className="small muted">"{r.comment}"</span>}</div>
                ) : <ReviewForm key={it.id} orderId={o.id} productId={it.productId} title={it.title} />;
              })}
            </div>
          )}

          {actor === "BUYER" && !o.dispute && canDispute(o.status, o.statusAt) && <div className="card pad"><DisputeForm orderId={o.id} /></div>}

          <div className="card pad">
            <h3>History</h3>
            <ul className="timeline">
              {o.events.map((e) => (
                <li key={e.id}><strong>{statusLabel(e.status, o.fulfilment)}</strong> <span className="tiny muted">{formatDateTime(e.createdAt)}{e.byUserId === null ? " · automatic" : ""}</span>{e.note && <div className="small muted">{e.note}</div>}</li>
              ))}
            </ul>
          </div>
        </div>

        <aside className="stack">
          <div className="card pad">
            <h3>{other.role}</h3>
            <p className="no-m"><strong>{other.name}</strong></p>
            <p className="small muted">{other.phone}</p>
            {actor !== "ADMIN" && <a className="btn ghost block" href={`/messages/${other.id}?order=${o.id}`}><Icon name="chat" />Message {other.role.toLowerCase()}</a>}
            {actor === "ADMIN" && <p className="small">Supplier: <strong>{sellerName}</strong></p>}
          </div>
          <div className="card pad small">
            <h3>{collect ? "Collection" : "Delivery"}</h3>
            <p className="no-m"><strong>{o.deliveryName}</strong> · {o.deliveryPhone}</p>
            {collect
              ? <p>Collect from {sellerName}{o.seller.district || o.seller.province ? `, ${[o.seller.district, o.seller.province].filter(Boolean).join(", ")}` : ""}. Agree the time and exact place in messages.</p>
              : <p>{o.deliveryAddress}<br />{o.deliveryCity}, {o.province}</p>}
            {o.notes && <p className="muted">"{o.notes}"</p>}
            {(o.courier || o.tracking) && <p><Icon name="truck" className="ic-sm" /> {[o.courier, o.tracking].filter(Boolean).join(" · ")}</p>}
          </div>
          <div className="card pad small stack">
            <h3>Payment</h3>
            <p className="no-m">{PAY[o.paymentMethod]} · {payBadge}</p>
            {o.paymentRef && <p className="no-m">Buyer's reference: <strong>{o.paymentRef}</strong></p>}
            {actor === "BUYER" && payInfo && accepted && o.paymentStatus === "UNPAID" && <div className="payto"><strong>Pay to</strong><div>{payInfo}</div></div>}
            {actor === "BUYER" && !payInfo && o.paymentMethod !== "CASH_ON_DELIVERY" && accepted && o.paymentStatus === "UNPAID" && <p className="muted">Ask the supplier for their {PAY[o.paymentMethod]} details in messages.</p>}
            {actor === "BUYER" && o.paymentMethod !== "CASH_ON_DELIVERY" && accepted && o.paymentStatus === "UNPAID" && !o.paymentRef && <PaymentRefForm orderId={o.id} method={o.paymentMethod} />}
            {actor !== "BUYER" && o.paymentStatus === "UNPAID" && o.status !== "CANCELLED" && o.status !== "PENDING" && o.status !== "QUOTED" && (
              <form action={setPayment}><input type="hidden" name="orderId" value={o.id} /><input type="hidden" name="op" value="paid" /><button className="btn ghost sm">I received {money(o.totalCents)}</button></form>
            )}
            {actor !== "BUYER" && o.paymentStatus === "PAID" && o.status === "CANCELLED" && (
              <form action={setPayment}><input type="hidden" name="orderId" value={o.id} /><input type="hidden" name="op" value="refunded" /><button className="btn ghost sm">I refunded the buyer</button></form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
