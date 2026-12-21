import { PageLoadingSkeleton } from "@/components/ui/PageLoadingSkeleton";

export default function CandidateAccountLoading() {
  return (
    <PageLoadingSkeleton title="Loading your candidate profile..." cards={2} />
  );
}
