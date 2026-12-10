"use client";

import { useActionState, useState } from "react";
import { saveProduct } from "@/actions/products";
import { EMPTY } from "@/lib/form";
import { PROVINCES, UNITS } from "@/lib/zw";
import { CURRENCIES } from "@/lib/money";
import { MAX_TIERS } from "@/lib/pricing";

type Cat = { id: number; name: string; children: { id: number; name: string }[] };
type P = { id: string; title: string; description: string; categoryId: number; subcategoryId: number | null; price: string; unit: string; minQuantity: number; stock: number; province: string; district: string; harvestDate: string; images: string[]; status: string; currency: string; tiers: { minQuantity: number; price: string }[] };

export function ProductForm({ cats, p, defaults }: { cats: Cat[]; p?: P; defaults: { province: string; district: string } }) {
  const [state, action, pending] = useActionState(saveProduct, EMPTY);
  const f = { title: p?.title ?? "", description: p?.description ?? "", categoryId: String(p?.categoryId ?? ""), subcategoryId: String(p?.subcategoryId ?? ""), price: p?.price ?? "", unit: p?.unit ?? "kg", minQuantity: String(p?.minQuantity ?? 1), stock: String(p?.stock ?? ""), province: p?.province ?? defaults.province, district: p?.district ?? defaults.district, harvestDate: p?.harvestDate ?? "", currency: p?.currency ?? "USD",
    ...Object.fromEntries(Array.from({ length: MAX_TIERS }, (_, i) => [[`tierQty${i}`, String(p?.tiers[i]?.minQuantity ?? "")], [`tierPrice${i}`, p?.tiers[i]?.price ?? ""]]).flat()),
    ...state.fields } as Record<string, string>;
  const [catId, setCatId] = useState(f.categoryId);
  const [previews, setPreviews] = useState<string[]>([]);
  const subs = cats.find((c) => String(c.id) === catId)?.children ?? [];

  return (
    <form action={action} className="stack">
      {state.message && <p className="notice err" role="alert">{state.message}</p>}
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="card pad">
        <h2>Basics</h2>
        <div className="field"><label htmlFor="title">Product name</label><input id="title" name="title" maxLength={140} placeholder="e.g. Grade A white maize" defaultValue={f.title} required /></div>
        <div className="grid2">
          <div className="field">
            <label htmlFor="categoryId">Category</label>
            <select id="categoryId" name="categoryId" value={catId} onChange={(e) => setCatId(e.target.value)} required>
              <option value="">Choose...</option>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="subcategoryId">Type (optional)</label>
            <select id="subcategoryId" name="subcategoryId" defaultValue={f.subcategoryId} key={catId} disabled={subs.length === 0}>
              <option value="">{subs.length ? "Choose..." : "None"}</option>
              {subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        </div>
        <div className="field"><label htmlFor="description">Description</label><textarea id="description" name="description" maxLength={4000} rows={6} placeholder="Variety, size or grade, how it was grown or kept, delivery or collection options" defaultValue={f.description} required /></div>
      </div>

      <div className="card pad">
        <h2>Price and stock</h2>
        <div className="grid3">
          <div className="field"><label htmlFor="price">Price</label><input id="price" name="price" inputMode="decimal" placeholder="12.50" defaultValue={f.price} required /></div>
          <div className="field">
            <label htmlFor="currency">Currency</label>
            <select id="currency" name="currency" defaultValue={f.currency}>{CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}</select>
          </div>
          <div className="field">
            <label htmlFor="unit">Per</label>
            <select id="unit" name="unit" defaultValue={f.unit}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
          </div>
        </div>
        <div className="grid3">
          <div className="field"><label htmlFor="stock">In stock</label><input id="stock" name="stock" type="number" min={0} inputMode="numeric" defaultValue={f.stock} required /></div>
          <div className="field"><label htmlFor="minQuantity">Minimum order</label><input id="minQuantity" name="minQuantity" type="number" min={1} defaultValue={f.minQuantity} /></div>
          <div className="field"><label htmlFor="harvestDate">Harvest date (optional)</label><input id="harvestDate" name="harvestDate" type="date" defaultValue={f.harvestDate} /></div>
        </div>
        <h3>Bulk prices (optional)</h3>
        <p className="small muted">A lower price per unit for bigger orders. Example: from 50 kg at 0.40 each.</p>
        {Array.from({ length: MAX_TIERS }, (_, i) => (
          <div key={i} className="grid2 tier-row">
            <div className="field"><label htmlFor={`tierQty${i}`}>From quantity</label><input id={`tierQty${i}`} name={`tierQty${i}`} type="number" min={2} inputMode="numeric" defaultValue={f[`tierQty${i}`]} /></div>
            <div className="field"><label htmlFor={`tierPrice${i}`}>Price each</label><input id={`tierPrice${i}`} name={`tierPrice${i}`} inputMode="decimal" defaultValue={f[`tierPrice${i}`]} /></div>
          </div>
        ))}
      </div>

      <div className="card pad">
        <h2>Photos</h2>
        <p className="small muted">Up to 6. The first photo is the cover. Clear photos in daylight sell best.</p>
        {p && p.images.length > 0 && (
          <>
            <div className="imgs">
              {p.images.map((src, i) => (
                <label key={src} title="Tick to remove">
                  <img src={src} alt={`Photo ${i + 1}`} width={110} height={110} />
                  <input type="checkbox" name="removeImage" value={src} aria-label={`Remove photo ${i + 1}`} />
                  <span className="cap">{i === 0 ? "Cover · " : ""}tick to remove</span>
                </label>
              ))}
            </div>
          </>
        )}
        {previews.length > 0 && <div className="imgs">{previews.map((src) => <label key={src}><img src={src} alt="New photo" width={110} height={110} /><span className="cap">New</span></label>)}</div>}
        <div className="field">
          <label htmlFor="images">Add photos</label>
          <input id="images" name="images" type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple
            onChange={(e) => { previews.forEach((u) => URL.revokeObjectURL(u)); setPreviews(Array.from(e.target.files ?? []).map((file) => URL.createObjectURL(file))); }} />
        </div>
      </div>

      <div className="card pad">
        <h2>Location</h2>
        <div className="grid2">
          <div className="field">
            <label htmlFor="province">Province</label>
            <select id="province" name="province" defaultValue={f.province}><option value="">Same as my shop</option>{PROVINCES.map((x) => <option key={x}>{x}</option>)}</select>
          </div>
          <div className="field"><label htmlFor="district">Town or district</label><input id="district" name="district" defaultValue={f.district} /></div>
        </div>
      </div>

      <div className="row">
        <button className="btn lg" name="intent" value="publish" disabled={pending}>{pending ? "Saving..." : p?.status === "PUBLISHED" ? "Save changes" : "Publish"}</button>
        <button className="btn ghost lg" name="intent" value="draft" disabled={pending}>{p?.status === "PUBLISHED" ? "Unpublish and save as draft" : "Save as draft"}</button>
      </div>
    </form>
  );
}
