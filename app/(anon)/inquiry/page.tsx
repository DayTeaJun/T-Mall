import { Suspense } from "react";
import InquiryListSection from "./_components/InquiryListSection";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="max-w-7xl mx-auto">
      <h1 className="text-xl font-bold mb-4">고객센터</h1>
      <Suspense fallback={null}>
        <InquiryListSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

export default Page;
