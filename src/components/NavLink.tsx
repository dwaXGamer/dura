"use client";

import { usePathname } from "next/navigation";
import { Icon } from "./Icon";

export function NavLink({ href, icon, children, label, badge, className, exact }: {
  href: string; icon?: string; children?: React.ReactNode; label?: string; badge?: number; className?: string; exact?: boolean;
}) {
  const path = usePathname();
  const on = exact ? path === href : path === href || path.startsWith(href + "/");
  return (
    <a href={href} className={[className, on ? "on" : ""].filter(Boolean).join(" ") || undefined} aria-current={on ? "page" : undefined} aria-label={label}>
      {icon && <Icon name={icon} />}
      {children}
      {badge ? <span className="dot">{badge > 99 ? "99+" : badge}</span> : null}
    </a>
  );
}
