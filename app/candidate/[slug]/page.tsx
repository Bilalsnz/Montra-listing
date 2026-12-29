import CandidateProfile from "./CandidateProfile";

export default async function CandidatePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <CandidateProfile slug={slug} />;
}
