import InquiryDetailComponent from "./InquiryDetailComponent";

export default async function InquiryDetailSection({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <InquiryDetailComponent inquiryId={Number(id)} />;
}
