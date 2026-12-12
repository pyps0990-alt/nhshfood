"use client";

import Link from "next/link";
import { useMemo } from "react";
import { NavBar } from "@/components/glass/NavBar";
import { TabBar } from "@/components/glass/TabBar";
import { OrderLookup } from "@/components/OrderLookup";
import { ReorderButton } from "@/components/ReorderButton";
import { useMyOrders, isCurrent, isStale, orderDay, type MyOrder } from "@/lib/my-orders";
import { dayHeading } from "@/lib/business";
import { useL, useMenuTranslate } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";

const STATUS: Record<string, [string, string]> = {
  awaiting_payment: ["等待付款", "Awaiting payment"],
  pending: ["等待確認", "Waiting"],
  confirmed: ["準備中", "Preparing"],
  ready: ["可以取餐", "Ready"],
  picked_up: ["已取餐", "Picked up"],
  cancelled: ["已取消", "Cancelled"],
  payment_failed: ["付款未完成", "Payment failed"],
};

export default function MyOrdersPage() {
  const l = useL();
  const en = useSettings((s) => s.locale) === "en";
  const { orders, error } = useMyOrders({ redirectGuests: true });

  const { current, groups } = useMemo(() => {
    const now = new Date();
    const list = orders || [];
    const current = list.filter((o) => isCurrent(o, now));
    const past = list.filter((o) => !isCurrent(o, now));
    const groups: { day: string; orders: MyOrder[] }[] = [];
    for (const o of past) {
      const day = orderDay(o);
      const g = groups.find((x) => x.day === day);
      if (g) g.orders.push(o);
      else groups.push({ day, orders: [o] });
    }
    return { current, groups };
  }, [orders]);

  return (
    <div className="flex-1 flex flex-col has-tabbar">
      <NavBar large title={l("訂單", "Orders")} />
      <main className="flex-1 px-4 max-w-lg mx-auto w-full space-y-6">
        {error && <p className="ios-footnote text-center" style={{ color: "var(--sys-red)" }} role="alert">{l("無法載入訂單，請稍後再試", "Couldn't load your orders. Try again soon.")}</p>}

        {orders === null && !error ? (
          <div className="lg-list" aria-busy="true">
            {[0, 1, 2].map((i) => <div key={i} className="lg-row h-[76px] animate-pulse" />)}
          </div>
        ) : orders && orders.length === 0 ? (
          <div className="ios-card px-6 py-10 text-center">
            <p className="ios-headline lg-ink">{l("還沒有訂單", "No orders yet")}</p>
            <p className="ios-subhead lg-ink-2 mt-1">{l("點的餐會出現在這裡", "Your orders will show up here")}</p>
            <Link href="/menu" className="lg-btn lg-tinted mt-5">{l("看菜單", "See the menu")}</Link>
          </div>
        ) : (
          <>
            {current.length > 0 && (
              <section>
                <h2 className="ios-section-header !px-1">{l("進行中", "In progress")}</h2>
                <div className="lg-list">
                  {current.map((o) => <OrderRow key={o.id} order={o} />)}
                </div>
              </section>
            )}
            {groups.map((g) => (
              <section key={g.day || "unknown"}>
                <h2 className="ios-section-header !px-1">{g.day ? dayHeading(g.day, new Date(), en) : l("更早", "Earlier")}</h2>
                <div className="lg-list">
                  {g.orders.map((o) => <OrderRow key={o.id} order={o} past />)}
                </div>
              </section>
            ))}
          </>
        )}

        <OrderLookup />
      </main>
      <TabBar />
    </div>
  );
}

function OrderRow({ order: o, past = false }: { order: MyOrder; past?: boolean }) {
  const l = useL();
  const tMenu = useMenuTranslate();
  const stale = isStale(o);
  const s = stale ? (["未完成", "Not completed"] as [string, string]) : STATUS[o.status] || [o.status, o.status];
  const canReorder = past && !stale && (o.items?.length ?? 0) > 0;
  const time = o.pickupTime || (o.createdAt ? new Date(o.createdAt).toLocaleTimeString("zh-TW", { timeZone: "Asia/Taipei", hour: "2-digit", minute: "2-digit", hour12: false }) : "");
  return (
    <div className="lg-row !items-center">
      <Link href={`/order/${o.id}`} transitionTypes={["nav-forward"]} className="flex-1 min-w-0 flex items-center gap-3">
        <span className="shrink-0 w-[60px] text-[19px] font-bold lg-ink tabular-nums" style={{ fontFamily: "var(--font-rounded)" }}>
          #{String(o.orderNumber).slice(-4)}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block ios-body lg-ink truncate">
            {tMenu(o.firstItem)}{o.itemCount > 1 ? l(` 等 ${o.itemCount} 件`, ` +${o.itemCount - 1} more`) : ""}
          </span>
          <span className="block ios-footnote lg-ink-2 truncate">
            {o.department === "breakfast" ? l("早餐部", "Breakfast") : l("午餐部", "Lunch")}
            {time && ` · ${time}`} · <span className="tabular-nums">${o.totalPrice}</span>
            {canReorder && ` · ${l(s[0], s[1])}`}
          </span>
        </span>
        {!canReorder && <span className="lg-status shrink-0" data-s={stale ? "stale" : o.status}>{l(s[0], s[1])}</span>}
      </Link>
      {canReorder && <ReorderButton order={o} />}
    </div>
  );
}
