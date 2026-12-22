import Link from "next/link";
import { Briefcase, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function OfflinePage() {
  return (
    <div className="bg-background text-foreground flex min-h-screen items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <div className="bg-secondary text-primary mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl">
            <WifiOff className="h-6 w-6" aria-hidden="true" />
          </div>
          <CardTitle className="text-brand-navy text-xl">
            You&apos;re Offline
          </CardTitle>
          <CardDescription>
            No internet connection detected. Previously visited public job
            listings remain available, and any saved application drafts are
            safely stored on your device.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link href="/jobs">
            <Button className="h-11 w-full sm:w-auto">
              <Briefcase className="mr-2 h-4 w-4" aria-hidden="true" />
              Browse Cached Jobs
            </Button>
          </Link>
          <Link href="/">
            <Button variant="outline" className="h-11 w-full sm:w-auto">
              Return Home
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
