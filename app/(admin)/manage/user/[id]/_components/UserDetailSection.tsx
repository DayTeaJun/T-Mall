import UserDetailClient from "./UserDetailClient";

export default async function UserDetailSection({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = (await params).id;

  return <UserDetailClient userId={id} />;
}
