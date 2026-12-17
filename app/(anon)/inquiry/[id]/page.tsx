import React, { Suspense } from "react";
import InquiryDetailSection from "./_components/InquiryDetailSection";

interface PageProps {
  params: Promise<{ id: string }>;
}

function InquiryDetailPage({ params }: PageProps) {
  return (
    <div className="w-full text-black">
      <Suspense fallback={null}>
        <InquiryDetailSection params={params} />
      </Suspense>
    </div>
  );
}

export default InquiryDetailPage;
