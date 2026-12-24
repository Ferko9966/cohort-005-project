import { useState, type ReactNode } from "react";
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
  /** Empty for anyone who is not enrolled. */
  statuses: Record<number, LessonProgressStatus>;
};

function StatusIcon({ status }: { status: LessonProgressStatus | undefined }) {
  if (status === LessonProgressStatus.Completed) {
    return <CheckCircle2 className="size-3.5 shrink-0 text-green-500" />;
  }
  if (status === LessonProgressStatus.InProgress) {
    return <PlayCircle className="size-3.5 shrink-0 text-blue-500" />;
  }
  return <Circle className="size-3.5 shrink-0" />;
}

function SidebarLesson({
  title,
  path,
  isCurrent,
  status,
}: {
  title: string;
  path: string;
  isCurrent: boolean;
  status: LessonProgressStatus | undefined;
}) {
  return (
    <li>
      <Link
        to={path}
        className={cn(
          "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors",
          isCurrent
            ? "bg-primary/10 font-medium text-primary"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
        )}
      >
        <StatusIcon status={status} />
        <span className="truncate">{title}</span>
      </Link>
    </li>
  );
}

function SidebarModule({
  module: mod,
  isExpanded,
  onToggle,
  children,
}: {
  module: Curriculum[number];
  isExpanded: boolean;
  onToggle: () => void;
  children: ReactNode;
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

      {isExpanded && <ul className="ml-4 space-y-0.5 py-1">{children}</ul>}
    </div>
  );
}

function useExpandedModules(curriculum: Curriculum, currentLessonId: number) {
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

  return [expandedModules, toggleModule] as const;
}

export function LessonSidebar({
  course,
  curriculum,
  currentLessonId,
  statuses,
}: LessonSidebarProps) {
  const [expandedModules, toggleModule] = useExpandedModules(
    curriculum,
    currentLessonId
  );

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
            >
              {mod.lessons.map((lesson) => (
                <SidebarLesson
                  key={lesson.id}
                  title={lesson.title}
                  path={`/courses/${course.slug}/lessons/${lesson.id}`}
                  isCurrent={lesson.id === currentLessonId}
                  status={statuses[lesson.id]}
                />
              ))}
            </SidebarModule>
          ))}
        </nav>
      </div>
    </aside>
  );
}
