import { Settings, SquareUserRound, Store, User } from "lucide-react";
import Link from "next/link";
import SignOutBtn from "../common/buttons/SignOutBtn";
import SignInBtn from "../common/buttons/SignInBtn";
import { getServerSession } from "@/lib/config/supabase/server/getServerSession";

// Header에서 떼어낸 로그인 상태 표시 영역. 여기서 직접 세션을 읽어서, 이 부분만
// <Suspense>로 감싸 동적/정적 경계를 분리하는 실험용 컴포넌트.
export default async function HeaderAuthSection() {
  const { user } = await getServerSession();

  if (!user) {
    return (
      <>
        <SignInBtn />
        <Link href="/signup" className="text-black flex gap-1 items-center">
          <p className="text-[12px] sm:text-[14px]">회원가입</p>
          <SquareUserRound size={16} className="hidden sm:block" />
        </Link>
      </>
    );
  }

  return (
    <>
      <SignOutBtn />

      <Link
        href="/mypage/profile"
        className="text-black sm:flex gap-1 items-center hidden"
      >
        <p className="text-[12px] sm:text-[14px]">마이페이지</p>
        <User size={16} />
      </Link>

      {user.level === 3 && (
        <Link
          href="/manage/dashboard"
          className="text-black sm:flex gap-1 items-center hidden"
        >
          <p className="text-[12px] sm:text-[14px]">관리자</p>
          <Settings size={16} />
        </Link>
      )}

      {user.level === 2 && (
        <Link
          href="/manage/dashboard"
          className="text-black sm:flex gap-1 items-center hidden"
        >
          <p className="text-[12px] sm:text-[14px]">판매자</p>
          <Store size={16} />
        </Link>
      )}
    </>
  );
}
