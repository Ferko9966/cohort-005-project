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

type ThreadComment = {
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
  replies: ThreadComment[];
};

type DiscussionComment = Omit<ThreadComment, "replies"> & {
  bodyHtml: string;
  replies: DiscussionComment[];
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

function toThreadComment(row: CommentRow): ThreadComment {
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

function buildThread(rows: CommentRow[]): ThreadComment[] {
  const byId = new Map<number, ThreadComment>();
  for (const row of rows) {
    if (row.parentId === null) byId.set(row.id, toThreadComment(row));
  }
  for (const row of rows) {
    if (row.parentId === null || row.deletedAt !== null) continue;
    byId.get(row.parentId)?.replies.push(toThreadComment(row));
  }
  // A deleted question with no replies left has nothing worth showing.
  return [...byId.values()].filter((c) => !c.deleted || c.replies.length > 0);
}

// Comments are untrusted input, so this must be renderComment — never
// renderMarkdown, which lets raw HTML through for trusted lesson content.
function renderThread(thread: ThreadComment[]): Promise<DiscussionComment[]> {
  return Promise.all(
    thread.map(async (comment) => ({
      ...comment,
      bodyHtml: comment.deleted ? "" : await renderComment(comment.body),
      replies: await renderThread(comment.replies),
    }))
  );
}

export function getDiscussion(db: Db, lessonId: number) {
  return renderThread(buildThread(getCommentRows(db, lessonId)));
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
