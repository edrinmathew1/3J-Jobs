import { PageLoadingSkeleton } from "@/components/ui/PageLoadingSkeleton";

export default function AdminProtectedLoading() {
  return <PageLoadingSkeleton title="Loading CRM workspace..." cards={4} />;
}
