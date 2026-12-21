"use client";

import { useRef, useState } from "react";
import {
  Bold,
  Code2,
  Eye,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { sanitizeJobHtml } from "@/lib/security/sanitize-html";

interface RichTextEditorProps {
  id: string;
  value: string;
  onChange: (html: string) => void;
}

export function RichTextEditor({ id, value, onChange }: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [sourceMode, setSourceMode] = useState(false);

  function execFormat(command: string, arg?: string) {
    if (sourceMode) return;
    editorRef.current?.focus();
    document.execCommand(command, false, arg);
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  }

  function handleInsertLink() {
    if (sourceMode) return;
    const raw = window.prompt(
      "Enter HTTPS URL (e.g. https://3jinfotechsolutions.com):"
    );
    if (!raw) return;
    try {
      const parsed = new URL(raw.trim());
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        execFormat("createLink", parsed.toString());
      }
    } catch {
      // Ignore malformed URLs
    }
  }

  return (
    <div className="border-input bg-background overflow-hidden rounded-lg border">
      <div className="border-border bg-muted/40 flex flex-wrap items-center justify-between gap-2 border-b px-2.5 py-2">
        <div className="flex flex-wrap items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Bold"
            disabled={sourceMode}
            onClick={() => execFormat("bold")}
          >
            <Bold className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Italic"
            disabled={sourceMode}
            onClick={() => execFormat("italic")}
          >
            <Italic className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Heading 2"
            disabled={sourceMode}
            onClick={() => execFormat("formatBlock", "H2")}
          >
            <Heading2 className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Heading 3"
            disabled={sourceMode}
            onClick={() => execFormat("formatBlock", "H3")}
          >
            <Heading3 className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Bullet list"
            disabled={sourceMode}
            onClick={() => execFormat("insertUnorderedList")}
          >
            <List className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Numbered list"
            disabled={sourceMode}
            onClick={() => execFormat("insertOrderedList")}
          >
            <ListOrdered className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Insert link"
            disabled={sourceMode}
            onClick={handleInsertLink}
          >
            <Link2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setSourceMode((prev) => !prev)}
        >
          {sourceMode ? (
            <>
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Visual Editor
            </>
          ) : (
            <>
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              HTML Source
            </>
          )}
        </Button>
      </div>

      {sourceMode ? (
        <textarea
          id={id}
          rows={12}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="bg-background text-foreground w-full p-3 font-mono text-xs focus-visible:outline-none"
        />
      ) : (
        <div
          id={id}
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Job description rich text editor"
          onInput={(e) =>
            onChange((e.currentTarget as HTMLDivElement).innerHTML)
          }
          dangerouslySetInnerHTML={{ __html: sanitizeJobHtml(value) }}
          className="min-h-[220px] space-y-2 p-3 text-sm leading-relaxed focus:outline-none [&_h2]:text-lg [&_h2]:font-bold [&_h3]:text-base [&_h3]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ol]:ml-5 [&_ol]:list-decimal"
        />
      )}
    </div>
  );
}
