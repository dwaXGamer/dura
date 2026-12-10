import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/text";
import { setReviewHidden } from "@/actions/admin";
import { Stars } from "@/components/Icon";

export const metadata = { title: "Reviews" };

export default async function AdminReviews() {
  await requireAdmin();
  const reviews = await db.review.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { user: { select: { name: true } }, product: { select: { id: true, title: true } } } });
  return (
    <>
      <div className="page-head"><div><h1>Reviews</h1><p>Hide reviews that are abusive or not about the product.</p></div></div>
      <div className="card pad">
        {reviews.length === 0 && <p className="muted">No reviews yet.</p>}
        {reviews.map((r) => (
          <div key={r.id} className="review">
            <div className="row between">
              <span><strong>{r.user.name}</strong> on <a href={`/p/${r.product.id}`}>{r.product.title}</a> <span className="tiny muted">{formatDate(r.createdAt)}</span></span>
              <form action={setReviewHidden}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="hidden" value={r.hidden ? "0" : "1"} /><button className={`btn sm ${r.hidden ? "" : "danger"}`}>{r.hidden ? "Show" : "Hide"}</button></form>
            </div>
            <Stars value={r.rating} /> {r.hidden && <span className="badge red">hidden</span>}
            {r.comment && <p className="no-m">{r.comment}</p>}
            {r.reply && <div className="reply">{r.reply}</div>}
          </div>
        ))}
      </div>
    </>
  );
}
