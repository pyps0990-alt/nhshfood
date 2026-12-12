"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMenuItems, prefetchMenu } from "@/lib/hooks";
import { useL, useMenuTranslate } from "@/lib/i18n";
import { asDept, defaultDept, servingLine, isServing, type Dept } from "@/lib/business";
import { Segmented } from "@/components/glass/Segmented";
import { TabBar } from "@/components/glass/TabBar";
import { MenuRow, isSoldOut } from "@/components/MenuRow";
import { CartBar } from "@/components/CartBar";
import type { MenuItem } from "@/types";

/** Sticky header height (search/segmented row + category chips) used for scroll offsets. */
const HEADER_OFFSET = 128;

export function MenuScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const l = useL();
  const tMenu = useMenuTranslate();
  const [dept, setDept] = useState<Dept>(() => asDept(params.get("dept")) ?? defaultDept());
  const { items, loading, error, retry } = useMenuItems(dept);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [active, setActive] = useState<string>("");
  const [now, setNow] = useState(() => new Date());
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    prefetchMenu(dept === "breakfast" ? "lunch" : "breakfast");
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, [dept]);

  useEffect(() => {
    if (searching) searchRef.current?.focus();
  }, [searching]);

  function switchDept(d: Dept) {
    setDept(d);
    setActive("");
    window.scrollTo({ top: 0 });
    router.replace(`/menu?dept=${d}`, { scroll: false, transitionTypes: ["tab"] });
  }

  // Available dishes first within each category; sold-out ones sink to the end.
  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (i: MenuItem) =>
      !q || tMenu(i.name).toLowerCase().includes(q) || (i.description ? tMenu(i.description).toLowerCase().includes(q) : false);
    const byCat = new Map<string, MenuItem[]>();
    for (const i of items) {
      if (!match(i)) continue;
      const c = i.category || l("其他", "Other");
      if (!byCat.has(c)) byCat.set(c, []);
      byCat.get(c)!.push(i);
    }
    return [...byCat.entries()].map(([cat, list]) => ({
      cat,
      list: [...list].sort((a, b) => Number(isSoldOut(a)) - Number(isSoldOut(b))),
    }));
  }, [items, query, tMenu, l]);

  // Scroll-spy: highlight the category whose heading most recently passed under the header.
  useEffect(() => {
    if (sections.length === 0 || typeof IntersectionObserver === "undefined") return;
    const els = sections.map((s) => document.getElementById(sectionId(s.cat))).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.getAttribute("data-cat") || "");
      },
      { rootMargin: `-${HEADER_OFFSET + 8}px 0px -60% 0px`, threshold: 0 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  function jumpTo(cat: string) {
    setActive(cat);
    document.getElementById(sectionId(cat))?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const serving = isServing(dept, now);
  const currentCat = active || sections[0]?.cat || "";

  return (
    <div className="flex-1 flex flex-col has-tabbar-float">
      <header className="lg-nav" data-solid="true">
        <div className="max-w-3xl mx-auto px-4 pt-2 pb-2 space-y-2.5">
          {searching ? (
            <div className="flex items-center gap-2" role="search">
              <div className="flex-1 h-10 rounded-full flex items-center gap-2 pl-3.5 pr-1.5 bg-[var(--fill-3)]">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="lg-ink-2 shrink-0" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
                <input
                  ref={searchRef}
                  type="search"
                  enterKeyHint="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={l("搜尋餐點", "Search dishes")}
                  aria-label={l("搜尋餐點", "Search dishes")}
                  className="flex-1 min-w-0 bg-transparent outline-none text-[16px] lg-ink placeholder:text-[var(--label-3)]"
                />
              </div>
              <button type="button" onClick={() => { setSearching(false); setQuery(""); }} className="text-[16px] font-medium px-1.5 min-h-10" style={{ color: "var(--tint)" }}>
                {l("取消", "Cancel")}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Segmented<Dept>
                className="flex-1"
                ariaLabel={l("選擇供餐部門", "Choose a counter")}
                value={dept}
                onChange={switchDept}
                options={[
                  { value: "breakfast", label: l("早餐部", "Breakfast") },
                  { value: "lunch", label: l("午餐部", "Lunch") },
                ]}
              />
              <button type="button" onClick={() => setSearching(true)} aria-label={l("搜尋餐點", "Search dishes")} className="w-10 h-10 rounded-full grid place-items-center bg-[var(--fill-3)] lg-ink shrink-0">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              </button>
            </div>
          )}
          {sections.length > 1 && (
            <nav aria-label={l("分類", "Categories")} className="flex gap-2 overflow-x-auto scrollbar-none -mx-4 px-4">
              {sections.map((s) => (
                <button key={s.cat} type="button" onClick={() => jumpTo(s.cat)} aria-pressed={s.cat === currentCat} className="lg-chip shrink-0 !min-h-8 !py-1">
                  {tMenu(s.cat)}
                </button>
              ))}
            </nav>
          )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 pt-2">
        <p className="ios-footnote px-1 pb-2 flex items-center gap-1.5" style={{ color: serving ? "var(--sys-green)" : "var(--label-2)" }}>
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: serving ? "var(--sys-green)" : "var(--label-3)" }} aria-hidden="true" />
          {servingLine(dept, now)}
          {!serving && <span className="lg-ink-3">· {l("仍可先點好、選之後的取餐時間", "You can still order for a later pickup")}</span>}
        </p>

        {error ? (
          <div className="py-16 text-center">
            <p className="font-semibold lg-ink">{error}</p>
            <button type="button" onClick={retry} className="lg-btn lg-tinted mt-4" data-dept={dept}>{l("重新載入", "Try again")}</button>
          </div>
        ) : loading ? (
          <MenuSkeleton />
        ) : sections.length === 0 ? (
          <div className="py-16 text-center">
            <p className="font-semibold lg-ink">{query ? l(`找不到「${query}」`, `Nothing matches "${query}"`) : l("目前沒有供應的餐點", "Nothing on the menu right now")}</p>
            <p className="ios-footnote lg-ink-3 mt-1">{query ? l("換個關鍵字試試", "Try another word") : l("晚點再來看看", "Check back later")}</p>
          </div>
        ) : (
          <div className="space-y-5 pb-4">
            {sections.map((s) => (
              <section key={s.cat} id={sectionId(s.cat)} data-cat={s.cat} style={{ scrollMarginTop: HEADER_OFFSET + 12 }}>
                <h2 className="ios-section-header !px-1">{tMenu(s.cat)}</h2>
                <div className="lg-list">
                  {s.list.map((item) => (
                    <MenuRow key={item.id} item={item} department={dept} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      <CartBar department={dept} />
      <TabBar />
    </div>
  );
}

function sectionId(cat: string) {
  return `cat-${encodeURIComponent(cat)}`;
}

function MenuSkeleton() {
  return (
    <div className="lg-list animate-fade-in" aria-busy="true" aria-label="載入中">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="lg-row !py-3.5">
          <div className="flex-1 space-y-2">
            <div className="h-4 w-2/5 rounded bg-[var(--fill-3)]" />
            <div className="h-3 w-3/4 rounded bg-[var(--fill-3)]" />
            <div className="h-4 w-12 rounded bg-[var(--fill-3)]" />
          </div>
          <div className="w-[88px] h-[88px] rounded-[21px] bg-[var(--fill-3)]" />
        </div>
      ))}
    </div>
  );
}
