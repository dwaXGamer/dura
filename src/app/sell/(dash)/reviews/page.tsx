import { requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/text";
import { replyToReview } from "@/actions/products";
import { Stars } from "@/components/Icon";
import { Empty } from "@/components/ProductCard";

export const metadata = { title: "Reviews" };

export default async function SellReviews() {
  const user = await requireShop();
  const reviews = await db.review.findMany({
    where: { product: { sellerId: user.id } }, orderBy: { createdAt: "desc" }, take: 100,
    include: { product: { select: { id: true, title: true } }, user: { select: { name: true } } },
  });
  return (
    <>
      <div className="page-head"><div><h1>Reviews</h1><p>A kind, quick reply builds trust with future buyers.</p></div></div>
      {reviews.length === 0 ? <div className="card"><Empty icon="star" title="No reviews yet"><p>Buyers can review once an order is completed.</p></Empty></div> : (
        <div className="card pad">
          {reviews.map((r) => (
            <div key={r.id} className="review">
              <div className="row between"><span><strong>{r.user.name}</strong> on <a href={`/p/${r.product.id}`}>{r.product.title}</a></span><span className="tiny muted">{formatDate(r.createdAt)}{r.hidden ? " · hidden by admin" : ""}</span></div>
              <Stars value={r.rating} />
              {r.comment && <p className="no-m">{r.comment}</p>}
              <form action={replyToReview} className="row section-xs">
                <input type="hidden" name="id" value={r.id} />
                <input className="input grow" name="reply" maxLength={2000} defaultValue={r.reply ?? ""} placeholder="Write a public reply" aria-label="Reply" />
                <button className="btn ghost sm">{r.reply ? "Update reply" : "Reply"}</button>
              </form>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
