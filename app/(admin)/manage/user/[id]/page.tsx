import { Suspense } from "react";
import UserDetailSection from "./_components/UserDetailSection";

export default function UserManageMentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-4">
      <Suspense fallback={null}>
        <UserDetailSection params={params} />
      </Suspense>
    </div>
  );
}
