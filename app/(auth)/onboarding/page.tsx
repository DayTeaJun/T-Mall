import { Suspense } from "react";
import OnboardingSection from "./_components/OnboardingSection";

export default function OnboardingPage() {
  return (
    <Suspense fallback={null}>
      <OnboardingSection />
    </Suspense>
  );
}
