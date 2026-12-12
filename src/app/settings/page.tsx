import { redirect } from "next/navigation";

/** Settings now live on the 「我的」 tab. */
export default function SettingsPage() {
  redirect("/me");
}
