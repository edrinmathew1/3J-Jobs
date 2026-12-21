import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";

export function JobCardSkeleton() {
  return (
    <Card className="flex h-full flex-col" aria-hidden="true">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="bg-muted h-5 w-28 animate-pulse rounded-full" />
          <div className="bg-muted h-5 w-16 animate-pulse rounded-full" />
        </div>
        <div className="bg-muted mt-3 h-6 w-3/4 animate-pulse rounded" />
      </CardHeader>
      <CardContent className="flex-1 space-y-2.5">
        <div className="bg-muted h-4 w-2/3 animate-pulse rounded" />
        <div className="bg-muted h-4 w-1/2 animate-pulse rounded" />
      </CardContent>
      <CardFooter className="border-border/60 border-t pt-4">
        <div className="bg-muted h-4 w-32 animate-pulse rounded" />
      </CardFooter>
    </Card>
  );
}
