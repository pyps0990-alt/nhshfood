"use client";

import { memo, useCallback } from "react";
import { useCart } from "@/lib/cart";
import type { MenuItem } from "@/types";
import { MENU_TAG_LABELS } from "@/types";
import { useL, useMenuTranslate } from "@/lib/i18n";
import { haptic } from "@/lib/haptic";
import { FoodThumb } from "@/components/FoodThumb";

const LOW_STOCK_THRESHOLD = 5;

export function isSoldOut(item: MenuItem): boolean {
  return item.soldOut || (item.stock !== null && item.stock !== undefined && item.stock <= 0);
}

/**
 * One dish in the menu list: name, short description and price on the left,
 * the picture with the add button on the right (the pattern students already
 * know from delivery apps). Sold-out dishes stay visible but greyed out.
 */
export const MenuRow = memo(function MenuRow({ item, department }: { item: MenuItem; department: string }) {
  const add = useCart((s) => s.add);
  const updateQty = useCart((s) => s.updateQty);
  const qty = useCart((s) => s.items.find((i) => i.menuItem.id === item.id && i.department === department)?.quantity || 0);
  const l = useL();
  const tMenu = useMenuTranslate();

  const soldOut = isSoldOut(item);
  const lowStock = !soldOut && item.stock !== null && item.stock !== undefined && item.stock <= LOW_STOCK_THRESHOLD;
  const name = tMenu(item.name);
  const tags = item.tags || [];

  const onAdd = useCallback(() => {
    if (soldOut) return;
    if (item.stock !== null && item.stock !== undefined && qty >= item.stock) return;
    haptic(8);
    add(item, department);
  }, [add, item, department, soldOut, qty]);

  const onMinus = useCallback(() => {
    haptic(6);
    updateQty(item.id, qty - 1);
  }, [updateQty, item.id, qty]);

  return (
    <div className={`lg-row !items-start !py-3.5 gap-3 ${soldOut ? "opacity-70" : ""}`}>
      <div className="flex-1 min-w-0">
        {tags.length > 0 && (
          <p className="text-[11px] font-bold mb-0.5" style={{ color: department === "lunch" ? "var(--tint-lunch)" : "var(--tint)" }}>
            {tags.map((t) => MENU_TAG_LABELS[t]).join("・")}
          </p>
        )}
        <h3 className={`ios-headline line-clamp-2 ${soldOut ? "lg-ink-3" : "lg-ink"}`}>{name}</h3>
        {item.description && <p className="ios-footnote lg-ink-2 mt-0.5 line-clamp-2">{tMenu(item.description)}</p>}
        <p className="mt-1.5 flex items-baseline gap-2">
          <span className={`text-[17px] font-bold tabular-nums ${soldOut ? "lg-ink-3" : "lg-ink"}`} style={{ fontFamily: "var(--font-rounded)" }}>
            ${item.price}
          </span>
          {soldOut ? (
            <span className="text-[12px] font-semibold lg-ink-3">{l("已售完", "Sold out")}</span>
          ) : lowStock ? (
            <span className="text-[12px] font-semibold text-red-500 dark:text-red-400">{l(`剩 ${item.stock} 份`, `${item.stock} left`)}</span>
          ) : null}
        </p>
      </div>

      <div className="relative shrink-0">
        <FoodThumb name={item.name} imageUrl={item.imageUrl} dept={department} size={88} soldOut={soldOut} />
        {!soldOut && (
          <div className="absolute -bottom-2 -right-1.5">
            {qty === 0 ? (
              <button
                type="button"
                onClick={onAdd}
                aria-label={l(`加入 ${name}`, `Add ${name}`)}
                data-dept={department}
                className="lg-btn lg-btn-icon lg-tinted !w-11 !min-h-11 shadow-md"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
              </button>
            ) : (
              <div className="flex items-center rounded-full p-0.5 shadow-md bg-[var(--sys-bg-2)]" style={{ boxShadow: "0 0 0 0.5px var(--fill), 0 4px 12px rgba(0,0,0,.12)" }}>
                <button type="button" onClick={onMinus} aria-label={l(`減少 ${name}`, `Remove one ${name}`)} className="w-9 h-9 rounded-full grid place-items-center lg-ink-2 active:scale-90 transition-transform">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /></svg>
                </button>
                <span key={qty} className="min-w-5 text-center font-bold text-[15px] lg-ink tabular-nums animate-cart-pop" aria-live="polite">{qty}</span>
                <button type="button" onClick={onAdd} aria-label={l(`再加一份 ${name}`, `Add one more ${name}`)} data-dept={department} className="w-9 h-9 rounded-full grid place-items-center lg-tinted active:scale-90 transition-transform">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
