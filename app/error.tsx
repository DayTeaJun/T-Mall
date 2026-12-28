"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import Link from "next/link";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="text-center px-4 py-20 flex flex-col items-center justify-center gap-6">
      <TriangleAlert size={100} className="text-yellow-500 mb-5" />
      <h1 className="text-2xl font-bold">일시적인 오류가 발생했습니다.</h1>
      <p className="text-gray-500 text-[14px]">
        잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터로 문의해 주세요.
      </p>

      <div className="flex gap-3">
        {/* 데이터를 다시 조회해서 에러가 난 화면만 새로 그림 */}
        <button
          type="button"
          onClick={() => retry()}
          className="bg-gray-800 rounded-md px-5 py-3 hover:underline cursor-pointer text-white text-sm font-bold"
        >
          다시 시도
        </button>
        <Link
          href="/"
          className="border border-gray-300 rounded-md px-5 py-3 hover:underline cursor-pointer text-gray-800 text-sm font-bold"
        >
          홈으로 돌아가기
        </Link>
      </div>
    </div>
  );
}
