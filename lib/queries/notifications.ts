import { useQuery } from "@tanstack/react-query";
import { createBrowserSupabaseClient } from "@/lib/config/supabase/client";
import { NotificationType } from "@/types/notification";

const NOTIFICATION_LIST_LIMIT = 10;

export async function getNotifications(
  userId: string,
): Promise<NotificationType[]> {
  const supabase = createBrowserSupabaseClient();

  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .eq("is_read", false)
    .order("created_at", { ascending: false })
    .limit(NOTIFICATION_LIST_LIMIT);

  if (error) throw error;
  return (data ?? []) as NotificationType[];
}

export function useGetNotifications(userId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["notifications", userId],
    queryFn: () => getNotifications(userId),
    enabled: !!userId && enabled,
  });
}
