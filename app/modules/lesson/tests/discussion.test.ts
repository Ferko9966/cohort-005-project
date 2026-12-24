import { beforeEach, describe, expect, it } from "vitest";
import * as schema from "~/db/schema";
import {
  createComment,
  deleteComment,
  editComment,
} from "~/lib/comments.server";
import { fakeNotifications } from "~/lib/notifications.fake.server";
import { NOW, setupCourse, type CourseFixture } from "./fixtures";

let fixture: CourseFixture;

beforeEach(() => {
  fixture = setupCourse();
});

function at(minute: number) {
  return new Date(NOW.getTime() + minute * 60_000);
}

async function post(
  body: string,
  minute: number,
  options: { parentId?: number; userId?: number; lessonId?: number } = {}
) {
  const created = await createComment(
    fixture.db,
    options.userId ?? fixture.user.id,
    options.lessonId ?? fixture.lessons.a.id,
    options.parentId ?? null,
    body,
    at(minute),
    fakeNotifications()
  );
  if (!created.ok) throw new Error(created.error);
  return created.comment;
}

function remove(commentId: number) {
  return deleteComment(
    fixture.db,
    commentId,
    fixture.user.id,
    false,
    at(10),
    fakeNotifications()
  );
}

function read() {
  return fixture.page.getDiscussion(fixture.lessons.a.id);
}

describe("the lesson's discussion", () => {
  it("nests Discussion Replies under their Discussion Question, oldest first, rendered to HTML", async () => {
    const later = await post("Later", 5);
    const question = await post("**Why?**", 1);
    await post("Because", 3, {
      parentId: question.id,
      userId: fixture.instructor.id,
    });
    await post("Elsewhere", 1, { lessonId: fixture.lessons.b.id });

    const discussion = await read();

    expect(discussion.map((c) => c.id)).toEqual([question.id, later.id]);
    expect(discussion[0]).toMatchObject({
      body: "**Why?**",
      deleted: false,
      author: {
        name: "Test User",
        isInstructor: false,
        isPlatformAdmin: false,
      },
      replies: [{ body: "Because", author: { isInstructor: true } }],
    });
    expect(discussion[0].bodyHtml).toContain("<strong>Why?</strong>");
  });

  it("blanks a deleted Discussion Question that has replies, and hides the rest", async () => {
    const question = await post("Secret", 1);
    editComment(fixture.db, question.id, fixture.user.id, "Secret!", at(5));
    await post("Kept", 2, { parentId: question.id });
    const reply = await post("Deleted reply", 3, { parentId: question.id });
    const alone = await post("Deleted alone", 4);
    for (const { id } of [question, reply, alone]) await remove(id);

    const discussion = await read();

    expect(discussion).toHaveLength(1);
    expect(discussion[0]).toMatchObject({
      deleted: true,
      body: "",
      bodyHtml: "",
      editedAt: null,
    });
    expect(discussion[0].replies.map((r) => r.body)).toEqual(["Kept"]);
  });

  it("shows when a comment was edited and marks a Platform Admin", async () => {
    fixture.db.update(schema.users).set({ role: schema.UserRole.Admin }).run();
    const { id } = await post("Typo", 1);
    editComment(fixture.db, id, fixture.user.id, "Edited", at(5));

    expect(await read()).toMatchObject([
      {
        body: "Edited",
        editedAt: at(5).toISOString(),
        author: { isPlatformAdmin: true },
      },
    ]);
  });

  it("knows which lesson a comment is on", async () => {
    const { id } = await post("Hi", 1);
    const { page, lessons } = fixture;

    expect(page.isCommentOnLesson(id, lessons.a.id)).toBe(true);
    expect(page.isCommentOnLesson(id, lessons.b.id)).toBe(false);
    expect(page.isCommentOnLesson(9999, lessons.a.id)).toBe(false);
  });
});
