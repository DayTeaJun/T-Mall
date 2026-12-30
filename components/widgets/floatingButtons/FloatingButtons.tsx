import { getServerSession } from "@/lib/config/supabase/server/getServerSession";
import FloatingButtonsClient from "./FloatingButtonsClient";

// auth.getUser()(네트워크 왕복) 대신 미들웨어가 이미 확인해둔 값을 헤더로
// 재활용하는 getServerSession()을 써서 응답 속도 변동을 줄임 (CartLinkBtn과 동일).
export default async function FloatingButtons() {
  const { user } = await getServerSession();

  return <FloatingButtonsClient isLoggedIn={!!user} />;
}
