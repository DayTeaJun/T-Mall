"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createBrowserSupabaseClient } from "../../lib/config/supabase/client";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { UserType } from "../../types/user";
import { getMyProfile } from "@/lib/actions/auth";

interface Props {
  user: UserType | null;
}

// 트리 어딘가(children을 감쌀 필요 없음, AuthSync가 형제로 렌더링)에서 실행만 되면
// 되는 컴포넌트 — Zustand는 모듈 전역이라 어디서 setUser를 호출하든 구독자 전체가
// 갱신됨. 유저 인증 상태 변경, 이름 변경, 로그인 상태, 토큰 만료 등 이벤트 구독.
export default function AuthProvider({ user }: Props) {
  const supabase = createBrowserSupabaseClient();
  const router = useRouter();

  const { setUser } = useAuthStore();

  useEffect(() => {
    // user prop은 AuthSync의 서버 측 세션 조회 결과. 혹시 그 사이 세션이 바뀌었거나
    // (다른 탭 로그아웃 등) 어긋나는 경우를 대비해, 실제 브라우저 세션(로컬 저장소
    // 읽기라 서버 왕복 없음)과 비교해 다를 때만 진짜 프로필을 다시 불러와 보정한다.
    const syncUser = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const sessionUserId = session?.user?.id ?? null;

      if (sessionUserId === (user?.id ?? null)) {
        setUser(user ?? null);
        return;
      }

      if (!sessionUserId) {
        setUser(null);
        return;
      }

      const profile = await getMyProfile(sessionUserId);
      setUser({
        id: sessionUserId,
        email: session?.user.email ?? "",
        user_name: profile?.user_name ?? "",
        level: profile?.level ?? 1,
        profile_image_url: profile?.profile_image_url,
        phone: profile?.phone,
        status: profile?.status ?? undefined,
        created_at: profile?.created_at ?? undefined,
        updated_at: profile?.updated_at ?? undefined,
        last_login_at: profile?.last_login_at ?? undefined,
        address: profile?.address ?? undefined,
      });
    };

    syncUser();

    const {
      data: { subscription: authListener },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.access_token) {
        supabase.realtime.setAuth(session.access_token);
      }

      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        router.refresh();
      }
    });

    return () => {
      authListener.unsubscribe();
    };
  }, [supabase, router, setUser, user]);

  return null;
}
