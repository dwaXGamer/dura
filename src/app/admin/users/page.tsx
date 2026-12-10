import type { Prisma, ShopStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/text";
import { setShopStatus, setUserStatus } from "@/actions/admin";

export const metadata = { title: "Users" };

const SHOP_TONE: Record<ShopStatus, string> = { NONE: "", PENDING: "gold", ACTIVE: "green", SUSPENDED: "red" };
const SHOP_LABEL: Record<ShopStatus, string> = { NONE: "No shop", PENDING: "Waiting approval", ACTIVE: "Selling", SUSPENDED: "Shop suspended" };

export default async function Users({ searchParams }: { searchParams: Promise<{ shop?: string; status?: string; q?: string }> }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const q = sp.q?.slice(0, 80);
  const where: Prisma.UserWhereInput = {
    ...(["PENDING", "ACTIVE", "SUSPENDED"].includes(sp.shop ?? "") ? { shopStatus: sp.shop as ShopStatus } : {}),
    ...(sp.status === "SUSPENDED" ? { status: "SUSPENDED" } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { businessName: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } : {}),
  };
  const users = await db.user.findMany({ where, orderBy: { createdAt: "desc" }, take: 200, include: { _count: { select: { products: true, purchases: true, sales: true } } } });
  const tabs: [string, string][] = [["", "All"], ["shop=PENDING", "Shops waiting"], ["shop=ACTIVE", "Sellers"], ["shop=SUSPENDED", "Shops suspended"], ["status=SUSPENDED", "Accounts suspended"]];
  const cur = sp.shop ? `shop=${sp.shop}` : sp.status ? `status=${sp.status}` : "";
  return (
    <>
      <div className="page-head">
        <div><h1>Users</h1><p>Every member can buy. Approve shops before their products go public.</p></div>
        <form className="row" action="/admin/users"><input className="input" name="q" placeholder="Name, email, phone or business" defaultValue={q} aria-label="Search users" /><button className="btn ghost sm">Search</button></form>
      </div>
      <div className="tabsbar">{tabs.map(([t, l]) => <a key={t} href={`/admin/users${t ? `?${t}` : ""}`} className={cur === t ? "on" : undefined}>{l}</a>)}</div>
      <div className="card table-wrap">
        <table className="t">
          <thead><tr><th>Member</th><th>Shop</th><th>Location</th><th>Activity</th><th>Joined</th><th>Account</th><th></th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} id={`u-${u.id}`}>
                <td><strong>{u.businessName || u.name}</strong><div className="tiny muted">{u.businessName ? `${u.name} · ` : ""}{u.email} · {u.phone}{u.phoneVerifiedAt ? " ✓" : ""}</div></td>
                <td>{u.role === "ADMIN" ? <span className="badge">admin</span> : <span className={`badge ${SHOP_TONE[u.shopStatus]}`}>{SHOP_LABEL[u.shopStatus]}</span>}</td>
                <td className="small">{[u.district, u.province].filter(Boolean).join(", ") || "-"}</td>
                <td className="small muted">{u.role === "ADMIN" ? "-" : [u._count.purchases > 0 && `${u._count.purchases} bought`, u.shopStatus !== "NONE" && `${u._count.products} ${u._count.products === 1 ? "product" : "products"} · ${u._count.sales} sold`].filter(Boolean).join(" · ") || "New"}</td>
                <td className="small muted nowrap">{formatDate(u.createdAt)}</td>
                <td><span className={`badge ${u.status === "ACTIVE" ? "green" : "red"}`}>{u.status.toLowerCase()}</span></td>
                <td>
                  <div className="actions">
                    {u.shopStatus !== "NONE" && <a className="btn ghost sm" href={`/s/${u.id}`}>Shop</a>}
                    {u.role !== "ADMIN" && u.shopStatus !== "NONE" && (
                      <form action={setShopStatus}>
                        <input type="hidden" name="id" value={u.id} />
                        <input type="hidden" name="to" value={u.shopStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE"} />
                        <button className={`btn sm ${u.shopStatus === "ACTIVE" ? "danger" : ""}`}>{u.shopStatus === "PENDING" ? "Approve shop" : u.shopStatus === "ACTIVE" ? "Suspend shop" : "Reopen shop"}</button>
                      </form>
                    )}
                    {u.id !== me.id && u.role !== "ADMIN" && (
                      <form action={setUserStatus}>
                        <input type="hidden" name="id" value={u.id} />
                        <input type="hidden" name="to" value={u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE"} />
                        <button className={`btn sm ${u.status === "ACTIVE" ? "danger" : "ghost"}`}>{u.status === "ACTIVE" ? "Suspend account" : "Restore account"}</button>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {users.length === 0 && <tr><td colSpan={7} className="muted">No users match.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
