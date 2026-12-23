import { eq, inArray } from "drizzle-orm";
import { courses, lessons, modules, users } from "~/db/schema";
import type { Db } from "./db";

function getCourse(db: Db, courseId: number) {
  return db
    .select({
      id: courses.id,
      title: courses.title,
      slug: courses.slug,
      instructorName: users.name,
    })
    .from(courses)
    .innerJoin(users, eq(courses.instructorId, users.id))
    .where(eq(courses.id, courseId))
    .get();
}

function getCurriculum(db: Db, courseId: number) {
  const courseModules = db
    .select({ id: modules.id, title: modules.title })
    .from(modules)
    .where(eq(modules.courseId, courseId))
    .orderBy(modules.position)
    .all();

  const courseLessons = db
    .select({
      id: lessons.id,
      title: lessons.title,
      moduleId: lessons.moduleId,
    })
    .from(lessons)
    .where(
      inArray(
        lessons.moduleId,
        courseModules.map((mod) => mod.id)
      )
    )
    .orderBy(lessons.position)
    .all();

  return courseModules.map((mod) => ({
    ...mod,
    lessons: courseLessons
      .filter((lesson) => lesson.moduleId === mod.id)
      .map(({ id, title }) => ({ id, title })),
  }));
}

export function getLessonInCourse(db: Db, courseId: number, lessonId: number) {
  const course = getCourse(db, courseId);
  const lesson = db
    .select()
    .from(lessons)
    .where(eq(lessons.id, lessonId))
    .get();
  if (!course || !lesson) return null;

  const curriculum = getCurriculum(db, courseId);
  const mod = curriculum.find((m) => m.id === lesson.moduleId);
  if (!mod) return null;

  const { instructorName, ...courseSummary } = course;
  const ordered = curriculum.flatMap((m) => m.lessons);
  const index = ordered.findIndex((l) => l.id === lessonId);

  return {
    course: courseSummary,
    instructorName,
    curriculum,
    module: { id: mod.id, title: mod.title },
    lesson,
    prevLesson: ordered[index - 1] ?? null,
    nextLesson: ordered[index + 1] ?? null,
  };
}
