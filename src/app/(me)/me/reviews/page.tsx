import { requireBuyer } from "@/lib/auth";
import { db } from "@/lib/db";
import { reviewsToWrite } from "@/lib/buyer";
import { formatDate } from "@/lib/text";
import { Icon, Stars } from "@/components/Icon";
import { ReviewForm } from "@/components/ReviewForm";

export const metadata = { title: "Reviews" };

export default async function MyReviews() {
  const user = await requireBuyer("/me/reviews");
  const [todo, mine] = await Promise.all([
    reviewsToWrite(user.id),
    db.review.findMany({
      where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100,
      select: { id: true, rating: true, comment: true, reply: true, repliedAt: true, hidden: true, createdAt: true, product: { select: { id: true, title: true, images: true, seller: { select: { businessName: true, name: true } } } } },
    }),
  ]);
  return (
    <>
      <div className="page-head"><div><h1>Reviews</h1><p>Your honest reviews help other buyers choose good sellers.</p></div></div>

      <h2 className="me-h">Waiting for your review {todo.length > 0 && <span className="badge gold">{todo.length}</span>}</h2>
      {todo.length === 0 ? <div className="card pad"><p className="muted no-m">Nothing to review. Products from completed orders show up here.</p></div> : (
        <div className="review-todo">
          {todo.map((t) => (
            <div key={t.id} className="card pad review-item">
              <div className="review-top">
                {t.product.images[0] ? <img src={t.product.images[0]} alt="" width={56} height={56} loading="lazy" /> : <span className="noimg-sm"><Icon name="image" /></span>}
                <div><b>{t.title}</b><span className="small muted">Order <a href={`/orders/${t.orderId}`}>{t.order.number}</a> from {t.order.seller.businessName || t.order.seller.name} · completed {formatDate(t.order.statusAt)}</span></div>
              </div>
              <ReviewForm orderId={t.orderId} productId={t.productId} title={t.title} />
            </div>
          ))}
        </div>
      )}

      <h2 className="me-h">Your reviews</h2>
      {mine.length === 0 ? <div className="card pad"><p className="muted no-m">You have not written any reviews yet.</p></div> : (
        <div className="stack">
          {mine.map((r) => (
            <div key={r.id} className="card pad review-item">
              <div className="review-top">
                {r.product.images[0] ? <img src={r.product.images[0]} alt="" width={56} height={56} loading="lazy" /> : <span className="noimg-sm"><Icon name="image" /></span>}
                <div>
                  <a href={`/p/${r.product.id}`}><b>{r.product.title}</b></a>
                  <span className="small muted">{r.product.seller.businessName || r.product.seller.name} · {formatDate(r.createdAt)}{r.hidden ? " · hidden by our team" : ""}</span>
                </div>
                <Stars value={r.rating} />
              </div>
              {r.comment && <p className="review-text">{r.comment}</p>}
              {r.reply && <div className="reply"><b>Seller replied{r.repliedAt ? ` on ${formatDate(r.repliedAt)}` : ""}</b><p>{r.reply}</p></div>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
