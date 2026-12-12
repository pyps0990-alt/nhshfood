"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useL } from "@/lib/i18n";

const TABS = [
  {
    href: "/",
    zh: "首頁",
    en: "Home",
    match: (p: string) => p === "/",
    icon: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  },
  {
    href: "/menu",
    zh: "菜單",
    en: "Menu",
    match: (p: string) => p.startsWith("/menu") || p.startsWith("/breakfast") || p.startsWith("/lunch") || p.startsWith("/checkout"),
    icon: <><path d="M4 3v8a3 3 0 0 0 3 3v7M10 3v8a3 3 0 0 1-3 3M7 3v5" /><path d="M20 15V3a4 4 0 0 0-4 4v6a2 2 0 0 0 2 2h2zm0 0v6" /></>,
  },
  {
    href: "/orders",
    zh: "訂單",
    en: "Orders",
    match: (p: string) => p.startsWith("/orders") || p.startsWith("/order/"),
    icon: <><rect x="5" y="3" width="14" height="18" rx="2.5" /><path d="M9 8h6M9 12h6M9 16h4" /></>,
  },
  {
    href: "/me",
    zh: "我的",
    en: "Me",
    match: (p: string) => ["/me", "/wallet", "/settings", "/profile"].some((h) => p.startsWith(h)),
    icon: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  },
] as const;

/**
 * Floating Liquid Glass tab bar (iOS 26/27). Minimizes when the user
 * scrolls down to give content more room, and expands on scroll up.
 */
export function TabBar() {
  const pathname = usePathname();
  const [minimized, setMinimized] = useState(false);
  const lastY = useRef(0);

  useEffect(() => {
    lastY.current = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - lastY.current;
      if (Math.abs(dy) < 6) return;
      setMinimized(dy > 0 && y > 80);
      lastY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const l = useL();
  const activeIndex = Math.max(0, TABS.findIndex((t) => t.match(pathname)));

  return (
    <nav
      aria-label="主要導覽"
      data-min={minimized}
      className="ios-tabbar lg-glass lg-materialize"
      style={{ "--tab-count": TABS.length, "--tab-index": activeIndex, viewTransitionName: "tabbar" } as React.CSSProperties}
    >
      {/* Its own transition name lets the lens glide to the new tab while the page changes. */}
      <span className="ios-tabbar-lens" aria-hidden="true" style={{ viewTransitionName: "tab-lens" }} />
      {TABS.map((t, i) => {
        const active = i === activeIndex;
        return (
          <Link key={t.href} href={t.href} transitionTypes={["tab"]} aria-current={active ? "page" : undefined} className="ios-tab" data-active={active}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {t.icon}
            </svg>
            <span className="ios-tab-label">{l(t.zh, t.en)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
