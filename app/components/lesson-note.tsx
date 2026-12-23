import { useFetcher } from "react-router";
import { ChevronDown, NotebookPen } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Textarea } from "~/components/ui/textarea";
import { formatRelativeTime } from "~/lib/utils";

type Note = { body: string; updatedAt: string };

function NoteSummary({ note }: { note: Note | null }) {
  return (
    <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted [&::-webkit-details-marker]:hidden">
      <NotebookPen className="size-4 shrink-0 text-muted-foreground" />
      <h2 className="shrink-0 font-medium">
        {note ? "Your note" : "Add a note"}
      </h2>
      {note && (
        <span className="w-0 grow truncate text-muted-foreground group-open:invisible">
          {note.body}
        </span>
      )}
      <ChevronDown className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
    </summary>
  );
}

export function LessonNote({ note }: { note: Note | null }) {
  const fetcher = useFetcher<{ ok: boolean; error?: string }>();
  const isSaving = fetcher.state !== "idle";
  const error = fetcher.data?.error;

  return (
    <details className="group mb-8 rounded-lg border">
      <NoteSummary note={note} />

      <fetcher.Form method="post" className="space-y-2 px-3 pt-1 pb-3">
        <input type="hidden" name="intent" value="save-note" />
        <Textarea
          name="body"
          aria-label="Your note"
          defaultValue={note?.body ?? ""}
          placeholder="Only you can read this."
          className="resize-y"
        />
        <div className="flex items-center gap-3">
          <Button type="submit" size="sm" disabled={isSaving}>
            {isSaving ? "Saving..." : "Save"}
          </Button>
          {error && (
            <span role="alert" className="text-sm text-red-600">
              {error}
            </span>
          )}
          {!error && note && (
            <span
              suppressHydrationWarning
              className="text-xs text-muted-foreground"
            >
              Last edited {formatRelativeTime(note.updatedAt)}
            </span>
          )}
        </div>
      </fetcher.Form>
    </details>
  );
}
