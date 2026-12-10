"use client";

import { usePathname } from "next/navigation";
import { Icon } from "./Icon";

export function DashSide({ title, links }: { title: string; links: { href: string; label: string; icon: string; count?: number; exact?: boolean }[] }) {
  const path = usePathname();
  return (
    <nav className="side" aria-label={title}>
      <div className="side-title">{title}</div>
      {links.map((l) => {
        const on = l.exact ? path === l.href : path === l.href || path.startsWith(l.href + "/");
        return (
          <a key={l.href} href={l.href} className={on ? "on" : undefined} aria-current={on ? "page" : undefined}>
            <Icon name={l.icon} />{l.label}{l.count ? <span className="count">{l.count}</span> : null}
          </a>
        );
      })}
    </nav>
  );
}
