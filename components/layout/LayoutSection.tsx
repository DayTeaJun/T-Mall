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

      <QuickPanel />
      <MobileBottomTabBar />
      <FloatingButtons />
    </>
  );
}

export default LayoutSection;
