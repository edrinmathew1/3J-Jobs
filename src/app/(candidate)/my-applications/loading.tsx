import { PageLoadingSkeleton } from "@/components/ui/PageLoadingSkeleton";

export default function MyApplicationsLoading() {
  return <PageLoadingSkeleton title="Loading your applications..." cards={3} />;
}
