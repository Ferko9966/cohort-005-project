import { useEffect } from "react";
import { Link, useFetcher, useNavigate } from "react-router";
import { CheckCircle2, ChevronRight } from "lucide-react";
import { Button } from "~/components/ui/button";

type LessonCompletionProps = {
  lessonId: number;
  completed: boolean;
  next: { title: string; path: string } | null;
};

function CompletedLesson({ next }: Pick<LessonCompletionProps, "next">) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-2 text-green-600">
        <CheckCircle2 className="size-5" />
        <span className="font-medium">Lesson completed</span>
      </div>
      {next && (
        <Link to={next.path}>
          <Button variant="outline" size="sm">
            Up next: {next.title}
            <ChevronRight className="ml-1 size-4" />
          </Button>
        </Link>
      )}
    </div>
  );
}

function NextLessonLabel({
  isMarking,
  title,
}: {
  isMarking: boolean;
  title: string;
}) {
  if (isMarking) return "Completing...";
  return (
    <>
      Up next: {title}
      <ChevronRight className="ml-1 size-4" />
    </>
  );
}

export function LessonCompletion({
  lessonId,
  completed,
  next,
}: LessonCompletionProps) {
  const fetcher = useFetcher({ key: `mark-complete-${lessonId}` });
  const navigate = useNavigate();
  const isMarking = fetcher.state !== "idle";
  const justCompleted = fetcher.data?.success;
  const nextPath = next?.path;

  useEffect(() => {
    if (justCompleted && nextPath) navigate(nextPath);
  }, [justCompleted, nextPath, navigate]);

  if (completed || justCompleted) {
    return <CompletedLesson next={next} />;
  }

  return (
    <fetcher.Form method="post">
      <input type="hidden" name="intent" value="mark-complete" />
      <Button disabled={isMarking}>
        {next ? (
          <NextLessonLabel isMarking={isMarking} title={next.title} />
        ) : (
          <>
            <CheckCircle2 className="mr-2 size-4" />
            {isMarking ? "Marking..." : "Mark as Complete"}
          </>
        )}
      </Button>
    </fetcher.Form>
  );
}
