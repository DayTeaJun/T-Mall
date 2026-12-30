import { Suspense } from "react";
import Header from "./Header";
import Footer from "./Footer";
import Main from "./Main";
import QuickPanel from "../widgets/QuickPanel";
import MobileBottomTabBar from "../widgets/MobileBottomTabBar";
import FloatingButtons from "../widgets/floatingButtons/FloatingButtons";

interface Props {
  children: React.ReactNode;
}

function LayoutSection({ children }: Props) {
  return (
    <>
      <Header />
      <Main>{children}</Main>
      <Footer />

      <Suspense fallback={null}>
        <QuickPanel />
      </Suspense>
      <Suspense fallback={null}>
        <MobileBottomTabBar />
      </Suspense>
      <Suspense fallback={null}>
        <FloatingButtons />
      </Suspense>
    </>
  );
}

export default LayoutSection;
