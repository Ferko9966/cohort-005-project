import { and, asc, eq } from "drizzle-orm";
import {
  comments,
  courses,
  lessons,
  modules,
  users,
  UserRole,
} from "~/db/schema";
import { renderComment } from "~/lib/comment-markdown.server";
import { markdown, type Markdown } from "~/lib/text";
import type { Db } from "./db";

type DiscussionEntry = {
  id: number;
  body: Markdown;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  author: {
    id: number;
    name: string;
    avatarUrl: string | null;
    isInstructor: boolean;
    isPlatformAdmin: boolean;
  };
  replies: DiscussionEntry[];
};

type RenderedEntry = Omit<DiscussionEntry, "replies"> & {
  bodyHtml: string;
  replies: RenderedEntry[];
};

function getCommentRows(db: Db, lessonId: number) {
  return db
    .select({
      id: comments.id,
      body: comments.body,
      parentId: comments.parentId,
      createdAt: comments.createdAt,
      editedAt: comments.editedAt,
      deletedAt: comments.deletedAt,
      authorId: users.id,
      authorName: users.name,
      authorAvatarUrl: users.avatarUrl,
      authorRole: users.role,
      instructorId: courses.instructorId,
    })
    .from(comments)
    .innerJoin(users, eq(comments.userId, users.id))
    .innerJoin(lessons, eq(comments.lessonId, lessons.id))
    .innerJoin(modules, eq(lessons.moduleId, modules.id))
    .innerJoin(courses, eq(modules.courseId, courses.id))
    .where(eq(comments.lessonId, lessonId))
    .orderBy(asc(comments.createdAt), asc(comments.id))
    .all();
}

type CommentRow = ReturnType<typeof getCommentRows>[number];

function toEntry(row: CommentRow): DiscussionEntry {
  const deleted = row.deletedAt !== null;
  return {
    id: row.id,
    body: deleted ? markdown("") : row.body,
    createdAt: row.createdAt,
    editedAt: deleted ? null : row.editedAt,
    deleted,
    author: {
      id: row.authorId,
      name: row.authorName,
      avatarUrl: row.authorAvatarUrl,
      isInstructor: row.authorId === row.instructorId,
      isPlatformAdmin: row.authorRole === UserRole.Admin,
    },
    replies: [],
  };
}

function buildDiscussion(rows: CommentRow[]): DiscussionEntry[] {
  const byId = new Map<number, DiscussionEntry>();
  for (const row of rows) {
    if (row.parentId === null) byId.set(row.id, toEntry(row));
  }
  for (const row of rows) {
    if (row.parentId === null || row.deletedAt !== null) continue;
    byId.get(row.parentId)?.replies.push(toEntry(row));
  }
  // A deleted Discussion Question with no Discussion Replies left has nothing worth showing.
  return [...byId.values()].filter((c) => !c.deleted || c.replies.length > 0);
}

// Comments are untrusted input, so this must be renderComment — never
// renderMarkdown, which lets raw HTML through for trusted lesson content.
function renderDiscussion(
  entries: DiscussionEntry[]
): Promise<RenderedEntry[]> {
  return Promise.all(
    entries.map(async (comment) => ({
      ...comment,
      bodyHtml: comment.deleted ? "" : await renderComment(comment.body),
      replies: await renderDiscussion(comment.replies),
    }))
  );
}

export function getDiscussion(db: Db, lessonId: number) {
  return renderDiscussion(buildDiscussion(getCommentRows(db, lessonId)));
}

export function isCommentOnLesson(
  db: Db,
  commentId: number,
  lessonId: number
): boolean {
  const comment = db
    .select({ id: comments.id })
    .from(comments)
    .where(and(eq(comments.id, commentId), eq(comments.lessonId, lessonId)))
    .get();
  return comment !== undefined;
}
