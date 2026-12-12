"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useMyOrders, isCurrent, type MyOrder } from "@/lib/my-orders";
import { useNow } from "@/lib/use-now";
import { useL } from "@/lib/i18n";
import { DEPT_LABEL, type Dept } from "@/lib/business";
import { haptic } from "@/lib/haptic";

/**
 * A Dynamic Island for the web app: a black pill at the top of the screen that
 * shows the student's live order, with its status updating as the counter
 * moves it along. Tap it to open a card with progress and pickup time.
 *
 * It sits just under the status bar and the page headers move down to make
 * room. It never goes into the status bar itself: iOS blurs that strip and
 * draws the clock and battery over it. (A true Live Activity on the lock
 * screen needs a native iOS app.)
 */

// Most urgent first: an order you can collect now beats one still cooking.
const PRIORITY: Record<string, number> = { ready: 0, confirmed: 1, pending: 2, awaiting_payment: 3 };
const STEP: Record<string, number> = { awaiting_payment: 0, pending: 0, confirmed: 1, ready: 2 };
const HIDDEN = ["/order/", "/admin", "/receiver", "/pos", "/login", "/register", "/onboarding"];

// Same short pickup number the order page and the counter screen show.
function shortNumber(o: MyOrder) {
  return `#${o.orderNumber.length > 6 ? o.orderNumber.slice(-4) : o.orderNumber}`;
}

export function OrderIsland() {
  const l = useL();
  const pathname = usePathname() || "/";
  const now = useNow();
  const { orders } = useMyOrders();
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const seenReady = useRef<Set<string> | null>(null);

  const hiddenHere = HIDDEN.some((p) => pathname.startsWith(p));
  const live = now && orders
    ? orders.filter((o) => isCurrent(o, now)).sort((a, b) => (PRIORITY[a.status] ?? 9) - (PRIORITY[b.status] ?? 9))
    : [];
  const order = live[0];
  const visible = !!order && !hiddenHere;

  const statusText = (s: string) =>
    s === "ready" ? l("可取餐", "Ready")
    : s === "confirmed" ? l("準備中", "Preparing")
    : s === "awaiting_payment" ? l("待付款", "Unpaid")
    : l("待確認", "Waiting");

  // Pop the card open for a few seconds when an order turns ready.
  const readyKey = live.filter((o) => o.status === "ready").map((o) => o.id).join(",");
  useEffect(() => {
    if (!orders) return;
    const ready = new Set(readyKey ? readyKey.split(",") : []);
    const before = seenReady.current;
    seenReady.current = ready;
    if (!before || hiddenHere) return; // first load: nothing "just" became ready
    if (![...ready].some((id) => !before.has(id))) return;
    const t1 = setTimeout(() => { setOpen(true); haptic([18, 60, 18]); }, 0);
    const t2 = setTimeout(() => setOpen(false), 5200);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [readyKey, orders, hiddenHere]);

  // Tap outside or press Escape to close.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  // Give the page headers room below the pill.
  useEffect(() => {
    if (!visible) return;
    const root = document.documentElement;
    root.style.setProperty("--island-space", "44px");
    return () => { root.style.removeProperty("--island-space"); };
  }, [visible]);

  if (!visible) return null;

  const expanded = open;
  const step = STEP[order.status] ?? 0;
  const extra = live.length - 1;
  const dept = DEPT_LABEL[order.department as Dept] || "";
  const items = order.itemCount > 1
    ? l(`${order.firstItem} 等 ${order.itemCount} 件`, `${order.firstItem} + ${order.itemCount - 1} more`)
    : order.firstItem;
  const steps = [l("已送出", "Sent"), l("準備中", "Preparing"), l("可取餐", "Ready")];

  return (
    <div
      ref={boxRef}
      className="oi"
      data-open={expanded ? "true" : "false"}
      data-s={order.status}
      style={{ viewTransitionName: "order-island" } as CSSProperties}
    >
      <div aria-live="polite" className="sr-only">
        {l(`訂單 ${order.orderNumber}：${statusText(order.status)}`, `Order ${order.orderNumber}: ${statusText(order.status)}`)}
      </div>

      {/* Compact pill */}
      <button
        type="button"
        className="oi-compact"
        aria-expanded={expanded}
        aria-label={l(`訂單 ${order.orderNumber}，${statusText(order.status)}，點一下看進度`, `Order ${order.orderNumber}, ${statusText(order.status)}. Tap for progress`)}
        tabIndex={expanded ? -1 : 0}
        onClick={() => setOpen(true)}
      >
        <span className="oi-lead">
          <span className="oi-dot" />
          <span className="oi-num">{shortNumber(order)}</span>
        </span>
        <span className="oi-trail">
          <span className="oi-status">{statusText(order.status)}</span>
          {extra > 0 && <span className="oi-more">+{extra}</span>}
        </span>
      </button>

      {/* Expanded card */}
      <div className="oi-card" aria-hidden={!expanded}>
        <button type="button" className="oi-card-top" tabIndex={expanded ? 0 : -1} onClick={() => setOpen(false)} aria-label={l("收起", "Collapse")}>
          <span className="oi-card-num">{shortNumber(order)}<span className="oi-card-dept">{dept}</span></span>
          <span className="oi-card-status"><span className="oi-dot" />{statusText(order.status)}</span>
        </button>
        <div className="oi-steps" style={{ "--step": step } as CSSProperties}>
          {steps.map((s, i) => (
            <div key={s} className="oi-step" data-done={i < step || (i === step && order.status === "ready") ? "" : undefined} data-current={i === step && order.status !== "ready" ? "" : undefined}>
              <span className="oi-step-bar" />
              <span className="oi-step-label">{s}</span>
            </div>
          ))}
        </div>
        <div className="oi-card-foot">
          <div className="min-w-0">
            <p className="oi-items">{items}</p>
            <p className="oi-time">
              {order.pickupTime ? l(`取餐時間 ${order.pickupTime}`, `Pickup ${order.pickupTime}`) : l("取餐時間未定", "Pickup time not set")}
              {extra > 0 && <span>{l(` · 還有 ${extra} 筆進行中`, ` · ${extra} more in progress`)}</span>}
            </p>
          </div>
          <Link
            href={`/order/${order.id}`}
            transitionTypes={["nav-forward"]}
            className="oi-link"
            tabIndex={expanded ? 0 : -1}
            onClick={() => setOpen(false)}
          >
            {l("查看訂單", "View")}
          </Link>
        </div>
      </div>
    </div>
  );
}
