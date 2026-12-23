import type { ReactNode } from "react";
import { Link } from "react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "~/lib/utils";

type LessonLink = { id: number; title: string };

function NavigationLabel({
  caption,
  children,
}: {
  caption: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{caption}</div>
      <div className="font-medium text-foreground">{children}</div>
    </div>
  );
}

const LINK_CLASS =
  "flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground";

export function LessonNavigation({
  course,
  prevLesson,
  nextLesson,
}: {
  course: { title: string; slug: string };
  prevLesson: LessonLink | null;
  nextLesson: LessonLink | null;
}) {
  const coursePath = `/courses/${course.slug}`;

  return (
    <div className="flex items-center justify-between border-t pt-6">
      {prevLesson ? (
        <Link
          to={`${coursePath}/lessons/${prevLesson.id}`}
          className={LINK_CLASS}
        >
          <ChevronLeft className="size-4" />
          <NavigationLabel caption="Previous">
            {prevLesson.title}
          </NavigationLabel>
        </Link>
      ) : (
        <div />
      )}

      {nextLesson ? (
        <Link
          to={`${coursePath}/lessons/${nextLesson.id}`}
          className={cn(LINK_CLASS, "text-right")}
        >
          <NavigationLabel caption="Next">{nextLesson.title}</NavigationLabel>
          <ChevronRight className="size-4" />
        </Link>
      ) : (
        <Link to={coursePath} className={LINK_CLASS}>
          <NavigationLabel caption="Back to">{course.title}</NavigationLabel>
          <ChevronRight className="size-4" />
        </Link>
      )}
    </div>
  );
}
