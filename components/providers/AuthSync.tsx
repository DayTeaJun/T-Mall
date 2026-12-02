import { getServerSession } from "@/lib/config/supabase/server/getServerSession";
import AuthProvider from "./AuthProvider";

// RootLayout이 직접 await getServerSession()을 호출하면 {children}(페이지 본문)까지
// 같은 동적 렌더링 강제에 묶인다. 이 컴포넌트를 children과 형제로 두고 <Suspense>로
// 감싸면, 세션 조회는 이 가지에서만 일어나고 페이지 본문은 그와 무관하게 렌더링된다.
export default async function AuthSync() {
  const { user } = await getServerSession();
  return <AuthProvider user={user} />;
}
