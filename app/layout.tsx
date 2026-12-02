import type { Metadata } from "next";
import { Suspense } from "react";
import LayoutSection from "@/components/layout/LayoutSection";
import ReactQueryClientProvider from "@/components/providers/ReactQueryProvider";
import AuthSync from "@/components/providers/AuthSync";
import Toaster from "@/components/ui/sonner";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "T-Mall",
  description:
    "티셔츠부터 아우터까지, 다양한 사이즈와 합리적인 가격으로 만나는 패션 쇼핑몰 T-Mall.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-[SUIT-Regular] min-h-screen flex flex-col">
        <ReactQueryClientProvider>
          {/* children과 형제 — AuthSync의 세션 조회가 children 렌더링을 막지 않음 */}
          <Suspense fallback={null}>
            <AuthSync />
          </Suspense>
          <Toaster />
          <LayoutSection>{children}</LayoutSection>
        </ReactQueryClientProvider>
      </body>
    </html>
  );
}
