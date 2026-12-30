"use client";

import ChattingBtn from "./ChattingBtn";
import TopBtn from "./TopBtn";

// 보일지 말지는 서버 컴포넌트(FloatingButtons)가 세션으로 이미 판단해서
// isLoggedIn으로 내려줌 - 클라이언트 zustand 스토어가 채워지길 기다리지 않음.
function FloatingButtonsClient({ isLoggedIn }: { isLoggedIn: boolean }) {
  return (
    <div className="hidden sm:flex fixed bottom-5 right-5 z-50 items-center gap-4">
      <TopBtn />
      {isLoggedIn && <ChattingBtn />}
    </div>
  );
}

export default FloatingButtonsClient;
