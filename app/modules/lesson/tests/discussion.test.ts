import { beforeEach, describe, expect, it } from "vitest";
import * as schema from "~/db/schema";
import { markdown } from "~/lib/text";
import { NOW, setupCourse, type CourseFixture } from "./fixtures";

let fixture: CourseFixture;

beforeEach(() => {
  fixture = setupCourse();
});

function post(
  body: string,
  minute: number,
  extra: Partial<typeof schema.comments.$inferInsert> = {}
) {
  return fixture.db
    .insert(schema.comments)
    .values({
      userId: fixture.user.id,
      lessonId: fixture.lessons.a.id,
      body: markdown(body),
      createdAt: new Date(NOW.getTime() + minute * 60_000).toISOString(),
      ...extra,
    })
    .returning()
    .get();
}

const deletedAt = NOW.toISOString();

function read() {
  return fixture.page.getDiscussion(fixture.lessons.a.id);
}

describe("the lesson's discussion", () => {
  it("nests replies under their question, oldest first, rendered to HTML", async () => {
    const later = post("Later", 5);
    const question = post("**Why?**", 1);
    post("Because", 3, {
      parentId: question.id,
      userId: fixture.instructor.id,
    });
    post("Elsewhere", 1, { lessonId: fixture.lessons.b.id });

    const thread = await read();

    expect(thread.map((c) => c.id)).toEqual([question.id, later.id]);
    expect(thread[0]).toMatchObject({
      body: "**Why?**",
      deleted: false,
      author: {
        name: "Test User",
        isInstructor: false,
        isPlatformAdmin: false,
      },
      replies: [{ body: "Because", author: { isInstructor: true } }],
    });
    expect(thread[0].bodyHtml).toContain("<strong>Why?</strong>");
  });

  it("blanks a deleted question that has replies, and hides the rest", async () => {
    const question = post("Secret", 1, { deletedAt, editedAt: deletedAt });
    post("Kept", 2, { parentId: question.id });
    post("Deleted reply", 3, { parentId: question.id, deletedAt });
    post("Deleted alone", 4, { deletedAt });

    const thread = await read();

    expect(thread).toHaveLength(1);
    expect(thread[0]).toMatchObject({
      deleted: true,
      body: "",
      bodyHtml: "",
      editedAt: null,
    });
    expect(thread[0].replies.map((r) => r.body)).toEqual(["Kept"]);
  });

  it("shows when a comment was edited and marks a Platform Admin", async () => {
    fixture.db.update(schema.users).set({ role: schema.UserRole.Admin }).run();
    post("Edited", 1, { editedAt: deletedAt });

    expect(await read()).toMatchObject([
      { editedAt: deletedAt, author: { isPlatformAdmin: true } },
    ]);
  });

  it("knows which lesson a comment is on", () => {
    const { id } = post("Hi", 1);
    const { page, lessons } = fixture;

    expect(page.isCommentOnLesson(id, lessons.a.id)).toBe(true);
    expect(page.isCommentOnLesson(id, lessons.b.id)).toBe(false);
    expect(page.isCommentOnLesson(9999, lessons.a.id)).toBe(false);
  });
});
