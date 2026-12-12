import { redirect } from "next/navigation";

/** The old combined cart page now lives at /checkout. */
export default function CartPage() {
  redirect("/checkout");
}
