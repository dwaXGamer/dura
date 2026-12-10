import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { saveCategory, toggleCategory } from "@/actions/admin";

export const metadata = { title: "Categories" };

export default async function Categories() {
  await requireAdmin();
  const all = await db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { products: true, subProducts: true } } } });
  const top = all.filter((c) => !c.parentId);
  const Row = ({ c, sub }: { c: (typeof all)[number]; sub?: boolean }) => (
    <tr>
      <td>
        <form action={saveCategory} className="row">
          <input type="hidden" name="id" value={c.id} />
          {sub && <span className="muted">└</span>}
          <input className="input" name="name" defaultValue={c.name} aria-label="Category name" />
          <button className="btn ghost sm">Rename</button>
        </form>
      </td>
      <td className="small muted">{sub ? c._count.subProducts : c._count.products} products</td>
      <td><span className={`badge ${c.active ? "green" : ""}`}>{c.active ? "shown" : "hidden"}</span></td>
      <td><form action={toggleCategory}><input type="hidden" name="id" value={c.id} /><button className="btn ghost sm">{c.active ? "Hide" : "Show"}</button></form></td>
    </tr>
  );
  return (
    <>
      <div className="page-head"><div><h1>Categories</h1><p>Hidden categories disappear from menus and forms. Existing products keep them.</p></div></div>
      <form action={saveCategory} className="card pad row">
        <input className="input grow" name="name" placeholder="New category name" required aria-label="New category name" />
        <select className="input" name="parentId" aria-label="Parent" defaultValue="">
          <option value="">Top level</option>
          {top.map((c) => <option key={c.id} value={c.id}>Inside {c.name}</option>)}
        </select>
        <button className="btn">Add</button>
      </form>
      <div className="card table-wrap section-xs">
        <table className="t"><tbody>
          {top.map((c) => [<Row key={c.id} c={c} />, ...all.filter((s) => s.parentId === c.id).map((s) => <Row key={s.id} c={s} sub />)])}
        </tbody></table>
      </div>
    </>
  );
}
