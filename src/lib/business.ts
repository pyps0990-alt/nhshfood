import { taipeiIsoDate, taipeiWeekday } from "./time";

const OFFSET_MS = 8 * 60 * 60 * 1000;

export type Dept = "breakfast" | "lunch";

export const DEPTS: Dept[] = ["breakfast", "lunch"];

export const DEPT_LABEL: Record<Dept, string> = { breakfast: "早餐部", lunch: "午餐部" };
export const DEPT_COLOR: Record<Dept, string> = { breakfast: "#E23D28", lunch: "#F2602A" };

/** Minutes since midnight, Taipei time. */
export function taipeiMinutes(d: Date = new Date()): number {
  const t = new Date(d.getTime() + OFFSET_MS);
  return t.getUTCHours() * 60 + t.getUTCMinutes();
}

export function isSchoolDay(d: Date = new Date()): boolean {
  const w = taipeiWeekday(d);
  return w !== 0 && w !== 6;
}

/**
 * Whether a department is serving right now. Lunch serves 11:00–13:00 on
 * school days; breakfast takes orders all day on school days (matches the
 * existing "早上～下午供應").
 */
export function isServing(dept: Dept, d: Date = new Date()): boolean {
  if (!isSchoolDay(d)) return false;
  if (dept === "breakfast") return true;
  const m = taipeiMinutes(d);
  return m >= 11 * 60 && m < 13 * 60;
}

/** One short line describing when a department serves, relative to now. */
export function servingLine(dept: Dept, d: Date = new Date()): string {
  if (!isSchoolDay(d)) return "今天沒有營業";
  if (dept === "breakfast") return "今天供應中";
  const m = taipeiMinutes(d);
  if (m < 11 * 60) return "11:00 開始供應";
  if (m < 13 * 60) return "供應中 · 到 13:00";
  return "今天已結束 · 可預訂明天";
}

/** The menu a student most likely wants right now. */
export function defaultDept(d: Date = new Date()): Dept {
  const m = taipeiMinutes(d);
  return m >= 10 * 60 + 30 && m < 13 * 60 ? "lunch" : "breakfast";
}

export function asDept(v: string | null | undefined): Dept | null {
  return v === "breakfast" || v === "lunch" ? v : null;
}

const WEEKDAY = ["日", "一", "二", "三", "四", "五", "六"];
const WEEKDAY_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Pickup days a student can choose: today (if a school day) and the next
 * school days, `count` in total. Weekends are skipped because the counter
 * is closed.
 */
export function pickupDateOptions(count = 5, now: Date = new Date(), en = false): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  for (let i = 0; out.length < count && i < 14; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    if (!isSchoolDay(d)) continue;
    const iso = taipeiIsoDate(d);
    const [, mm, dd] = iso.split("-").map(Number);
    const w = taipeiWeekday(d);
    const label =
      i === 0 ? (en ? "Today" : "今天")
      : i === 1 ? (en ? "Tomorrow" : "明天")
      : en ? `${WEEKDAY_EN[w]} ${mm}/${dd}` : `${mm}/${dd}（${WEEKDAY[w]}）`;
    out.push({ value: iso, label });
  }
  return out;
}

/** True when a "HH:mm" slot on `date` (YYYY-MM-DD, Taipei) is already over. */
export function isSlotPassed(slot: string, date: string, now: Date = new Date()): boolean {
  if (date !== taipeiIsoDate(now)) return false;
  const m = slot.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return false;
  return Number(m[1]) * 60 + Number(m[2]) <= taipeiMinutes(now);
}

/** "今天" / "昨天" / "12月3日" heading for a Taipei calendar date. */
export function dayHeading(iso: string, now: Date = new Date(), en = false): string {
  const today = taipeiIsoDate(now);
  const yesterday = taipeiIsoDate(new Date(now.getTime() - 86400000));
  if (iso === today) return en ? "Today" : "今天";
  if (iso === yesterday) return en ? "Yesterday" : "昨天";
  const [y, m, d] = iso.split("-").map(Number);
  const sameYear = iso.slice(0, 4) === today.slice(0, 4);
  if (en) return `${m}/${d}${sameYear ? "" : `/${y}`}`;
  return sameYear ? `${m}月${d}日` : `${y}年${m}月${d}日`;
}

export const ACTIVE_STATUSES = ["awaiting_payment", "pending", "confirmed", "ready"] as const;

export function isActiveStatus(s: string): boolean {
  return (ACTIVE_STATUSES as readonly string[]).includes(s);
}
