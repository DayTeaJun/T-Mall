import { getServerSession } from "@/lib/config/supabase/server/getServerSession";
import NotificationLinkBtnClient from "./NotificationLinkBtnClient";

// 로그인 여부를 클라이언트 zustand 스토어(비동기로 채워짐)가 아니라 서버가
// 쿠키로 이미 알고 있는 세션으로 바로 판단 - CartLinkBtn과 동일한 패턴.
// 이렇게 해야 "로그인했는데도 첫 화면엔 버튼이 없다가 나타나는" 깜빡임이 없음.
// auth.getUser()(네트워크 왕복) 대신 미들웨어가 이미 확인해둔 값을 헤더로
// 재활용하는 getServerSession()을 써서 응답 속도 변동도 같이 줄임.
export default async function NotificationLinkBtn() {
  const { user } = await getServerSession();

  if (!user) return null;

  return <NotificationLinkBtnClient />;
}
