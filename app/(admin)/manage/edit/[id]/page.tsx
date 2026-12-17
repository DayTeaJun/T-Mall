import { Suspense } from "react";
import EditProductSection from "./_components/EditProductSection";

export default function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <EditProductSection params={params} />
    </Suspense>
  );
}
