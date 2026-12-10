import { notFound } from "next/navigation";
import { requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { categoryTree } from "@/lib/catalog";
import { centsToInput } from "@/lib/money";
import { deleteProduct } from "@/actions/products";
import { ProductForm } from "@/components/ProductForm";

export const metadata = { title: "Edit product" };

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireShop();
  const p = await db.product.findFirst({ where: { id: (await params).id.slice(0, 40), sellerId: user.id }, include: { tiers: { orderBy: { minQuantity: "asc" } } } });
  if (!p) notFound();
  const cats = await categoryTree();
  return (
    <>
      <div className="page-head"><div><h1>Edit product</h1><p><a href={`/p/${p.id}`}>See it as buyers do</a></p></div></div>
      {p.status === "SUSPENDED" && <p className="notice err">An admin suspended this product. Contact support to have it reviewed.</p>}
      <ProductForm cats={cats} defaults={{ province: "", district: "" }} p={{
        id: p.id, title: p.title, description: p.description, categoryId: p.categoryId, subcategoryId: p.subcategoryId, price: centsToInput(p.priceCents),
        unit: p.unit, minQuantity: p.minQuantity, stock: p.stock, province: p.province ?? "", district: p.district ?? "",
        harvestDate: p.harvestDate ? p.harvestDate.toISOString().slice(0, 10) : "", images: p.images, status: p.status,
        currency: p.currency, tiers: p.tiers.map((t) => ({ minQuantity: t.minQuantity, price: centsToInput(t.priceCents) })),
      }} />
      <form action={deleteProduct} className="section">
        <input type="hidden" name="id" value={p.id} />
        <button className="btn danger">Delete product</button>
        <p className="tiny muted">Products that were ordered before are hidden instead, so old orders stay complete.</p>
      </form>
    </>
  );
}
