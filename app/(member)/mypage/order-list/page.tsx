import { Suspense } from "react";
import OrderListSection from "./_components/OrderListSection";

export default function OrderListPage() {
  return (
    <Suspense fallback={null}>
      <OrderListSection />
    </Suspense>
  );
}
