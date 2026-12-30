"use client";

import { useState } from "react";
import { BellRing, MessageCircleQuestion, Truck, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { ko } from "date-fns/locale";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { useNotificationUnread } from "@/hooks/useNotificationUnread";
import { useGetNotifications } from "@/lib/queries/notifications";
import { NotificationType } from "@/types/notification";
import { queryClient } from "@/components/providers/ReactQueryProvider";

function getNotificationIcon(type: string) {
  switch (type) {
    case "product_inquiry_answered":
    case "inquiry_answered":
      return MessageCircleQuestion;
    case "order_status":
    default:
      return Truck;
  }
}

// 보일지 말지는 서버 컴포넌트(NotificationLinkBtn)가 이미 세션으로 확인하고
// 이 컴포넌트를 렌더할지 말지로 결정함. 여기서 user를 쓰는 건 알림 목록
// 조회(useGetNotifications)에 필요한 user.id 때문이지, 표시 여부 판단용이 아님.
export default function NotificationLinkBtnClient() {
  const { user } = useAuthStore();
  const { unreadCount, markAllRead, markOneRead } = useNotificationUnread();
  const [isOpen, setIsOpen] = useState(false);
  const { data: notifications } = useGetNotifications(user?.id ?? "", isOpen);
  const router = useRouter();

  const handleItemClick = async (notification: NotificationType) => {
    if (!notification.is_read) {
      await markOneRead(notification.id);
    }
    setIsOpen(false);
    if (notification.link) {
      // staleTime(5분) 안에 이미 들렀던 페이지면 캐시된 옛 데이터가 그대로
      // 보이므로, 알림을 확인한 시점엔 관련 쿼리를 무효화한다.
      await queryClient.invalidateQueries({ queryKey: ["orders"] });
      router.push(notification.link);
    }
  };

  const handleMarkReadClick = async (
    e: React.MouseEvent,
    notificationId: string,
  ) => {
    e.stopPropagation();
    await markOneRead(notificationId);
  };

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className="cursor-pointer p-1 relative"
        aria-label="주문 알림"
      >
        <BellRing size={16} />
        {unreadCount > 0 && (
          <span className="absolute top-0 right-0 bg-red-500 text-white text-[9px] rounded-full min-w-[12px] h-[12px] flex items-center justify-center px-0 font-bold leading-[12px]">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute right-0 top-full mt-2 w-80 max-w-[90vw] bg-white border border-gray-200 rounded-md shadow-lg z-50 text-left">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
              <p className="text-sm font-bold text-gray-800">
                {unreadCount > 0
                  ? `${unreadCount}개의 새로운 알림`
                  : "알림"}
              </p>
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-xs text-gray-500 hover:text-gray-800 cursor-pointer"
                >
                  모두 읽기
                </button>
              )}
            </div>

            <ul className="max-h-80 overflow-y-auto">
              {notifications?.length ? (
                notifications.map((notification) => {
                  const Icon = getNotificationIcon(notification.type);
                  return (
                    <li
                      key={notification.id}
                      className="flex items-start border-b border-gray-50 last:border-b-0"
                    >
                      <button
                        onClick={() => handleItemClick(notification)}
                        className="flex-1 min-w-0 flex items-start gap-2 px-4 py-3 hover:bg-gray-50 text-left cursor-pointer"
                      >
                        <Icon
                          size={16}
                          className="text-gray-500 shrink-0 mt-0.5"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-gray-800 truncate">
                            {notification.title}
                          </p>
                          {notification.body && (
                            <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">
                              {notification.body}
                            </p>
                          )}
                          <p className="text-[10px] text-gray-400 mt-1">
                            {formatDistanceToNow(
                              new Date(notification.created_at),
                              { addSuffix: true, locale: ko },
                            )}
                          </p>
                        </div>
                      </button>

                      <button
                        onClick={(e) => handleMarkReadClick(e, notification.id)}
                        aria-label="읽음 처리"
                        className="p-3 text-gray-400 hover:text-gray-700 cursor-pointer shrink-0"
                      >
                        <X size={14} />
                      </button>
                    </li>
                  );
                })
              ) : (
                <li className="px-4 py-8 text-center text-xs text-gray-400">
                  알림이 없습니다.
                </li>
              )}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
