import { beforeEach, describe, expect, it } from "vitest";
import * as schema from "~/db/schema";
import { LessonProgressStatus } from "~/db/schema";
import { NOW, setupCourse, type CourseFixture } from "./fixtures";

let fixture: CourseFixture;

beforeEach(() => {
  fixture = setupCourse();
});

function watch(positionSeconds: number, minute: number, userId?: number) {
  fixture.page.recordWatch(
    userId ?? fixture.user.id,
    { lessonId: fixture.lessons.a.id, eventType: "progress", positionSeconds },
    new Date(NOW.getTime() + minute * 60_000)
  );
}

function open(lessonId = fixture.lessons.a.id) {
  return fixture.page.openLesson(fixture.user.id, lessonId);
}

describe("lesson progress", () => {
  it("marks a lesson in progress when it is opened, once", () => {
    const { a } = fixture.lessons;
    open();

    expect(open()).toEqual({
      lessonStatus: LessonProgressStatus.InProgress,
      lessonProgressMap: { [a.id]: LessonProgressStatus.InProgress },
      lastWatchPosition: 0,
      watchProgress: 0,
    });
    expect(fixture.db.select().from(schema.lessonProgress).all()).toHaveLength(
      1
    );
  });

  it("completes an opened or unopened lesson, and keeps it completed", () => {
    const { a, b, c } = fixture.lessons;
    open(a.id);
    fixture.page.completeLesson(fixture.user.id, a.id, NOW);
    fixture.page.completeLesson(fixture.user.id, b.id, NOW);
    fixture.page.completeLesson(fixture.instructor.id, c.id, NOW);

    expect(open(a.id)).toMatchObject({
      lessonStatus: LessonProgressStatus.Completed,
      lessonProgressMap: {
        [a.id]: LessonProgressStatus.Completed,
        [b.id]: LessonProgressStatus.Completed,
      },
    });
    expect(open(a.id)?.lessonProgressMap).not.toHaveProperty(String(c.id));
    expect(fixture.db.select().from(schema.lessonProgress).all()).toMatchObject(
      [
        { completedAt: NOW.toISOString() },
        { completedAt: NOW.toISOString() },
        { completedAt: NOW.toISOString() },
      ]
    );
  });

  it("returns null for an unknown lesson", () => {
    expect(open(9999)).toBeNull();
  });
});

describe("watch state", () => {
  it("resumes from the latest position but measures the furthest one", () => {
    watch(300, 1);
    watch(120, 2);
    watch(500, 3, fixture.instructor.id);

    expect(open()).toMatchObject({ lastWatchPosition: 120, watchProgress: 50 });
  });

  it("records who watched what, and when", () => {
    watch(300, 1);

    expect(
      fixture.db.select().from(schema.videoWatchEvents).all()
    ).toMatchObject([
      {
        userId: fixture.user.id,
        lessonId: fixture.lessons.a.id,
        eventType: "progress",
        positionSeconds: 300,
        createdAt: new Date(NOW.getTime() + 60_000).toISOString(),
      },
    ]);
  });

  it("never passes 100%", () => {
    watch(900, 1);
    expect(open()?.watchProgress).toBe(100);
  });

  it("has no percentage without a duration, and no state without a video", () => {
    watch(300, 1);
    fixture.db.update(schema.lessons).set({ durationMinutes: null }).run();
    expect(open()).toMatchObject({ lastWatchPosition: 300, watchProgress: 0 });

    fixture.db.update(schema.lessons).set({ videoUrl: null }).run();
    expect(open()).toMatchObject({ lastWatchPosition: 0, watchProgress: 0 });
  });
});
