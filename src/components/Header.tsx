import { canBuy, currentUser, hasShop } from "@/lib/auth";
import { headerCounts } from "@/lib/counts";
import { initials } from "@/lib/text";
import { logout } from "@/actions/auth";
import { Icon } from "./Icon";
import { NavLink } from "./NavLink";
import { BottomNav } from "./BottomNav";
import { SITE } from "@/lib/site";

export function Logo({ light }: { light?: boolean }) {
  return (
    <a href="/" className={light ? "logo light" : "logo"} aria-label={`${SITE.name} home`}>
      <svg className="logo-mark" viewBox="0 0 40 40" aria-hidden="true"><path className="lm-roof" d="M4 19C4 10 11 3 20 3s16 7 16 16Z" /><path className="lm-body" d="M7 21h26l-2 16H9Z" /><path className="lm-door" d="M17 37v-7a3 3 0 0 1 6 0v7Z" /></svg>
      <span className="logo-word">dura</span>
    </a>
  );
}

function SearchBox({ id }: { id: string }) {
  return (
    <form className="search" action="/market" role="search">
      <Icon name="search" />
      <label htmlFor={id} className="sr-only">Search the market</label>
      <input id={id} name="q" type="search" placeholder="Search maize, goats, fertiliser..." autoComplete="off" />
    </form>
  );
}

export async function Header() {
  const user = await currentUser();
  const counts = user ? await headerCounts(user.id) : { cart: 0, messages: 0, notes: 0 };
  const isBuyer = !user || canBuy(user);
  const seller = !!user && hasShop(user);
  const admin = user?.role === "ADMIN";

  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <header className="top">
        <div className="wrap bar glass">
          <Logo />
          <nav className="links" aria-label="Main">
            <NavLink href="/" exact>Home</NavLink>
            <NavLink href="/market">Market</NavLink>
            {admin ? <NavLink href="/admin">Admin</NavLink>
              : seller ? <NavLink href="/sell">My shop</NavLink>
              : <NavLink href="/sell/join">Sell</NavLink>}
            {user && !admin ? <NavLink href={seller ? "/orders" : "/me"}>{seller ? "My purchases" : "My Dura"}</NavLink> : <NavLink href="/how-it-works">How it works</NavLink>}
          </nav>
          <SearchBox id="q-top" />
          <nav className="nav" aria-label="Account">
            {user && (
              <NavLink href="/messages" className="hide-sm" icon="chat" label="Messages" badge={counts.messages} />
            )}
            {isBuyer && <NavLink href="/cart" icon="cart" label="Cart" badge={counts.cart} />}
            {user ? (
              <details className="menu">
                <summary aria-label="Account menu">
                  {user.avatarUrl ? <img className="avatar" src={user.avatarUrl} alt="" width={32} height={32} /> : <span className="avatar">{initials(user.name)}</span>}
                  {counts.notes > 0 && <span className="dot">{counts.notes}</span>}
                </summary>
                <div className="menu-pop">
                  <div className="who"><strong>{user.businessName || user.name}</strong><span className="small muted">{user.email}</span></div>
                  {admin && <a href="/admin">Admin</a>}
                  {seller && <a href="/sell">My shop</a>}
                  {!admin && <a href="/me">My Dura</a>}
                  {!admin && <a href="/orders">My orders</a>}
                  <a href="/notifications">Notifications{counts.notes > 0 ? ` (${counts.notes})` : ""}</a>
                  <a href="/messages">Messages{counts.messages > 0 ? ` (${counts.messages})` : ""}</a>
                  {seller && <a href={`/s/${user.id}`}>View my storefront</a>}
                  {!admin && !seller && <a href="/sell/join">Open a shop</a>}
                  <a href="/account">Account settings</a>
                  <form action={logout}><button type="submit">Sign out</button></form>
                </div>
              </details>
            ) : (
              <>
                <a className="signin" href="/login">Sign in</a>
                <a className="btn sm hide-xs" href="/register">Create account</a>
              </>
            )}
          </nav>
        </div>
        <div className="wrap mobile-search"><SearchBox id="q-mobile" /></div>
      </header>
      <BottomNav user={user} counts={counts} />
    </>
  );
}
