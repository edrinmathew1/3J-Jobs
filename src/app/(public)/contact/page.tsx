import type { Metadata } from "next";
import { Mail, MapPin } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact the 3J Infotech Solutions recruitment and talent team.",
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <h1 className="text-brand-navy text-3xl font-bold tracking-tight">
        Contact Our Hiring Team
      </h1>
      <p className="text-muted-foreground">
        Have questions about an open role, accessibility accommodations, or your
        submitted application? Reach out to our talent team below.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Mail className="text-primary h-4 w-4" aria-hidden="true" />
              Recruitment Email
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-sm">
            <a
              href="mailto:careers@3jinfotechsolutions.com"
              className="text-primary font-medium hover:underline"
            >
              careers@3jinfotechsolutions.com
            </a>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="text-primary h-4 w-4" aria-hidden="true" />
              Locations
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-sm">
            Bengaluru, Kochi, Chennai & Remote across India
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
