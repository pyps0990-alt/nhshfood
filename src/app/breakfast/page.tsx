import { redirect } from "next/navigation";

/** Old menu address; the menu now lives at /menu with a breakfast/lunch switch. */
export default async function Page({ searchParams }: { searchParams: Promise<{ cart?: string }> }) {
  const { cart } = await searchParams;
  redirect(cart === "1" ? "/checkout?dept=breakfast" : "/menu?dept=breakfast");
}
