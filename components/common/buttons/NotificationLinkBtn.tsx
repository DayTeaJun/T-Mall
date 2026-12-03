"use client";

import { Bell } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { useNotificationUnread } from "@/hooks/useNotificationUnread";

export default function NotificationLinkBtn() {
  const { user } = useAuthStore();
  const { unreadCount, markAllRead } = useNotificationUnread();
  const router = useRouter();

  if (!user) return null;

  const handleClick = async () => {
    await markAllRead();
    router.push("/mypage/order-list");
  };

  return (
    <button
      onClick={handleClick}
      className="cursor-pointer p-1 relative"
      aria-label="주문 알림"
    >
      <Bell size={20} />
      {unreadCount > 0 && (
        <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] rounded-full min-w-[16px] h-[16px] flex items-center justify-center px-1 leading-none font-bold">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
    </button>
  );
}
