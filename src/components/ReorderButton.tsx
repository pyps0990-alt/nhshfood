"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { reorder, type MyOrder } from "@/lib/my-orders";
import { useL } from "@/lib/i18n";
import { haptic } from "@/lib/haptic";

/** "Order again": refills the cart from a past order and opens checkout. */
export function ReorderButton({ order, className = "" }: { order: Pick<MyOrder, "department" | "items">; className?: string }) {
  const router = useRouter();
  const l = useL();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  if (!order.items || order.items.length === 0) return null;

  async function go() {
    setBusy(true);
    setMsg("");
    try {
      const { added, missing } = await reorder(order);
      haptic(10);
      if (added === 0) {
        setMsg(l("這些餐點今天都沒有供應", "None of these are available today"));
        return;
      }
      const q = missing.length ? `&missing=${encodeURIComponent(missing.join("、"))}` : "";
      router.push(`/checkout?dept=${order.department}${q}`, { transitionTypes: ["nav-forward"] });
    } catch {
      setMsg(l("暫時無法加入，請稍後再試", "Couldn't add these right now"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button type="button" onClick={go} disabled={busy} className={`lg-btn lg-btn-sm lg-thin lg-ink ${className}`}>
        {busy ? "…" : l("再點一次", "Order again")}
      </button>
      {msg && <span className="text-[11px] lg-ink-3" role="status">{msg}</span>}
    </span>
  );
}
