import { Suspense } from "react";
import ProductReviewSection from "./_components/ProductReviewSection";

export default function ProductReview({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <ProductReviewSection params={params} />
    </Suspense>
  );
}
