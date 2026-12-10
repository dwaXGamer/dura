"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";

// The "Menu" item in the bottom bar. A plain <details>, so it works without JS;
// the script only closes it on an outside tap, on Escape and after navigating.
export function MoreMenu({ dot, children }: { dot: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  useEffect(() => { if (ref.current) ref.current.open = false; }, [path]);
  useEffect(() => {
    const close = (e: Event) => {
      const d = ref.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !d.contains(e.target as Node)) d.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
  }, []);
  return (
    <details className="more" ref={ref}>
      <summary aria-label="Menu, everything on Dura">
        <Icon name="menu" />
        <span>Menu</span>
        {dot > 0 && <span className="dot more-dot">{dot > 99 ? "99+" : dot}</span>}
      </summary>
      <div className="more-pop">{children}</div>
    </details>
  );
}
