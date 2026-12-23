import { beforeEach, describe, expect, it } from "vitest";
import * as schema from "~/db/schema";
import { setupCourse, type CourseFixture } from "./fixtures";

let fixture: CourseFixture;

beforeEach(() => {
  fixture = setupCourse();
});

function open(lessonId: number) {
  return fixture.page.getLessonInCourse(fixture.course.id, lessonId);
}

describe("finding a lesson in its course", () => {
  it("gives the course, module and curriculum in position order", () => {
    const { a, b, c, d } = fixture.lessons;
    const { first, second } = fixture.modules;

    expect(open(c.id)).toMatchObject({
      course: {
        id: fixture.course.id,
        title: "Test Course",
        slug: "test-course",
      },
      instructorName: "Test Instructor",
      module: { id: second.id, title: "Second" },
      lesson: { id: c.id, title: "C" },
      curriculum: [
        {
          id: first.id,
          title: "First",
          lessons: [
            { id: a.id, title: "A" },
            { id: b.id, title: "B" },
          ],
        },
        {
          id: second.id,
          title: "Second",
          lessons: [
            { id: c.id, title: "C" },
            { id: d.id, title: "D" },
          ],
        },
      ],
    });
  });

  it("finds the neighbouring lessons across module boundaries", () => {
    const { b, c, d } = fixture.lessons;

    expect(open(c.id)).toMatchObject({
      prevLesson: { id: b.id },
      nextLesson: { id: d.id },
    });
  });

  it("has nothing before the first lesson or after the last", () => {
    expect(open(fixture.lessons.a.id)?.prevLesson).toBeNull();
    expect(open(fixture.lessons.d.id)?.nextLesson).toBeNull();
  });

  it("finds nothing for an unknown lesson, course, or a lesson elsewhere", () => {
    const { db, course, page, lessons } = fixture;
    const other = db
      .insert(schema.courses)
      .values({ ...course, id: undefined, slug: "other" })
      .returning()
      .get();

    expect(open(9999)).toBeNull();
    expect(page.getLessonInCourse(9999, lessons.a.id)).toBeNull();
    expect(page.getLessonInCourse(other.id, lessons.a.id)).toBeNull();
  });
});
