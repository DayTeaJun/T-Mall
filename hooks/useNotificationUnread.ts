"use client";

import { useEffect } from "react";
import { createBrowserSupabaseClient } from "@/lib/config/supabase/client";
import { RealtimeChannel } from "@supabase/supabase-js";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { useNotificationStore } from "@/lib/store/useNotificationStore";
import { queryClient } from "@/components/providers/ReactQueryProvider";

const supabase = createBrowserSupabaseClient();

// useChatUnread와 동일한 구조: realtime 구독은 모듈 전역에서 단 하나만 만들고,
// unreadCount는 zustand 스토어로 공유한다.
let activeChannel: RealtimeChannel | null = null;
let activeUserId: string | null = null;
let subscriberCount = 0;

const fetchUnreadCount = async (userId: string) => {
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("is_read", false);

  if (!error && count !== null) {
    useNotificationStore.getState().setUnreadCount(count);
  }
};

const ensureSubscription = async (userId: string) => {
  // 동기적으로 먼저 점유 표시 - 여러 컴포넌트의 useEffect가 거의 동시에
  // 호출해도 이 줄은 await 전이라 순서대로 실행되므로, 뒤에 들어온 쪽은
  // 바로 여기서 걸러짐 (중복 채널 생성 방지)
  if (activeUserId === userId) return;
  activeUserId = userId;

  if (activeChannel) {
    await supabase.removeChannel(activeChannel);
    activeChannel = null;
  }

  await fetchUnreadCount(userId);

  const channelName = `notifications_${userId}`;

  const existingChannels = supabase.getChannels();
  for (const ch of existingChannels) {
    if (ch.topic === `realtime:${channelName}`) {
      await supabase.removeChannel(ch);
    }
  }

  activeChannel = supabase
    .channel(channelName)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${userId}`,
      },
      async () => {
        await fetchUnreadCount(userId);
        queryClient.invalidateQueries({ queryKey: ["notifications", userId] });
      },
    )
    .subscribe((status, err) => {
      if (err) console.error("❌ 알림 Realtime 에러:", err);
    });
};

const teardownSubscription = async () => {
  if (activeChannel) {
    await supabase.removeChannel(activeChannel);
    activeChannel = null;
  }
  activeUserId = null;
};

export function useNotificationUnread() {
  const { user } = useAuthStore();
  const unreadCount = useNotificationStore((state) => state.unreadCount);

  useEffect(() => {
    if (!user?.id) return;

    subscriberCount += 1;
    ensureSubscription(user.id);

    return () => {
      subscriberCount -= 1;
      if (subscriberCount <= 0) {
        teardownSubscription();
      }
    };
  }, [user?.id]);

  const markAllRead = async () => {
    if (!user?.id) return;

    useNotificationStore.getState().setUnreadCount(0);
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", user.id)
      .eq("is_read", false);

    if (error) {
      console.error("❌ 알림 읽음 처리 실패:", error);
    }
    queryClient.invalidateQueries({ queryKey: ["notifications", user.id] });
  };

  const markOneRead = async (notificationId: string) => {
    if (!user?.id) return;

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", notificationId);

    if (error) {
      console.error("❌ 알림 읽음 처리 실패:", error);
      return;
    }

    await fetchUnreadCount(user.id);
    queryClient.invalidateQueries({ queryKey: ["notifications", user.id] });
  };

  return { unreadCount, markAllRead, markOneRead };
}
