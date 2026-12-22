import { describe, it, expect, beforeEach } from "vitest";
import { createTestDb, seedBaseData } from "~/test/setup";
import * as schema from "~/db/schema";
import { UserRole } from "~/db/schema";
import {
  getNote,
  isBookmarked,
  listBookmarks,
  listNotes,
  saveNote,
  toggleBookmark,
} from "./saved.server";
import { approveRefundRequest, raiseRefundRequest } from "./refunds.server";
import { fakeNotifications } from "./notifications.fake.server";

const NOW = new Date(2026, 9, 6, 12, 0, 0);
const LATER = new Date(2026, 9, 6, 13, 0, 0);

let db: ReturnType<typeof createTestDb>;
let base: ReturnType<typeof seedBaseData>;
let otherStudentId: number;
let firstLessonId: number;
let secondLessonId: number;

beforeEach(() => {
  db = createTestDb();
  base = seedBaseData(db);

  otherStudentId = db
    .insert(schema.users)
    .values({ name: "Ben", email: "ben@example.com", role: UserRole.Student })
    .returning()
    .get().id;

  const module = db
    .insert(schema.modules)
    .values({ courseId: base.course.id, title: "Basics", position: 1 })
    .returning()
    .get();

  [firstLessonId, secondLessonId] = [1, 2].map(
    (position) =>
      db
        .insert(schema.lessons)
        .values({ moduleId: module.id, title: `Lesson ${position}`, position })
        .returning()
        .get().id
  );
});

describe("toggling a Bookmark", () => {
  it("adds one, removes it, and adds it again", () => {
    const userId = base.user.id;

    expect(toggleBookmark(db, userId, firstLessonId, NOW)).toBe(true);
    expect(isBookmarked(db, userId, firstLessonId)).toBe(true);

    expect(toggleBookmark(db, userId, firstLessonId, NOW)).toBe(false);
    expect(isBookmarked(db, userId, firstLessonId)).toBe(false);

    expect(toggleBookmark(db, userId, firstLessonId, NOW)).toBe(true);
    expect(listBookmarks(db, userId)).toHaveLength(1);
  });

  it("leaves other Students and other Lessons alone", () => {
    toggleBookmark(db, otherStudentId, firstLessonId, NOW);
    toggleBookmark(db, base.user.id, secondLessonId, NOW);

    toggleBookmark(db, base.user.id, firstLessonId, NOW);
    toggleBookmark(db, base.user.id, firstLessonId, NOW);

    expect(isBookmarked(db, otherStudentId, firstLessonId)).toBe(true);
    expect(isBookmarked(db, base.user.id, secondLessonId)).toBe(true);
  });

  it("is backed by a database rule against duplicates", () => {
    const row = { userId: base.user.id, lessonId: firstLessonId };
    db.insert(schema.bookmarks).values(row).run();

    expect(() => db.insert(schema.bookmarks).values(row).run()).toThrow(
      /UNIQUE/
    );
  });
});

describe("saving a Note", () => {
  it("creates the Note with its body trimmed", () => {
    saveNote(db, base.user.id, firstLessonId, "  # not a heading\nline 2 ", NOW);

    expect(getNote(db, base.user.id, firstLessonId)).toMatchObject({
      body: "# not a heading\nline 2",
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    });
  });

  it("replaces the body and moves only the last edited time on", () => {
    saveNote(db, base.user.id, firstLessonId, "First", NOW);
    saveNote(db, base.user.id, firstLessonId, "Second", LATER);

    expect(listNotes(db, base.user.id)).toHaveLength(1);
    expect(getNote(db, base.user.id, firstLessonId)).toMatchObject({
      body: "Second",
      createdAt: NOW.toISOString(),
      updatedAt: LATER.toISOString(),
    });
  });

  it("accepts exactly 2,000 characters", () => {
    expect(
      saveNote(db, base.user.id, firstLessonId, "a".repeat(2000), NOW).ok
    ).toBe(true);
  });

  it("refuses 2,001 characters and keeps the existing Note", () => {
    saveNote(db, base.user.id, firstLessonId, "Keep me", NOW);

    expect(
      saveNote(db, base.user.id, firstLessonId, "a".repeat(2001), LATER)
    ).toEqual({ ok: false, error: "Note must be 2,000 characters or fewer" });
    expect(getNote(db, base.user.id, firstLessonId)?.body).toBe("Keep me");
  });

  it("removes only the Student's own Note when the body is empty", () => {
    saveNote(db, base.user.id, firstLessonId, "Mine", NOW);
    saveNote(db, otherStudentId, firstLessonId, "Theirs", NOW);

    expect(saveNote(db, base.user.id, firstLessonId, "  \n ", LATER)).toEqual({
      ok: true,
      note: null,
    });
    expect(getNote(db, base.user.id, firstLessonId)).toBeUndefined();
    expect(getNote(db, otherStudentId, firstLessonId)?.body).toBe("Theirs");
  });

  it("is backed by a database rule against duplicates", () => {
    const row = { userId: base.user.id, lessonId: firstLessonId, body: "Hi" };
    db.insert(schema.notes).values(row).run();

    expect(() => db.insert(schema.notes).values(row).run()).toThrow(/UNIQUE/);
  });
});

describe("the Saved lists", () => {
  it("lists only the Student's own Bookmarks, newest first", () => {
    toggleBookmark(db, base.user.id, firstLessonId, NOW);
    toggleBookmark(db, base.user.id, secondLessonId, LATER);
    toggleBookmark(db, otherStudentId, firstLessonId, LATER);

    const rows = listBookmarks(db, base.user.id);

    expect(rows.map((row) => row.lessonId)).toEqual([
      secondLessonId,
      firstLessonId,
    ]);
    expect(rows[0]).toMatchObject({
      lessonTitle: "Lesson 2",
      courseTitle: "Test Course",
      courseSlug: "test-course",
    });
  });

  it("lists only the Student's own Notes, last edited first", () => {
    saveNote(db, base.user.id, firstLessonId, "Older note", NOW);
    saveNote(db, base.user.id, secondLessonId, "Newer note", LATER);
    saveNote(db, otherStudentId, firstLessonId, "Private to Ben", LATER);

    expect(listNotes(db, base.user.id).map((row) => row.body)).toEqual([
      "Newer note",
      "Older note",
    ]);

    const edited = new Date(2026, 9, 6, 14, 0, 0);
    saveNote(db, base.user.id, firstLessonId, "Edited note", edited);

    const rows = listNotes(db, base.user.id);
    expect(rows.map((row) => row.body)).toEqual(["Edited note", "Newer note"]);
    expect(rows[0]).toMatchObject({
      lessonId: firstLessonId,
      lessonTitle: "Lesson 1",
      courseTitle: "Test Course",
      courseSlug: "test-course",
    });
  });
});

describe("approving a Refund Request", () => {
  it("keeps the Student's Bookmarks and Notes", async () => {
    const notifications = fakeNotifications();
    const admin = db
      .insert(schema.users)
      .values({ name: "Pat", email: "pat@example.com", role: UserRole.Admin })
      .returning()
      .get();
    const purchase = db
      .insert(schema.purchases)
      .values({
        userId: base.user.id,
        courseId: base.course.id,
        amountPaid: 7900,
        createdAt: NOW.toISOString(),
      })
      .returning()
      .get();
    db.insert(schema.enrollments)
      .values({ userId: base.user.id, courseId: base.course.id })
      .run();
    toggleBookmark(db, base.user.id, firstLessonId, NOW);
    saveNote(db, base.user.id, firstLessonId, "Still here", NOW);

    const raised = await raiseRefundRequest(
      db,
      purchase.id,
      base.user.id,
      "Not for me.",
      NOW,
      notifications
    );
    if (!raised.ok) throw new Error(raised.error);
    const approved = await approveRefundRequest(
      db,
      raised.refundRequestId,
      admin.id,
      null,
      NOW,
      notifications
    );

    expect(approved.ok).toBe(true);
    expect(db.select().from(schema.enrollments).all()).toEqual([]);
    expect(isBookmarked(db, base.user.id, firstLessonId)).toBe(true);
    expect(getNote(db, base.user.id, firstLessonId)?.body).toBe("Still here");
  });
});
