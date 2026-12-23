import { db } from "~/db";
import type { Db } from "./lib/db";
import { getDiscussion, isCommentOnLesson } from "./lib/discussion";
import { getLessonInCourse } from "./lib/outline";
import { completeLesson, openLesson } from "./lib/progress";
import { getQuiz } from "./lib/quiz";
import { submitQuiz, type QuizAnswers } from "./lib/quiz-scoring";

/**
 * What the lesson page shows and records. The app uses `lessonPage`, which
 * reads the app database; tests build their own against a test database.
 * Nothing here checks permission: ask `coursePermissions` first.
 */
export function createLessonPage(database: Db) {
  return {
    /** The lesson, its place in the course outline, and its neighbours. */
    getLessonInCourse(courseId: number, lessonId: number) {
      return getLessonInCourse(database, courseId, lessonId);
    },

    /**
     * Records that the Student opened the lesson, and returns their progress
     * on it and on the rest of the course. A completed lesson stays completed.
     */
    openLesson(studentId: number, lessonId: number) {
      return openLesson(database, studentId, lessonId);
    },

    completeLesson(studentId: number, lessonId: number, now: Date) {
      completeLesson(database, { studentId, lessonId, now });
    },

    /** The lesson's quiz, without the answers, and the Person's best attempt. */
    getQuiz(lessonId: number, personId: number | null) {
      return getQuiz(database, lessonId, personId);
    },

    /** Scores and records an attempt. Null when the lesson has no such quiz. */
    submitQuiz(
      studentId: number,
      quizRef: { lessonId: number; quizId: number },
      answers: QuizAnswers
    ) {
      return submitQuiz(database, { studentId, ...quizRef, answers });
    },

    /** The lesson's comments, rendered to sanitised HTML, replies nested. */
    getDiscussion(lessonId: number) {
      return getDiscussion(database, lessonId);
    },

    isCommentOnLesson(commentId: number, lessonId: number) {
      return isCommentOnLesson(database, commentId, lessonId);
    },
  };
}

// Pure so a route importing this only for its loader doesn't pull the
// database into the client bundle (see `~/db`).
export const lessonPage = /* @__PURE__ */ createLessonPage(db);
