import { requireBuyer } from "@/lib/auth";
import { loadCart } from "@/lib/cart";
import { formatMoney, formatTotals } from "@/lib/money";
import { removeFromCart, setCartQty } from "@/actions/cart";
import { Empty } from "@/components/ProductCard";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Your cart" };

export default async function Cart() {
  const user = await requireBuyer("/cart");
  const cart = await loadCart(user.id);
  if (cart.items.length === 0) {
    return <div className="wrap section"><Empty icon="cart" title="Your cart is empty"><p>Find something fresh on the market.</p><a className="btn" href="/market">Go to the market</a></Empty></div>;
  }
  return (
    <div className="wrap section">
      <div className="page-head"><div><h1>Your cart</h1><p>{cart.items.length} {cart.items.length === 1 ? "item" : "items"} from {cart.groups.length} {cart.groups.length === 1 ? "supplier" : "suppliers"}</p></div></div>
      {cart.problems.map((p) => <p key={p.id} className="notice warn">{p.msg}</p>)}
      <div className="two-col">
        <div>
          {cart.groups.map((g) => (
            <div key={g.key} className="card seller-group">
              <div className="panel-head"><h3><Icon name="store" className="ic-sm" /> {g.seller.businessName || g.seller.name}</h3><span className="small muted">{formatMoney(g.subtotal, g.currency)}</span></div>
              {g.items.map((it) => (
                <div key={it.productId} className="line">
                  {it.product.images[0] ? <img src={it.product.images[0]} alt="" width={84} height={70} loading="lazy" /> : <div className="noimg"><Icon name="image" /></div>}
                  <div>
                    <h3><a href={`/p/${it.productId}`}>{it.product.title}</a></h3>
                    <div className="small muted">{formatMoney(it.unitPriceCents, it.product.currency)} per {it.product.unit}{it.bulk && <span className="badge green">Bulk price</span>}</div>
                    {!it.bulk && it.product.tiers[0] && <div className="tiny muted">{formatMoney(it.product.tiers[0].priceCents, it.product.currency)} each from {it.product.tiers[0].minQuantity} {it.product.unit}</div>}
                  </div>
                  <div className="end row">
                    <form action={setCartQty} className="row">
                      <input type="hidden" name="productId" value={it.productId} />
                      <label className="sr-only" htmlFor={`q-${it.productId}`}>Quantity</label>
                      <input id={`q-${it.productId}`} className="input qty-in" name="quantity" type="number" min={0} max={it.product.stock || 1} defaultValue={it.quantity} />
                      <button className="btn ghost sm">Update</button>
                    </form>
                    <strong className="nowrap">{formatMoney(it.lineCents, it.product.currency)}</strong>
                    <form action={removeFromCart}><input type="hidden" name="productId" value={it.productId} /><button className="link-btn danger" aria-label={`Remove ${it.product.title}`}><Icon name="trash" className="ic-sm" /></button></form>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
        <aside className="card pad sticky">
          <h3>Summary</h3>
          <div className="sum">
            <div><span>Items</span><span>{formatTotals(cart.totals)}</span></div>
            <div><span>Delivery</span><span className="muted">Quoted by the supplier</span></div>
            <div className="total"><span>Total</span><span>{formatTotals(cart.totals)}</span></div>
          </div>
          <p className="small muted">{cart.groups.length > 1 ? `This becomes ${cart.groups.length} orders, one per supplier.` : "Choose delivery or collection at checkout. If delivery costs extra, the supplier tells you the fee and you approve it first."}</p>
          {cart.problems.length > 0 ? <button className="btn block lg" disabled>Fix the items above</button> : <a className="btn block lg" href="/checkout">Checkout<Icon name="arrow" /></a>}
        </aside>
      </div>
    </div>
  );
}
