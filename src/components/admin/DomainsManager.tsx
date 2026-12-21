"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import {
  createDomainAction,
  deleteDomainAction,
  toggleDomainActiveAction,
} from "@/actions/crm-domains";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Database } from "@/lib/supabase/database.types";
import { slugifyText } from "@/lib/validation/crm";

type DomainRow = Database["public"]["Tables"]["domains"]["Row"];

interface DomainsManagerProps {
  domains: DomainRow[];
  canDelete: boolean;
}

export function DomainsManager({ domains, canDelete }: DomainsManagerProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await createDomainAction({
        name,
        slug,
        isActive: true,
      });
      if (!res.ok) {
        setError(res.message ?? "Could not create domain.");
        return;
      }
      setName("");
      setSlug("");
      setSlugTouched(false);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleToggle(domainId: string, nextActive: boolean) {
    const res = await toggleDomainActiveAction(domainId, nextActive);
    if (!res.ok && res.message) {
      window.alert(res.message);
    }
    router.refresh();
  }

  async function handleDelete(domainId: string) {
    if (!window.confirm("Delete this domain?")) return;
    const res = await deleteDomainAction(domainId);
    if (!res.ok && res.message) {
      window.alert(res.message);
    }
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Add Job Domain</CardTitle>
        </CardHeader>
        <CardContent>
          {error && (
            <div
              role="alert"
              className="border-destructive/30 bg-destructive/10 text-destructive mb-3 rounded-lg border px-3 py-2 text-sm"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => {
                const v = e.target.value;
                setName(v);
                if (!slugTouched) setSlug(slugifyText(v));
              }}
              placeholder="Cybersecurity"
              aria-label="Domain name"
              className="border-input bg-background h-10 rounded-md border px-3 text-sm"
            />
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              placeholder="cybersecurity"
              aria-label="Domain slug"
              className="border-input bg-background h-10 rounded-md border px-3 font-mono text-sm"
            />
            <Button type="submit" disabled={loading}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {loading ? "Adding..." : "Add Domain"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-border bg-muted/40 text-muted-foreground border-b text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {domains.map((domain) => (
                  <tr key={domain.id}>
                    <td className="px-4 py-3 font-semibold">{domain.name}</td>
                    <td className="text-muted-foreground px-4 py-3 font-mono text-xs">
                      {domain.slug}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={domain.is_active ? "default" : "secondary"}
                      >
                        {domain.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="flex items-center gap-2 px-4 py-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void handleToggle(domain.id, !domain.is_active)
                        }
                      >
                        {domain.is_active ? "Deactivate" : "Activate"}
                      </Button>
                      {canDelete && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => void handleDelete(domain.id)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
