import { Suspense } from "react";
import { CheckoutScreen } from "./CheckoutScreen";

export default function CheckoutPage() {
  return (
    <Suspense fallback={null}>
      <CheckoutScreen />
    </Suspense>
  );
}
