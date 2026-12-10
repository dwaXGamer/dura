import { requireBuyer } from "@/lib/auth";
import { db } from "@/lib/db";
import { AUTOCOMPLETE_DAYS, DISPUTE_DAYS, EXPIRE_HOURS } from "@/lib/orderflow";
import { SITE } from "@/lib/site";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Help" };

const STEPS: [string, string][] = [
  ["Waiting for supplier", `The seller has ${EXPIRE_HOURS} hours to accept. If they do not, the order cancels itself and you owe nothing.`],
  ["Delivery fee to approve", "The seller quoted a delivery fee. Accept it to go ahead, or cancel. Nothing moves until you decide."],
  ["Confirmed", "The seller accepted. For EcoCash or bank, their payment details are on the order. Pay, then add your reference."],
  ["Packed", "Your goods are ready to leave."],
  ["On the way, or Ready to collect", "Your goods are coming, or waiting for you to pick up."],
  ["Delivered, or Collected", `Check your goods and tap "I received it". If you do nothing, the order completes after ${AUTOCOMPLETE_DAYS} days.`],
  ["Completed", `All done. You can leave a review, and report a problem for up to ${DISPUTE_DAYS} days.`],
  ["Cancelled", "The order stopped. Stock goes back to the seller if the goods never left."],
];

const FAQ: [string, React.ReactNode][] = [
  ["How do I pay?", "You pay the seller directly by cash, EcoCash or bank transfer. Dura never holds your money. For EcoCash or bank, pay only after the seller accepts, using the details shown on your order."],
  ["Why is my cart split into several orders?", "Each seller gets their own order, so each one can accept, quote delivery and deliver on their own."],
  ["Can I cancel?", "Yes, while the order is waiting for the seller or waiting for you to approve a delivery fee. After that, message the seller."],
  ["Something is wrong with my goods", <>Open the order and tap <strong>Report a problem</strong>. The order will not complete automatically, and our team looks at it and decides. Try messaging the seller first, it is often quicker.</>],
  ["How do I stay safe?", <>Keep conversations in Dura messages so there is a record. For big orders, inspect goods or livestock before paying in full. Read more in <a href="/how-it-works#safety">buying safely</a>.</>],
];

export default async function Help() {
  await requireBuyer("/me/help");
  const admin = await db.user.findFirst({ where: { role: "ADMIN", status: "ACTIVE" }, select: { id: true }, orderBy: { createdAt: "asc" } });
  return (
    <>
      <div className="page-head"><div><h1>Help</h1><p>How orders work, and how to reach us when you need a hand.</p></div></div>

      <div className="help-contact">
        {admin && <a className="card pad cart-peek" href={`/messages/${admin.id}`}><span className="ic"><Icon name="chat" /></span><div><b>Message the Dura team</b><span className="small muted">Questions about the site, your account or a seller</span></div><Icon name="arrow" /></a>}
        <a className="card pad cart-peek" href={`mailto:${SITE.support}`}><span className="ic"><Icon name="send" /></span><div><b>Email us</b><span className="small muted">{SITE.support}</span></div><Icon name="arrow" /></a>
        <a className="card pad cart-peek" href="/orders"><span className="ic"><Icon name="shield" /></span><div><b>Problem with an order?</b><span className="small muted">Open the order and report it there</span></div><Icon name="arrow" /></a>
      </div>

      <h2 className="me-h">What your order status means</h2>
      <div className="card">
        <dl className="status-list">
          {STEPS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      </div>

      <h2 className="me-h">Common questions</h2>
      <div className="faq">
        {FAQ.map(([q, a]) => (
          <details key={q} className="card">
            <summary>{q}<Icon name="plus" /></summary>
            <div className="faq-a">{a}</div>
          </details>
        ))}
      </div>
    </>
  );
}
