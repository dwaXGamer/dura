import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/text";
import { resolveDispute } from "@/actions/admin";
import { StatusBadge } from "@/components/StatusBadge";
import { Empty } from "@/components/ProductCard";

export const metadata = { title: "Disputes" };

const REASON: Record<string, string> = { NOT_RECEIVED: "Not received", SHORT: "Less than ordered", DAMAGED: "Damaged or spoiled", NOT_AS_DESCRIBED: "Not as described", OTHER: "Other" };

export default async function Disputes({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdmin();
  const resolved = (await searchParams).tab === "resolved";
  const list = await db.dispute.findMany({
    where: { status: resolved ? "RESOLVED" : "OPEN" },
    orderBy: { createdAt: resolved ? "desc" : "asc" },
    take: 100,
    include: { order: { include: { buyer: { select: { name: true, phone: true } }, seller: { select: { id: true, name: true, businessName: true, phone: true } } } } },
  });
  return (
    <>
      <div className="page-head"><div><h1>Disputes</h1><p>Read both sides in messages, then decide. Both people are told the outcome.</p></div></div>
      <div className="tabsbar"><a href="/admin/disputes" className={resolved ? undefined : "on"}>Open</a><a href="/admin/disputes?tab=resolved" className={resolved ? "on" : undefined}>Decided</a></div>
      {list.length === 0 ? <Empty icon="shield" title={resolved ? "Nothing decided yet" : "No open disputes"} /> : (
        <div className="stack">
          {list.map((d) => {
            const o = d.order;
            return (
              <div key={d.id} className="card pad stack">
                <div className="row between">
                  <div><a href={`/admin/orders/${o.id}`}><strong>{o.number}</strong></a> · {formatMoney(o.totalCents, o.currency)} · <span className="small muted">{o.paymentStatus === "PAID" ? "paid" : o.paymentStatus === "REFUNDED" ? "refunded" : "not paid"}</span></div>
                  <StatusBadge status={o.status} fulfilment={o.fulfilment} />
                </div>
                <div className="small">Buyer <strong>{o.buyer.name}</strong> ({o.buyer.phone}) against <strong>{o.seller.businessName || o.seller.name}</strong> ({o.seller.phone})</div>
                <div><span className="badge gold">{REASON[d.reason]}</span> <span className="tiny muted">{formatDateTime(d.createdAt)}</span><p className="no-m">"{d.details}"</p></div>
                {d.status === "RESOLVED" ? (
                  <p className="notice info small"><strong>{d.outcome === "REFUND_BUYER" ? "Buyer refunded" : "Released to supplier"}</strong> on {d.resolvedAt ? formatDateTime(d.resolvedAt) : ""}. {d.resolution}</p>
                ) : (
                  <form action={resolveDispute} className="stack">
                    <input type="hidden" name="id" value={d.id} />
                    <div className="field no-m"><label htmlFor={`res-${d.id}`}>Decision and reason (both people see this)</label><textarea id={`res-${d.id}`} name="resolution" rows={2} required minLength={5} placeholder="e.g. Photos show wet bags. Supplier to refund 2 bags or replace them." /></div>
                    <div className="row">
                      <button className="btn danger sm" name="outcome" value="REFUND_BUYER">Buyer is right: cancel and refund</button>
                      <button className="btn sm" name="outcome" value="RELEASE_SUPPLIER">Supplier is right: complete order</button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
