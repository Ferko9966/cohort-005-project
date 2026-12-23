import { useState } from "react";
import { Link } from "react-router";
import { CheckCircle2, ChevronDown, Circle, PlayCircle } from "lucide-react";
import { LessonProgressStatus } from "~/db/schema";
import { cn } from "~/lib/utils";

export type Curriculum = Array<{
  id: number;
  title: string;
  lessons: Array<{ id: number; title: string }>;
}>;

type LessonSidebarProps = {
  course: { title: string; slug: string };
  curriculum: Curriculum;
  currentLessonId: number;
  lessonProgressMap: Record<number, string>;
  enrolled: boolean;
};

function StatusIcon({ status }: { status: string | undefined }) {
  if (status === LessonProgressStatus.Completed) {
    return <CheckCircle2 className="size-3.5 shrink-0 text-green-500" />;
  }
  if (status === LessonProgressStatus.InProgress) {
    return <PlayCircle className="size-3.5 shrink-0 text-blue-500" />;
  }
  return <Circle className="size-3.5 shrink-0" />;
}

function SidebarLesson({
  lesson,
  page,
}: {
  lesson: Curriculum[number]["lessons"][number];
  page: LessonSidebarProps;
}) {
  return (
    <li>
      <Link
        to={`/courses/${page.course.slug}/lessons/${lesson.id}`}
        className={cn(
          "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors",
          lesson.id === page.currentLessonId
            ? "bg-primary/10 font-medium text-primary"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
        )}
      >
        <StatusIcon
          status={page.enrolled ? page.lessonProgressMap[lesson.id] : undefined}
        />
        <span className="truncate">{lesson.title}</span>
      </Link>
    </li>
  );
}

function SidebarModule({
  module: mod,
  isExpanded,
  onToggle,
  page,
}: {
  module: Curriculum[number];
  isExpanded: boolean;
  onToggle: () => void;
  page: LessonSidebarProps;
}) {
  return (
    <div className="mb-1">
      <button
        onClick={onToggle}
        className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-foreground/80 hover:bg-muted"
      >
        <ChevronDown
          className={cn(
            "size-4 shrink-0 transition-transform",
            !isExpanded && "-rotate-90"
          )}
        />
        <span className="flex-1 text-left">{mod.title}</span>
      </button>

      {isExpanded && (
        <ul className="ml-4 space-y-0.5 py-1">
          {mod.lessons.map((lesson) => (
            <SidebarLesson key={lesson.id} lesson={lesson} page={page} />
          ))}
        </ul>
      )}
    </div>
  );
}

export function LessonSidebar(props: LessonSidebarProps) {
  const { course, curriculum, currentLessonId } = props;
  const [expandedModules, setExpandedModules] = useState<Set<number>>(
    () =>
      new Set(
        curriculum
          .filter((m) => m.lessons.some((l) => l.id === currentLessonId))
          .map((m) => m.id)
      )
  );

  function toggleModule(moduleId: number) {
    setExpandedModules((prev) => {
      const next = new Set(prev);
      if (!next.delete(moduleId)) next.add(moduleId);
      return next;
    });
  }

  return (
    <aside className="hidden w-72 shrink-0 border-r border-border lg:block">
      <div className="sticky top-0 flex h-screen flex-col overflow-y-auto">
        <div className="border-b border-border p-4">
          <Link
            to={`/courses/${course.slug}`}
            className="text-sm font-semibold hover:text-primary"
          >
            {course.title}
          </Link>
        </div>

        <nav className="flex-1 p-2">
          {curriculum.map((mod) => (
            <SidebarModule
              key={mod.id}
              module={mod}
              isExpanded={expandedModules.has(mod.id)}
              onToggle={() => toggleModule(mod.id)}
              page={props}
            />
          ))}
        </nav>
      </div>
    </aside>
  );
}
