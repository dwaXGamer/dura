import { requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { categoryTree } from "@/lib/catalog";
import { ProductForm } from "@/components/ProductForm";

export const metadata = { title: "Add product" };

export default async function NewProduct() {
  const user = await requireShop();
  const [cats, me] = await Promise.all([categoryTree(), db.user.findUnique({ where: { id: user.id }, select: { province: true, district: true } })]);
  return (
    <>
      <div className="page-head"><div><h1>Add a product</h1><p>Takes about two minutes.</p></div></div>
      <ProductForm cats={cats} defaults={{ province: me?.province ?? "", district: me?.district ?? "" }} />
    </>
  );
}
