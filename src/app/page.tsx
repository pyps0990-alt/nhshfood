"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { TabBar } from "@/components/glass/TabBar";
import { FoodThumb } from "@/components/FoodThumb";
import { ReorderButton } from "@/components/ReorderButton";
import { isSoldOut } from "@/components/MenuRow";
import { useStudentAuth } from "@/lib/student-auth";
import { useCart } from "@/lib/cart";
import { useMenuItems, prefetchMenu } from "@/lib/hooks";
import { useMyOrders, isCurrent, type MyOrder } from "@/lib/my-orders";
import { defaultDept, isServing, servingLine, taipeiMinutes, DEPTS, type Dept } from "@/lib/business";
import { useL, useMenuTranslate } from "@/lib/i18n";
import { useNow } from "@/lib/use-now";
import { haptic } from "@/lib/haptic";
import type { MenuItem } from "@/types";

const ACTIVE_LABEL: Record<string, [string, string]> = {
  awaiting_payment: ["還沒付款", "Not paid yet"],
  pending: ["等待店家確認", "Waiting for the counter"],
  confirmed: ["店家準備中", "Being prepared"],
  ready: ["可以取餐了", "Ready for pickup"],
};

/**
 * Home: is the counter open, where is my order, and food to tap straight
 * into the cart. Guests can browse; logging in is only needed to order.
 */
export default function Home() {
  const l = useL();
  const tMenu = useMenuTranslate();
  const { student } = useStudentAuth();
  const { orders } = useMyOrders();
  const cartItems = useCart((s) => s.items);
  // Null until the page is running in the browser: anything that depends on
  // the clock renders after hydration.
  const now = useNow();

  const current = useMemo(() => (orders && now ? orders.filter((o) => isCurrent(o, now)) : []), [orders, now]);

  // Recent dishes: the latest few picked-up orders with a different set of dishes.
  const recent = useMemo(() => {
    const seen = new Set<string>();
    const out: MyOrder[] = [];
    for (const o of orders || []) {
      if (o.status !== "picked_up" || !o.items?.length) continue;
      const key = o.department + ":" + o.items.map((i) => `${i.menuItemId}x${i.quantity}`).sort().join(",");
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(o);
      if (out.length === 3) break;
    }
    return out;
  }, [orders]);

  const cartCount = cartItems.reduce((n, i) => n + i.quantity, 0);
  const name = student ? student.displayName || student.studentName : null;
  const m = now ? taipeiMinutes(now) : null;
  const greeting = m === null ? "" : m < 11 * 60 ? l("早安", "Good morning") : m < 18 * 60 ? l("午安", "Good afternoon") : l("晚安", "Good evening");

  return (
    <div className="flex-1 flex flex-col has-tabbar">
      <header className="lg-nav" data-scrolled="false">
        <div className="max-w-lg mx-auto h-[56px] px-4 flex items-center justify-end gap-2">
          {student ? (
            <Link href="/me" transitionTypes={["tab"]} aria-label={l("我的", "Me")} className="w-10 h-10 rounded-full lg-tinted grid place-items-center text-[16px] font-semibold">
              {(name || "?").charAt(0)}
            </Link>
          ) : (
            <Link href="/login" className="lg-btn lg-btn-sm lg-thin lg-ink">{l("登入", "Log in")}</Link>
          )}
        </div>
      </header>

      <main className="flex-1 flex flex-col px-4 max-w-lg mx-auto w-full gap-6">
        <div className="px-1 -mt-2">
          <p className="ios-subhead lg-ink-2 min-h-5">{greeting && (name ? `${greeting}，${name}` : greeting)}</p>
          <h1 className="ios-large-title lg-ink">{l("內湖高中熱食部", "NHSH Cafeteria")}</h1>
        </div>

        {/* Where is my order — the most important thing once you've ordered. */}
        {current.length > 0 && (
          <section className="space-y-2.5">
            {current.slice(0, 2).map((o) => {
              const ready = o.status === "ready";
              return (
                <Link key={o.id} href={`/order/${o.id}`} transitionTypes={["nav-forward"]} className="ios-card flex items-center gap-4 px-4 py-4 active:scale-[0.985] transition-transform"
                  style={ready ? { background: "color-mix(in srgb, var(--sys-green) 14%, var(--sys-bg-2))" } : undefined}>
                  <span className="text-[34px] leading-none font-bold lg-ink tabular-nums" style={{ fontFamily: "var(--font-rounded)" }}>
                    #{String(o.orderNumber).slice(-4)}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block ios-headline" style={{ color: ready ? "var(--sys-green)" : "var(--label)" }}>
                      {l(...(ACTIVE_LABEL[o.status] || [o.status, o.status]))}
                    </span>
                    <span className="block ios-footnote lg-ink-2 truncate">
                      {o.department === "lunch" ? l("午餐部", "Lunch") : l("早餐部", "Breakfast")}
                      {o.pickupTime && ` · ${o.pickupTime}`} · {tMenu(o.firstItem)}{o.itemCount > 1 ? l(` 等 ${o.itemCount} 件`, ` +${o.itemCount - 1}`) : ""}
                    </span>
                  </span>
                  <svg width="8" height="14" viewBox="0 0 8 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="lg-ink-3 shrink-0" aria-hidden="true"><path d="M1 1l6 6-6 6" /></svg>
                </Link>
              );
            })}
            {current.length > 2 && (
              <Link href="/orders" transitionTypes={["tab"]} className="block text-center ios-subhead" style={{ color: "var(--tint)" }}>{l(`還有 ${current.length - 2} 筆進行中`, `${current.length - 2} more in progress`)}</Link>
            )}
          </section>
        )}

        {/* Order from: each counter with whether it's serving now. */}
        <section className="grid grid-cols-2 gap-3">
          {DEPTS.map((d) => <DeptTile key={d} dept={d} now={now} />)}
        </section>

        {cartCount > 0 && (
          <Link href="/checkout" transitionTypes={["nav-forward"]} className="ios-card flex items-center gap-3 px-4 py-3.5">
            <span className="flex-1 ios-body lg-ink">{l(`購物車有 ${cartCount} 件餐點`, `${cartCount} in your cart`)}</span>
            <span className="ios-subhead font-semibold" style={{ color: "var(--tint)" }}>{l("去結帳", "Checkout")}</span>
          </Link>
        )}

        {recent.length > 0 && (
          <section>
            <h2 className="ios-section-header !px-1">{l("最近點過", "Order again")}</h2>
            <div className="lg-list">
              {recent.map((o) => (
                <div key={o.id} className="lg-row">
                  <FoodThumb name={o.firstItem} imageUrl={null} dept={o.department} size={44} />
                  <div className="flex-1 min-w-0">
                    <p className="ios-body lg-ink truncate">{(o.items || []).map((i) => `${tMenu(i.name)}${i.quantity > 1 ? `×${i.quantity}` : ""}`).join("、")}</p>
                    <p className="ios-footnote lg-ink-2">{o.department === "lunch" ? l("午餐部", "Lunch") : l("早餐部", "Breakfast")} · ${o.totalPrice}</p>
                  </div>
                  <ReorderButton order={o} />
                </div>
              ))}
            </div>
          </section>
        )}

        {now && <TodayPicks dept={defaultDept(now)} />}
      </main>
      <TabBar />
    </div>
  );
}

/** Today's picks: the counter's tagged specials first, otherwise the first dishes on the menu. */
function TodayPicks({ dept }: { dept: Dept }) {
  const l = useL();
  const { items: menu, loading } = useMenuItems(dept);
  useEffect(() => { prefetchMenu(dept === "breakfast" ? "lunch" : "breakfast"); }, [dept]);
  const picks = useMemo(() => {
    const avail = menu.filter((i) => !isSoldOut(i));
    const tagged = avail.filter((i) => (i.tags || []).some((t) => t === "daily_special" || t === "promotion"));
    return (tagged.length ? tagged : avail).slice(0, 6);
  }, [menu]);
  return (
    <section>
      <div className="flex items-baseline justify-between px-1 pb-1.5">
        <h2 className="ios-section-header !p-0">
          {l(`今日推薦 · ${dept === "lunch" ? "午餐部" : "早餐部"}`, `Today · ${dept === "lunch" ? "Lunch" : "Breakfast"}`)}
        </h2>
        <Link href={`/menu?dept=${dept}`} transitionTypes={["tab"]} className="ios-subhead" style={{ color: "var(--tint)" }}>{l("看全部", "See all")}</Link>
      </div>
      {loading ? (
        <div className="flex gap-3 overflow-hidden" aria-busy="true">
          {[0, 1, 2].map((i) => <div key={i} className="w-[140px] h-[196px] shrink-0 rounded-[var(--r-card)] bg-[var(--fill-3)] animate-pulse" />)}
        </div>
      ) : picks.length === 0 ? (
        <p className="ios-card px-4 py-5 ios-subhead lg-ink-2">{l("今天的菜單還沒上架", "Today's menu isn't up yet")}</p>
      ) : (
        <div className="flex gap-3 overflow-x-auto scrollbar-none -mx-4 px-4 pb-1">
          {picks.map((item) => <PickCard key={item.id} item={item} dept={dept} />)}
        </div>
      )}
    </section>
  );
}

function DeptTile({ dept, now }: { dept: Dept; now: Date | null }) {
  const l = useL();
  const serving = now ? isServing(dept, now) : false;
  const tint = dept === "lunch" ? "var(--tint-lunch)" : "var(--tint)";
  return (
    <Link href={`/menu?dept=${dept}`} transitionTypes={["tab"]} className="ios-card px-4 py-4 flex flex-col gap-3 min-h-[124px] active:scale-[0.97] transition-transform">
      <span className="w-11 h-11 rounded-[13px] grid place-items-center text-white" style={{ background: tint }} aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          {dept === "lunch"
            ? <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 002-2V2M7 2v20M21 15V2a5 5 0 00-5 5v6c0 1.1.9 2 2 2h3zm0 0v7" />
            : <path d="M17 11H3a1 1 0 01-1-1 8 8 0 018-8h8a1 1 0 011 1 8 8 0 01-2 5.3M21 10.5c.5.5 1 1.6 1 2.5a4 4 0 01-4 4H6M3 21h18M3 17h18" />}
        </svg>
      </span>
      <span>
        <span className="block ios-title3 lg-ink">{dept === "lunch" ? l("午餐部", "Lunch") : l("早餐部", "Breakfast")}</span>
        <span className="flex items-center gap-1.5 ios-footnote mt-0.5" style={{ color: serving ? "var(--sys-green)" : "var(--label-2)" }}>
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: serving ? "var(--sys-green)" : "var(--label-3)" }} aria-hidden="true" />
          {now ? servingLine(dept, now) : "\u00a0"}
        </span>
      </span>
    </Link>
  );
}

function PickCard({ item, dept }: { item: MenuItem; dept: Dept }) {
  const l = useL();
  const tMenu = useMenuTranslate();
  const add = useCart((s) => s.add);
  const qty = useCart((s) => s.items.find((i) => i.menuItem.id === item.id && i.department === dept)?.quantity || 0);
  const name = tMenu(item.name);
  return (
    <div className="ios-card w-[140px] shrink-0 p-2.5 flex flex-col gap-2">
      <FoodThumb name={item.name} imageUrl={item.imageUrl} dept={dept} size={120} />
      <p className="ios-subhead font-semibold lg-ink line-clamp-2 min-h-[40px] px-0.5">{name}</p>
      <div className="flex items-center justify-between px-0.5">
        <span className="text-[16px] font-bold lg-ink tabular-nums" style={{ fontFamily: "var(--font-rounded)" }}>${item.price}</span>
        <button type="button" onClick={() => { haptic(8); add(item, dept); }} data-dept={dept} aria-label={l(`加入 ${name}`, `Add ${name}`)}
          className="lg-btn lg-btn-icon lg-tinted !w-9 !min-h-9 relative">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          {qty > 0 && <span key={qty} className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-[var(--sys-bg-2)] text-[11px] font-bold grid place-items-center animate-cart-pop" style={{ color: "var(--tint)", boxShadow: "0 0 0 1px var(--fill)" }}>{qty}</span>}
        </button>
      </div>
    </div>
  );
}
