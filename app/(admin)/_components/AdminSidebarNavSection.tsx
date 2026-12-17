import SidebarNav from "./SidebarNav";
import { getServerSession } from "@/lib/config/supabase/server/getServerSession";

export default async function AdminSidebarNavSection() {
  const { user } = await getServerSession();
  return <SidebarNav level={user?.level} />;
}
