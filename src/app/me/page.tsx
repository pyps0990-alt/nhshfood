"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSettings, type Theme, type Locale, type NotifyMethod } from "@/lib/settings";
import { useL } from "@/lib/i18n";
import { useStudentAuth, useStudentAuthHydrated } from "@/lib/student-auth";
import { subscribeToPush, unsubscribeFromPush } from "@/lib/push-client";
import { NavBar } from "@/components/glass/NavBar";
import { TabBar } from "@/components/glass/TabBar";
import { Segmented } from "@/components/glass/Segmented";
import { MemberBarcode } from "@/components/MemberBarcode";

/**
 * 「我的」: who you are, your wallet, and every preference as short grouped
 * rows. Replaces the separate wallet and settings tabs.
 */
export default function MePage() {
  const l = useL();
  const { student, logout, setStudent } = useStudentAuth();
  const hydrated = useStudentAuthHydrated();
  const { theme, locale, notifyMethod, glass, setTheme, setLocale, setNotifyMethod, setGlass } = useSettings();
  const [balance, setBalance] = useState<number | null>(null);
  const [showBarcode, setShowBarcode] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!student) return;
    fetch(`/api/wallet?studentId=${encodeURIComponent(student.studentId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setBalance(typeof d?.balance === "number" ? d.balance : null))
      .catch(() => {});
  }, [student]);

  function flash(text: string, ok = true) {
    setNotice({ text, ok });
    setTimeout(() => setNotice(null), 3000);
  }

  async function changeNotify(method: NotifyMethod) {
    if (method === notifyMethod) return;
    if (!student) { flash(l("登入後才能設定通知", "Log in to set notifications"), false); return; }
    // The browser's own permission prompt is the only prompt; no extra pop-up first.
    if (method === "push") {
      const r = await subscribeToPush(student.studentId);
      if (!r.ok) { flash(r.reason || l("無法開啟推播通知", "Couldn't turn on notifications"), false); return; }
    } else {
      if (notifyMethod === "push") await unsubscribeFromPush(student.studentId);
      fetch("/api/push/subscribe", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: student.studentId, notifyMethod: method }),
      }).catch(() => {});
    }
    setNotifyMethod(method);
    flash(l("已更新通知方式", "Notifications updated"));
  }

  async function sendTest() {
    if (!student) return;
    if (notifyMethod === "push") {
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(l("測試通知", "Test notification"), { body: l("推播通知可以正常收到", "Notifications are working"), icon: "/icon-192x192.png" });
        flash(l("已送出測試推播", "Test notification sent"));
      } else flash(l("瀏覽器還沒允許通知", "Notifications aren't allowed in this browser yet"), false);
      return;
    }
    try {
      const res = await fetch("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: student.studentId, type: "test" }),
      });
      flash(res.ok ? l("測試 Email 已寄出", "Test email sent") : l("寄送失敗，請稍後再試", "Couldn't send. Try again soon."), res.ok);
    } catch {
      flash(l("網路錯誤", "Network error"), false);
    }
  }

  async function saveNickname() {
    if (!student || !nickname.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/student-auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: student.studentId, displayName: nickname.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { flash(data.error || l("儲存失敗", "Couldn't save"), false); return; }
      setStudent({ ...student, displayName: data.displayName });
      setEditingName(false);
      flash(l("已更新暱稱", "Nickname saved"));
    } catch {
      flash(l("網路錯誤", "Network error"), false);
    } finally {
      setBusy(false);
    }
  }

  const name = student ? student.displayName || student.studentName : "";

  return (
    <div className="flex-1 flex flex-col has-tabbar">
      <NavBar large title={l("我的", "Me")} />
      <main className="flex-1 px-4 pb-6 max-w-lg mx-auto w-full space-y-6">
        {!hydrated ? (
          <div className="lg-list h-[136px] animate-pulse" />
        ) : student ? (
          <div className="lg-list">
            <div className="lg-row !py-4">
              <span className="w-12 h-12 rounded-full grid place-items-center text-[20px] font-bold text-white shrink-0" style={{ background: "var(--tint)" }} aria-hidden="true">
                {name.charAt(0)}
              </span>
              <div className="flex-1 min-w-0">
                <p className="ios-headline lg-ink truncate">{name}</p>
                <p className="ios-footnote lg-ink-2 truncate">{student.className} · {student.studentId}</p>
              </div>
              <button type="button" onClick={() => setShowBarcode((v) => !v)} aria-expanded={showBarcode} className="lg-btn lg-btn-sm lg-thin lg-ink">
                {l("會員條碼", "Barcode")}
              </button>
            </div>
            {showBarcode && (
              <div className="px-4 pb-4">
                <div className="bg-white rounded-2xl p-3">
                  <MemberBarcode value={student.studentId} height={52} className="text-stone-900" />
                  <p className="text-center text-stone-500 text-xs font-mono mt-1.5 tracking-widest">{student.studentId}</p>
                </div>
              </div>
            )}
            <Link href="/wallet" transitionTypes={["nav-forward"]} className="lg-row">
              <span className="flex-1 ios-body lg-ink">{l("校園錢包", "Campus wallet")}</span>
              <span className="ios-body lg-ink-2 tabular-nums">{balance === null || !student ? "—" : `$${balance}`}</span>
              <Chevron />
            </Link>
          </div>
        ) : (
          <div className="ios-card px-5 py-5">
            <p className="ios-headline lg-ink">{l("登入學生帳號", "Log in with your student account")}</p>
            <p className="ios-subhead lg-ink-2 mt-1">{l("登入後可以下單、看訂單和使用校園錢包。", "Log in to order, see your orders and use your campus wallet.")}</p>
            <div className="flex gap-2 mt-4">
              <Link href="/login?next=/me" className="lg-btn lg-tinted flex-1">{l("登入", "Log in")}</Link>
              <Link href="/register" className="lg-btn lg-thin lg-ink flex-1">{l("註冊", "Sign up")}</Link>
            </div>
          </div>
        )}

        {notice && (
          <p className="ios-footnote text-center" role="status" style={{ color: notice.ok ? "var(--sys-green)" : "var(--sys-red)" }}>{notice.text}</p>
        )}

        {student && (
          <Group title={l("帳號", "Account")}>
            {editingName ? (
              <div className="lg-row !flex-col !items-stretch gap-2.5">
                <label htmlFor="nick" className="ios-footnote lg-ink-2">{l("暱稱", "Nickname")}</label>
                <input id="nick" value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={30} placeholder={l("想讓大家怎麼稱呼你", "What should we call you?")} className="lg-field" autoFocus />
                <div className="flex gap-2">
                  <button type="button" onClick={() => setEditingName(false)} className="lg-btn lg-thin lg-ink flex-1">{l("取消", "Cancel")}</button>
                  <button type="button" onClick={saveNickname} disabled={busy || !nickname.trim()} className="lg-btn lg-tinted flex-1">{busy ? "…" : l("儲存", "Save")}</button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => { setNickname(student.displayName || ""); setEditingName(true); }} className="lg-row w-full text-left">
                <span className="flex-1 ios-body lg-ink">{l("暱稱", "Nickname")}</span>
                <span className="ios-body lg-ink-2 truncate max-w-[50%]">{student.displayName || l("尚未設定", "Not set")}</span>
                <Chevron />
              </button>
            )}
            <Link href="/profile" transitionTypes={["nav-forward"]} className="lg-row">
              <span className="flex-1 ios-body lg-ink">{l("個人資料與密碼", "Profile and password")}</span>
              <Chevron />
            </Link>
          </Group>
        )}

        <Group title={l("通知", "Notifications")} footer={
          notifyMethod === "email" ? l("訂單狀態改變時寄 Email 給你", "We'll email you when your order changes")
          : notifyMethod === "push" ? l("訂單狀態改變時跳出通知", "You'll get a notification when your order changes")
          : l("不會通知你訂單狀態", "You won't be notified about your orders")
        }>
          <div className="lg-row">
            <Segmented<NotifyMethod>
              className="flex-1"
              ariaLabel={l("通知方式", "Notification method")}
              value={notifyMethod}
              onChange={changeNotify}
              options={[
                { value: "push", label: l("推播", "Push") },
                { value: "email", label: "Email" },
                { value: "none", label: l("關閉", "Off") },
              ]}
            />
          </div>
          {student && notifyMethod !== "none" && (
            <button type="button" onClick={sendTest} className="lg-row w-full text-left">
              <span className="flex-1 ios-body" style={{ color: "var(--tint)" }}>{l("寄一則測試通知", "Send a test notification")}</span>
            </button>
          )}
        </Group>

        <Group title={l("外觀與語言", "Appearance and language")}>
          <div className="lg-row">
            <span className="ios-body lg-ink w-14 shrink-0">{l("外觀", "Theme")}</span>
            <Segmented<Theme>
              className="flex-1"
              ariaLabel={l("外觀", "Theme")}
              value={theme}
              onChange={setTheme}
              options={[
                { value: "light", label: l("淺色", "Light") },
                { value: "dark", label: l("深色", "Dark") },
                { value: "system", label: l("自動", "Auto") },
              ]}
            />
          </div>
          <div className="lg-row">
            <span className="ios-body lg-ink w-14 shrink-0">{l("語言", "Language")}</span>
            <Segmented<Locale>
              className="flex-1"
              ariaLabel={l("語言", "Language")}
              value={locale}
              onChange={setLocale}
              options={[
                { value: "zh-TW", label: "中文" },
                { value: "en", label: "English" },
              ]}
            />
          </div>
          <label className="lg-row">
            <span className="flex-1 ios-body lg-ink">{l("減少透明效果", "Reduce transparency")}</span>
            <input type="checkbox" role="switch" className="ios-switch" checked={glass === "off"} onChange={(e) => setGlass(e.target.checked ? "off" : "regular")} />
          </label>
        </Group>

        <Group title={l("聯絡熱食部", "Contact the cafeteria")}>
          <a href="https://www.instagram.com/cyj._.1231" target="_blank" rel="noopener noreferrer" className="lg-row">
            <span className="flex-1 ios-body lg-ink">Instagram</span>
            <Chevron />
          </a>
          <a href="mailto:pyps0990@gmail.com" className="lg-row">
            <span className="flex-1 ios-body lg-ink">Email</span>
            <Chevron />
          </a>
        </Group>

        {student && (
          <div className="lg-list">
            <button type="button" onClick={logout} className="lg-row w-full justify-center ios-body font-medium" style={{ color: "var(--sys-red)" }}>
              {l("登出", "Log out")}
            </button>
          </div>
        )}

        <p className="text-center ios-footnote lg-ink-3">內湖高中熱食部</p>
      </main>
      <TabBar />
    </div>
  );
}

function Group({ title, footer, children }: { title: string; footer?: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="ios-section-header">{title}</h2>
      <div className="lg-list">{children}</div>
      {footer && <p className="ios-footnote lg-ink-3 px-4 pt-1.5">{footer}</p>}
    </section>
  );
}

function Chevron() {
  return (
    <svg width="8" height="14" viewBox="0 0 8 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="lg-ink-3 shrink-0" aria-hidden="true"><path d="M1 1l6 6-6 6" /></svg>
  );
}
