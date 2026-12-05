"use client";

import { BellRing } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { useNotificationUnread } from "@/hooks/useNotificationUnread";
import { queryClient } from "@/components/providers/ReactQueryProvider";

export default function NotificationLinkBtn() {
  const { user } = useAuthStore();
  const { unreadCount, markAllRead } = useNotificationUnread();
  const router = useRouter();

  if (!user) return null;

  const handleClick = async () => {
    await markAllRead();
    // staleTime(5분) 안에 주문내역 페이지를 이미 들렀으면 캐시된 옛 상태가
    // 그대로 보이므로, 새 알림을 확인한 시점엔 주문 쿼리를 강제로 무효화한다.
    await queryClient.invalidateQueries({ queryKey: ["orders"] });
    router.push("/mypage/order-list");
  };

  return (
    <button
      onClick={handleClick}
      className="cursor-pointer p-1 relative"
      aria-label="주문 알림"
    >
      <BellRing size={20} />
      {unreadCount > 0 && (
        <span className="absolute top-0 right-0 bg-red-500 text-white text-[9px] rounded-full min-w-[12px] h-[12px] flex items-center justify-center px-0 font-bold leading-[12px]">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
    </button>
  );
}
