import { createServerSupabaseClient } from "@/lib/config/supabase/server/server";
import NotificationLinkBtnClient from "./NotificationLinkBtnClient";

// 로그인 여부를 클라이언트 zustand 스토어(비동기로 채워짐)가 아니라 서버가
// 쿠키로 이미 알고 있는 세션으로 바로 판단 - CartLinkBtn과 동일한 패턴.
// 이렇게 해야 "로그인했는데도 첫 화면엔 버튼이 없다가 나타나는" 깜빡임이 없음.
export default async function NotificationLinkBtn() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  return <NotificationLinkBtnClient />;
}
