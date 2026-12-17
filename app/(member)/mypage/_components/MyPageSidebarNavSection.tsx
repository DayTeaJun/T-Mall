import SidebarNav from "./SidebarNav";
import { getServerSession } from "@/lib/config/supabase/server/getServerSession";

export default async function MyPageSidebarNavSection() {
  const { user } = await getServerSession();
  return <SidebarNav user={user} />;
}
