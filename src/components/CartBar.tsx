"use client";

import Link from "next/link";
import { useCart } from "@/lib/cart";
import { useL } from "@/lib/i18n";

/**
 * The menu's checkout bar. It floats just above the tab bar and only appears
 * once something is in the cart for this department.
 */
export function CartBar({ department }: { department: string }) {
  const l = useL();
  const items = useCart((s) => s.items);
  const mine = items.filter((i) => i.department === department);
  const count = mine.reduce((n, i) => n + i.quantity, 0);
  const total = mine.reduce((n, i) => n + i.menuItem.price * i.quantity, 0);
  if (count === 0) return null;
  return (
    <div className="lg-float lg-materialize" data-above-tabbar="" style={{ viewTransitionName: "action-bar" }}>
      <Link
        href={`/checkout?dept=${department}`}
        transitionTypes={["nav-forward"]}
        data-dept={department}
        className="lg-glass-prominent lg-btn w-full !min-h-[56px] !justify-between !pl-5 !pr-5"
      >
        <span className="flex items-center gap-2 text-[15px] font-semibold">
          <span key={count} className="min-w-7 h-7 px-2 rounded-full bg-white/25 grid place-items-center text-[14px] font-bold tabular-nums animate-cart-pop">{count}</span>
          {l("去結帳", "Checkout")}
        </span>
        <span className="text-[19px] font-bold tabular-nums" style={{ fontFamily: "var(--font-rounded)" }}>${total}</span>
      </Link>
    </div>
  );
}
