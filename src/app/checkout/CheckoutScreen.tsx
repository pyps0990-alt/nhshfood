"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCart } from "@/lib/cart";
import { refreshMyOrders } from "@/lib/my-orders";
import { useStudentAuth, useStudentAuthHydrated } from "@/lib/student-auth";
import { createOrderSecure, checkSchoolLocation } from "@/lib/hooks";
import { useL, useMenuTranslate } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";
import { haptic } from "@/lib/haptic";
import { asDept, isSlotPassed, pickupDateOptions, DEPT_LABEL, type Dept } from "@/lib/business";
import { NavBar } from "@/components/glass/NavBar";
import { Segmented } from "@/components/glass/Segmented";
import { FoodThumb } from "@/components/FoodThumb";
import { PaymentMethodPicker, type PayMethod } from "@/components/glass/PaymentMethodPicker";

/**
 * One page from cart to order: dishes → pickup time → payment → place order.
 * Each counter is its own order, so a cart holding both shows a switch.
 */
export function CheckoutScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const l = useL();
  const tMenu = useMenuTranslate();
  const en = useSettings((s) => s.locale) === "en";
  const allItems = useCart((s) => s.items);
  const updateQty = useCart((s) => s.updateQty);
  const clearDept = useCart((s) => s.clearDept);
  const { student } = useStudentAuth();
  const hydrated = useStudentAuthHydrated();

  const deptsInCart = useMemo(
    () => (["breakfast", "lunch"] as Dept[]).filter((d) => allItems.some((i) => i.department === d)),
    [allItems]
  );
  const [chosenDept, setDept] = useState<Dept>(() => asDept(params.get("dept")) ?? "breakfast");
  // Fall back to whichever counter actually has dishes in the cart.
  const dept = deptsInCart.length > 0 && !deptsInCart.includes(chosenDept) ? deptsInCart[0] : chosenDept;

  const items = allItems.filter((i) => i.department === dept);
  const count = items.reduce((n, i) => n + i.quantity, 0);
  const total = items.reduce((n, i) => n + i.menuItem.price * i.quantity, 0);

  const dates = useMemo(() => pickupDateOptions(5, new Date(), en), [en]);
  const [pickupDate, setPickupDate] = useState(() => dates[0]?.value ?? "");
  // Pickup times as loaded for one counter; null while that counter's are loading.
  const [loadedSlots, setLoadedSlots] = useState<{ dept: Dept; slots: string[] } | null>(null);
  const slots = loadedSlots?.dept === dept ? loadedSlots.slots : null;
  const [chosenTime, setPickupTime] = useState("");
  const [payment, setPayment] = useState<PayMethod>("cash");
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [phase, setPhase] = useState<"idle" | "locating" | "sending" | "redirecting">("idle");
  const [error, setError] = useState("");
  // Set by "order again" when some of the old dishes aren't served today.
  const missing = params.get("missing");

  useEffect(() => {
    let alive = true;
    fetch("/api/settings/pickup-slots")
      .then((r) => r.json())
      .then((data) => { if (alive) setLoadedSlots({ dept, slots: Array.isArray(data?.[dept]) ? data[dept] : [] }); })
      .catch(() => { if (alive) setLoadedSlots({ dept, slots: [] }); });
    return () => { alive = false; };
  }, [dept]);

  useEffect(() => {
    if (!student) return;
    fetch(`/api/wallet?studentId=${encodeURIComponent(student.studentId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (data) setWalletBalance(data.balance); })
      .catch(() => {});
  }, [student]);

  // Only times that are still ahead of us; passed ones are simply not offered.
  const openSlots = useMemo(() => (slots ?? []).filter((s) => !isSlotPassed(s, pickupDate)), [slots, pickupDate]);
  // A chosen time that has since passed (or belongs to another day's list) no longer counts.
  const pickupTime = openSlots.includes(chosenTime) ? chosenTime : "";

  const submitting = phase !== "idle";
  const needsTime = (slots?.length ?? 0) > 0 && !pickupTime;
  const loginHref = `/login?next=${encodeURIComponent(`/checkout?dept=${dept}`)}`;

  async function placeOrder() {
    if (!student) { router.push(loginHref); return; }
    if (needsTime) { setError(l("請選擇取餐時間", "Choose a pickup time")); return; }
    setError("");
    setPhase("locating");
    try {
      const loc = await checkSchoolLocation();
      if (!loc.ok) { setError(loc.error || l("定位失敗", "Couldn't check your location")); setPhase("idle"); return; }
      setPhase("sending");
      const result = await createOrderSecure({
        department: dept,
        note: note.trim() || null,
        paymentMethod: payment,
        pickupDate: pickupDate || null,
        pickupTime: pickupTime || null,
        coords: loc.coords || null,
        items: items.map((i) => ({ menuItemId: i.menuItem.id, name: i.menuItem.name, quantity: i.quantity, price: i.menuItem.price })),
      });
      haptic([15, 60, 15]);
      clearDept(dept);
      if (result.redirectUrl) {
        setPhase("redirecting");
        window.location.href = result.redirectUrl;
        return;
      }
      refreshMyOrders();
      router.replace(`/order/${result.id}?new=1`, { transitionTypes: ["nav-forward"] });
    } catch (err) {
      setError(err instanceof Error ? err.message : l("下單失敗，請再試一次", "Couldn't place the order. Please try again."));
      setPhase("idle");
    }
  }

  if (deptsInCart.length === 0 && phase === "idle") {
    return (
      <div className="flex-1 flex flex-col">
        <NavBar title={l("結帳", "Checkout")} backHref="/menu" />
        <main className="flex-1 grid place-items-center px-6 text-center">
          <div>
            <p className="font-semibold lg-ink">{l("購物車是空的", "Your cart is empty")}</p>
            <p className="ios-footnote lg-ink-3 mt-1">{l("先到菜單挑幾樣吧", "Pick something from the menu first")}</p>
            <Link href="/menu" className="lg-btn lg-tinted mt-5">{l("看菜單", "See the menu")}</Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col">
      <NavBar title={l("結帳", "Checkout")} subtitle={l(DEPT_LABEL[dept], dept === "lunch" ? "Lunch" : "Breakfast")} backHref={`/menu?dept=${dept}`} />

      <main className="flex-1 w-full max-w-xl mx-auto px-4 pb-[calc(150px+env(safe-area-inset-bottom))] space-y-6">
        {deptsInCart.length > 1 && (
          <div>
            <Segmented<Dept>
              ariaLabel={l("選擇要結帳的部門", "Choose which order to place")}
              value={dept}
              onChange={(d) => { setDept(d); setError(""); }}
              options={deptsInCart.map((d) => ({
                value: d,
                label: `${l(DEPT_LABEL[d], d === "lunch" ? "Lunch" : "Breakfast")}（${allItems.filter((i) => i.department === d).reduce((n, i) => n + i.quantity, 0)}）`,
              }))}
            />
            <p className="ios-footnote lg-ink-3 px-2 pt-2">{l("早餐部和午餐部是分開的兩張訂單，請各別結帳。", "Breakfast and lunch are separate orders. Check out each one.")}</p>
          </div>
        )}

        {missing && (
          <p className="ios-card px-4 py-3 text-[14px] lg-ink-2" role="status">
            {l(`今天沒有供應：${missing}，其他的已經放進購物車。`, `Not available today: ${missing}. The rest is in your cart.`)}
          </p>
        )}

        <Section title={l("餐點", "Your order")} action={<Link href={`/menu?dept=${dept}`} transitionTypes={["nav-back"]} className="text-[15px] font-medium" style={{ color: "var(--tint)" }}>{l("加點", "Add more")}</Link>}>
          <div className="lg-list">
            {items.map((ci) => (
              <div key={ci.menuItem.id} className="lg-row">
                <FoodThumb name={ci.menuItem.name} imageUrl={ci.menuItem.imageUrl} dept={dept} size={44} />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-[15px] lg-ink truncate">{tMenu(ci.menuItem.name)}</p>
                  <p className="text-[13px] lg-ink-2 tabular-nums">${ci.menuItem.price * ci.quantity}</p>
                </div>
                <div className="flex items-center rounded-full p-0.5 bg-[var(--fill-3)]">
                  <button type="button" disabled={submitting} onClick={() => updateQty(ci.menuItem.id, ci.quantity - 1)} aria-label={ci.quantity <= 1 ? l(`移除 ${ci.menuItem.name}`, `Remove ${ci.menuItem.name}`) : l("減少一份", "One less")} className="w-9 h-9 rounded-full grid place-items-center lg-ink-2">
                    {ci.quantity <= 1 ? (
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="text-red-500" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></svg>
                    ) : (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /></svg>
                    )}
                  </button>
                  <span className="min-w-6 text-center font-bold text-[15px] lg-ink tabular-nums">{ci.quantity}</span>
                  <button type="button" disabled={submitting || ci.quantity >= 20} onClick={() => updateQty(ci.menuItem.id, ci.quantity + 1)} aria-label={l("多一份", "One more")} className="w-9 h-9 rounded-full grid place-items-center lg-ink">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section title={l("取餐時間", "Pickup time")}>
          <div className="space-y-3">
            <div className="flex gap-2 overflow-x-auto scrollbar-none -mx-4 px-4" role="group" aria-label={l("取餐日期", "Pickup day")}>
              {dates.map((d) => (
                <button key={d.value} type="button" onClick={() => setPickupDate(d.value)} aria-pressed={pickupDate === d.value} className="lg-chip shrink-0">{d.label}</button>
              ))}
            </div>
            {slots === null ? (
              <p className="ios-footnote lg-ink-3 px-1">{l("載入時段中…", "Loading times…")}</p>
            ) : slots.length === 0 ? (
              <p className="ios-footnote lg-ink-3 px-1">{l("準備好就可以取餐", "Pick up when it's ready")}</p>
            ) : openSlots.length === 0 ? (
              <p className="ios-footnote lg-ink-2 px-1">{l("今天的取餐時段都過了，請選其他天。", "Today's pickup times are over. Choose another day.")}</p>
            ) : (
              <div className="flex flex-wrap gap-2" role="group" aria-label={l("取餐時段", "Pickup time")}>
                {openSlots.map((s) => (
                  <button key={s} type="button" onClick={() => { setPickupTime(s); setError(""); }} aria-pressed={pickupTime === s} className="lg-chip tabular-nums">{s}</button>
                ))}
              </div>
            )}
          </div>
        </Section>

        <Section title={l("付款方式", "Payment")}>
          <PaymentMethodPicker value={payment} onChange={setPayment} total={total} walletBalance={walletBalance} />
          {payment === "ecpay" && (
            <p className="ios-footnote lg-ink-3 px-1 pt-2">{l("下單後會前往綠界付款，付款完成才會開始備餐；20 分鐘內沒付款，訂單會自動取消。", "You'll pay on ECPay next. We start cooking once it's paid; unpaid orders cancel after 20 minutes.")}</p>
          )}
        </Section>

        <Section title={l("備註（選填）", "Note (optional)")}>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={200} placeholder={l("例如：不要辣、醬分開", "e.g. not spicy, sauce on the side")} className="lg-field !text-[16px] resize-none" />
        </Section>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-40" style={{ viewTransitionName: "action-bar" }}>
        <div className="lg-glass" style={{ borderRadius: 0, paddingBottom: "calc(12px + env(safe-area-inset-bottom))" }}>
        <div className="max-w-xl mx-auto px-4 pt-3 space-y-2">
          {error && <p className="text-[14px] font-medium text-red-500 px-1" role="alert">{error}</p>}
          {hydrated && !student ? (
            <Link href={loginHref} data-dept={dept} className="lg-btn lg-btn-lg lg-tinted w-full">
              {l(`登入後下單 · $${total}`, `Log in to order · $${total}`)}
            </Link>
          ) : (
            <button type="button" onClick={placeOrder} disabled={submitting || count === 0} data-dept={dept} className="lg-btn lg-btn-lg lg-tinted w-full">
              {submitting ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" aria-hidden="true" />
                  <span>{phase === "locating" ? l("確認位置中…", "Checking location…") : phase === "redirecting" ? l("前往付款…", "Opening payment…") : l("送出中…", "Placing order…")}</span>
                </>
              ) : (
                <span>{payment === "ecpay" ? l(`前往付款 · $${total}`, `Pay · $${total}`) : l(`確認下單 · $${total}`, `Place order · $${total}`)}</span>
              )}
            </button>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <div className="flex items-baseline justify-between px-1 pb-2">
        <h2 className="ios-headline lg-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
