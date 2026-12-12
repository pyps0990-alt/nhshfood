"use client";

import { useEffect, useSyncExternalStore } from "react";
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

// One shared poller for every screen that shows the student's orders (home,
// orders, the order island), so they agree and the server gets one request
// every 10 seconds instead of one per component.
type OrdersSnapshot = { key: string; orders: MyOrder[] | null; error: "" | "load" | "auth" };
const EMPTY: OrdersSnapshot = { key: "", orders: null, error: "" };
let snapshot: OrdersSnapshot = EMPTY;
const listeners = new Set<() => void>();
let poller: { key: string; refs: number; timer: ReturnType<typeof setInterval>; onVisible: () => void } | null = null;

function publish(next: Partial<OrdersSnapshot>) {
  snapshot = { ...snapshot, ...next };
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

async function load(key: string) {
  try {
    const r = await fetch("/api/orders/mine", { cache: "no-store" });
    if (poller?.key !== key || snapshot.key !== key) return;
    if (r.status === 401) { publish({ error: "auth" }); return; }
    if (!r.ok) throw new Error();
    publish({ orders: await r.json(), error: "" });
  } catch {
    if (snapshot.key === key) publish({ error: "load" });
  }
}

function attach(key: string) {
  if (poller?.key === key) { poller.refs++; return; }
  if (poller) release(poller.key, true);
  if (snapshot.key !== key) publish({ key, orders: null, error: "" });
  const onVisible = () => { if (!document.hidden) load(key); };
  poller = { key, refs: 1, timer: setInterval(onVisible, 10000), onVisible };
  document.addEventListener("visibilitychange", onVisible);
  load(key);
}

function release(key: string, force = false) {
  if (!poller || poller.key !== key) return;
  if (!force && --poller.refs > 0) return;
  clearInterval(poller.timer);
  document.removeEventListener("visibilitychange", poller.onVisible);
  poller = null;
}

/** Ask the shared poller for fresh orders now (after placing or cancelling one). */
export function refreshMyOrders() {
  if (poller) load(poller.key);
}

/**
 * The signed-in student's orders, refreshed every 10 seconds while the page
 * is visible and whenever it comes back into view. Guests get `null` orders
 * and `signedIn: false`.
 */
export function useMyOrders({ redirectGuests = false }: { redirectGuests?: boolean } = {}) {
  const router = useRouter();
  const { student } = useStudentAuth();
  const hydrated = useStudentAuthHydrated();
  const snap = useSyncExternalStore(subscribe, () => snapshot, () => EMPTY);
  const key = student?.id || "";

  useEffect(() => {
    if (!hydrated || !key) return;
    attach(key);
    return () => release(key);
  }, [hydrated, key]);

  const mine = !!key && snap.key === key;
  const mustSignIn = hydrated && (!key || (mine && snap.error === "auth"));
  useEffect(() => {
    if (redirectGuests && mustSignIn) router.replace("/login?next=/orders");
  }, [redirectGuests, mustSignIn, router]);

  // A signed-out visitor never sees the last student's orders.
  return {
    orders: mine ? snap.orders : null,
    error: mine && snap.error === "load" ? "load" : "",
    hydrated,
    signedIn: !!student,
  };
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
