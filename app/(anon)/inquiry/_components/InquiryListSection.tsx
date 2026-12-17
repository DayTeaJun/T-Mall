import InquiryLists from "./InquiryLists";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default async function InquiryListSection({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const resolvedSearchParams = await searchParams;

  const query = (resolvedSearchParams.query as string) || "";
  const page = Number(resolvedSearchParams.page) || 1;
  const type = (resolvedSearchParams.type as string) || "all";

  return <InquiryLists page={page} query={query} type={type} />;
}
