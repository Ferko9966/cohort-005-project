import { and, desc, eq, sql } from "drizzle-orm";
import {
  lessonProgress,
  lessons,
  LessonProgressStatus,
  modules,
  videoWatchEvents,
} from "~/db/schema";
import type { Db } from "./db";

function getProgress(db: Db, studentId: number, lessonId: number) {
  return db
    .select()
    .from(lessonProgress)
    .where(
      and(
        eq(lessonProgress.userId, studentId),
        eq(lessonProgress.lessonId, lessonId)
      )
    )
    .get();
}

type ProgressChange = {
  studentId: number;
  lessonId: number;
  status: LessonProgressStatus;
  completedAt?: string;
};

function setProgress(db: Db, change: ProgressChange) {
  const { studentId, lessonId, status, completedAt } = change;
  const existing = getProgress(db, studentId, lessonId);
  if (existing) {
    db.update(lessonProgress)
      .set({ status, completedAt })
      .where(eq(lessonProgress.id, existing.id))
      .run();
    return;
  }
  db.insert(lessonProgress)
    .values({ userId: studentId, lessonId, status, completedAt })
    .run();
}

export function completeLesson(
  db: Db,
  {
    studentId,
    lessonId,
    now,
  }: { studentId: number; lessonId: number; now: Date }
) {
  setProgress(db, {
    studentId,
    lessonId,
    status: LessonProgressStatus.Completed,
    completedAt: now.toISOString(),
  });
}

function getCourseProgress(db: Db, studentId: number, courseId: number) {
  const rows = db
    .select({
      lessonId: lessonProgress.lessonId,
      status: lessonProgress.status,
    })
    .from(lessonProgress)
    .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
    .innerJoin(modules, eq(modules.id, lessons.moduleId))
    .where(
      and(eq(lessonProgress.userId, studentId), eq(modules.courseId, courseId))
    )
    .all();
  const statuses: Record<number, LessonProgressStatus> = {};
  for (const row of rows) statuses[row.lessonId] = row.status;
  return statuses;
}

type WatchEvent = {
  studentId: number;
  lessonId: number;
  eventType: string;
  positionSeconds: number;
  now: Date;
};

export function recordWatch(db: Db, { studentId, now, ...event }: WatchEvent) {
  db.insert(videoWatchEvents)
    .values({ userId: studentId, ...event, createdAt: now.toISOString() })
    .run();
}

function getWatchState(
  db: Db,
  studentId: number,
  lesson: { id: number; durationMinutes: number | null }
) {
  const own = and(
    eq(videoWatchEvents.userId, studentId),
    eq(videoWatchEvents.lessonId, lesson.id)
  );
  const last = db
    .select({ position: videoWatchEvents.positionSeconds })
    .from(videoWatchEvents)
    .where(own)
    .orderBy(desc(videoWatchEvents.createdAt))
    .limit(1)
    .get();
  const furthest = db
    .select({
      max: sql<number | null>`max(${videoWatchEvents.positionSeconds})`,
    })
    .from(videoWatchEvents)
    .where(own)
    .get();

  const duration = (lesson.durationMinutes ?? 0) * 60;
  const percent =
    duration > 0 ? Math.round(((furthest?.max ?? 0) / duration) * 100) : 0;
  return {
    lastWatchPosition: last?.position ?? 0,
    watchProgress: Math.min(percent, 100),
  };
}

export function openLesson(db: Db, studentId: number, lessonId: number) {
  const lesson = db
    .select({
      id: lessons.id,
      courseId: modules.courseId,
      videoUrl: lessons.videoUrl,
      durationMinutes: lessons.durationMinutes,
    })
    .from(lessons)
    .innerJoin(modules, eq(modules.id, lessons.moduleId))
    .where(eq(lessons.id, lessonId))
    .get();
  if (!lesson) return null;

  const existing = getProgress(db, studentId, lessonId);
  if (existing?.status !== LessonProgressStatus.Completed) {
    setProgress(db, {
      studentId,
      lessonId,
      status: LessonProgressStatus.InProgress,
    });
  }

  const lessonProgressMap = getCourseProgress(db, studentId, lesson.courseId);
  const watchState = lesson.videoUrl
    ? getWatchState(db, studentId, lesson)
    : { lastWatchPosition: 0, watchProgress: 0 };
  return {
    lessonStatus: lessonProgressMap[lessonId] ?? null,
    lessonProgressMap,
    ...watchState,
  };
}
