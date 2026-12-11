"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "./cart";
import { useStudentAuth, useStudentAuthHydrated } from "./student-auth";
import { isActiveStatus } from "./business";
import { taipeiIsoDate } from "./time";
import type { MenuItem } from "@/types";

export interface MyOrderItem {
  menuItemId: string;
  name: string;
  quantity: number;
  price: number;
}

export interface MyOrder {
  id: string;
  orderNumber: string;
  department: string;
  status: string;
  totalPrice: number;
  paymentMethod: string;
  pickupDate: string | null;
  pickupTime: string | null;
  itemCount: number;
  firstItem: string;
  items?: MyOrderItem[];
  createdAt: string | null;
}

/** Taipei calendar day an order belongs to: its pickup day, else the day it was placed. */
export function orderDay(o: { pickupDate: string | null; createdAt: string | null }): string {
  if (o.pickupDate && /^\d{4}-\d{2}-\d{2}$/.test(o.pickupDate)) return o.pickupDate;
  return o.createdAt ? taipeiIsoDate(new Date(o.createdAt)) : "";
}

/**
 * An order still waiting at the counter for today or a later day. Orders
 * left "pending" from earlier days are not current any more; the app shows
 * them under history as unfinished instead of keeping them on top forever.
 */
export function isCurrent(o: MyOrder, now: Date = new Date()): boolean {
  return isActiveStatus(o.status) && orderDay(o) >= taipeiIsoDate(now);
}

export function isStale(o: MyOrder, now: Date = new Date()): boolean {
  return isActiveStatus(o.status) && orderDay(o) < taipeiIsoDate(now);
}

/**
 * The signed-in student's orders, refreshed every 10 seconds while the page
 * is visible. Guests get `null` orders and `signedIn: false`.
 */
export function useMyOrders({ redirectGuests = false }: { redirectGuests?: boolean } = {}) {
  const router = useRouter();
  const { student } = useStudentAuth();
  const hydrated = useStudentAuthHydrated();
  const [orders, setOrders] = useState<MyOrder[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!hydrated) return;
    if (!student) {
      if (redirectGuests) router.replace("/login?next=/orders");
      return;
    }
    let alive = true;
    const load = () =>
      fetch("/api/orders/mine", { cache: "no-store" })
        .then(async (r) => {
          if (!alive) return;
          if (r.status === 401) { if (redirectGuests) router.replace("/login?next=/orders"); return; }
          if (!r.ok) throw new Error();
          setOrders(await r.json());
          setError("");
        })
        .catch(() => alive && setError("load"));
    load();
    const iv = setInterval(() => { if (!document.hidden) load(); }, 10000);
    return () => { alive = false; clearInterval(iv); };
  }, [hydrated, student, router, redirectGuests]);

  // A signed-out visitor never sees the last student's orders.
  return { orders: student ? orders : null, error, hydrated, signedIn: !!student };
}

/**
 * Put a past order's dishes back in the cart, using today's menu and prices.
 * Dishes that are gone or sold out are skipped and returned by name.
 */
export async function reorder(order: Pick<MyOrder, "department" | "items">): Promise<{ added: number; missing: string[] }> {
  const res = await fetch(`/api/menu?department=${encodeURIComponent(order.department)}`);
  const menu: MenuItem[] = res.ok ? await res.json() : [];
  const byId = new Map(menu.map((m) => [m.id, m]));
  const cart = useCart.getState();
  const missing: string[] = [];
  let added = 0;
  for (const it of order.items || []) {
    const m = byId.get(it.menuItemId);
    const soldOut = !m || !m.available || m.soldOut || (m.stock !== null && m.stock !== undefined && m.stock <= 0);
    if (soldOut) { missing.push(it.name); continue; }
    const have = useCart.getState().items.find((c) => c.menuItem.id === m.id && c.department === order.department)?.quantity || 0;
    if (have === 0) cart.add(m, order.department);
    const want = Math.min(20, have + it.quantity);
    useCart.getState().updateQty(m.id, want);
    added += it.quantity;
  }
  return { added, missing };
}
