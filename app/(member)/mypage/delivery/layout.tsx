"use client";

import { useAuthStore } from "@/lib/store/useAuthStore";
import { useEffect, useState } from "react";
import PasswordGate from "../profile/edit/_components/PasswordGate";

export default function DeliveryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isVerified, setVerified, checkIsExpired } = useAuthStore();
  const [isClient, setIsClient] = useState(false);

  const isOAuth = user?.app_metadata?.provider !== "email";

  useEffect(() => {
    // 서버 렌더링 시점엔 클라이언트 여부를 알 수 없어 hydration mismatch
    // 방지를 위해 마운트 후에만 true로 전환 - 정당한 effect 사용
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsClient(true);

    if (!isOAuth && isVerified && checkIsExpired()) {
      setVerified(false);
    }
  }, [isVerified, isOAuth, checkIsExpired, setVerified]);

  if (!isClient) return null;

  const needsVerification = !isOAuth && (!isVerified || checkIsExpired());

  if (needsVerification) {
    return (
      <PasswordGate prevPage="delivery" onVerified={() => setVerified(true)} />
    );
  }

  return <>{children}</>;
}
