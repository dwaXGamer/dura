import { canBuy, hasShop, type SessionUser } from "@/lib/auth";
import { logout } from "@/actions/auth";
import { NavLink } from "./NavLink";
import { MoreMenu } from "./MoreMenu";

type Counts = { cart: number; messages: number; notes: number };
type Item = { href: string; icon: string; label: string; badge?: number; exact?: boolean; wide?: boolean };
type Group = { title: string; links: { href: string; label: string; count?: number }[] };

// Floating glass menu at the bottom of every page, like the old site's bottom bar.
// Items marked "wide" only show on bigger screens. Everything is also in Menu.
function items(user: SessionUser | null, c: Counts): Item[] {
  if (!user) return [
    { href: "/", icon: "home", label: "Home", exact: true },
    { href: "/market", icon: "store", label: "Market" },
    { href: "/cart", icon: "cart", label: "Cart", badge: c.cart },
    { href: "/sell/join", icon: "sprout", label: "Sell" },
    { href: "/login", icon: "user", label: "Sign in" },
  ];
  if (user.role === "ADMIN") return [
    { href: "/admin", icon: "grid", label: "Dashboard", exact: true },
    { href: "/admin/users", icon: "users", label: "Users" },
    { href: "/admin/products", icon: "box", label: "Products", wide: true },
    { href: "/admin/disputes", icon: "shield", label: "Disputes", wide: true },
    { href: "/admin/orders", icon: "list", label: "Orders" },
    { href: "/messages", icon: "chat", label: "Messages", badge: c.messages },
    { href: "/notifications", icon: "bell", label: "Alerts", badge: c.notes, wide: true },
  ];
  if (hasShop(user)) return [
    { href: "/sell", icon: "grid", label: "My shop", exact: true },
    { href: "/sell/products", icon: "box", label: "Products" },
    { href: "/sell/orders", icon: "list", label: "Sales" },
    { href: "/market", icon: "store", label: "Market", wide: true },
    { href: "/messages", icon: "chat", label: "Messages", badge: c.messages },
    { href: "/notifications", icon: "bell", label: "Alerts", badge: c.notes, wide: true },
    { href: "/account", icon: "user", label: "Profile", wide: true },
  ];
  return [
    { href: "/me", icon: "home", label: "My Dura", exact: true },
    { href: "/market", icon: "store", label: "Market" },
    { href: "/cart", icon: "cart", label: "Cart", badge: c.cart },
    { href: "/orders", icon: "box", label: "Orders" },
    { href: "/messages", icon: "chat", label: "Messages", badge: c.messages, wide: true },
    { href: "/notifications", icon: "bell", label: "Alerts", badge: c.notes, wide: true },
    { href: "/account", icon: "user", label: "Profile", wide: true },
  ];
}

function groups(user: SessionUser | null, c: Counts): Group[] {
  const market: Group = { title: "Market", links: [
    { href: "/", label: "Home" }, { href: "/market", label: "Browse the market" }, { href: "/how-it-works", label: "How it works" },
  ] };
  if (!user) return [market, { title: "Your account", links: [
    { href: "/login", label: "Sign in" }, { href: "/register", label: "Create account" }, { href: "/sell/join", label: "Sell on Dura" }, { href: "/cart", label: "Cart", count: c.cart },
  ] }];
  const inbox: Group = { title: "Inbox", links: [
    { href: "/messages", label: "Messages", count: c.messages }, { href: "/notifications", label: "Notifications", count: c.notes },
  ] };
  if (user.role === "ADMIN") return [{ title: "Admin", links: [
    { href: "/admin", label: "Dashboard" }, { href: "/admin/users", label: "Users" }, { href: "/admin/products", label: "Products" },
    { href: "/admin/categories", label: "Categories" }, { href: "/admin/orders", label: "Orders" }, { href: "/admin/disputes", label: "Disputes" },
    { href: "/admin/reviews", label: "Reviews" }, { href: "/admin/outbox", label: "Message outbox" }, { href: "/admin/activity", label: "Activity log" },
  ] }, inbox, market, { title: "You", links: [{ href: "/account", label: "Account settings" }] }];
  const buying: Group = { title: "Buying", links: [
    { href: "/me", label: "My Dura" }, { href: "/orders", label: "My orders" }, { href: "/cart", label: "Cart", count: c.cart },
    { href: "/me/spending", label: "Spending" }, { href: "/me/reviews", label: "Reviews" }, { href: "/me/shops", label: "Shops near you" },
  ] };
  const you: Group = { title: "You", links: [{ href: "/account", label: "Account settings" }, { href: "/me/help", label: "Help" }] };
  if (hasShop(user)) return [{ title: "My shop", links: [
    { href: "/sell", label: "Dashboard" }, { href: "/sell/products", label: "Products" }, { href: "/sell/products/new", label: "Add a product" },
    { href: "/sell/orders", label: "Sales orders" }, { href: "/sell/reviews", label: "Reviews" }, { href: "/sell/settings", label: "Shop settings" },
    { href: `/s/${user.id}`, label: "View my storefront" },
  ] }, inbox, ...(canBuy(user) ? [buying] : []), you, market];
  return [buying, inbox, { title: "Sell", links: [{ href: "/sell/join", label: "Open a shop" }] }, you, market];
}

export function BottomNav({ user, counts }: { user: SessionUser | null; counts: Counts }) {
  return (
    <nav className="tabs glass" aria-label="Quick menu">
      {items(user, counts).map((i) => (
        <NavLink key={i.href} href={i.href} icon={i.icon} badge={i.badge} exact={i.exact} className={i.wide ? "wide" : undefined}>
          <span>{i.label}</span>
        </NavLink>
      ))}
      <MoreMenu dot={user ? counts.notes : 0}>
        {groups(user, counts).map((g) => (
          <div key={g.title} className="more-group">
            <h3>{g.title}</h3>
            {g.links.map((l) => (
              <a key={l.href + l.label} href={l.href}>{l.label}{l.count ? <b>{l.count > 99 ? "99+" : l.count}</b> : null}</a>
            ))}
          </div>
        ))}
        {user && <form action={logout} className="more-out"><button type="submit">Sign out</button></form>}
      </MoreMenu>
    </nav>
  );
}
