import { and, desc, eq, inArray } from "drizzle-orm";
import { quizAttempts, quizOptions, quizQuestions, quizzes } from "~/db/schema";
import type { Db } from "./db";

export function getQuestions(db: Db, quizId: number) {
  const questions = db
    .select()
    .from(quizQuestions)
    .where(eq(quizQuestions.quizId, quizId))
    .orderBy(quizQuestions.position)
    .all();
  const options = db
    .select()
    .from(quizOptions)
    .where(
      inArray(
        quizOptions.questionId,
        questions.map((question) => question.id)
      )
    )
    .orderBy(quizOptions.id)
    .all();
  return questions.map((question) => ({
    ...question,
    options: options.filter((option) => option.questionId === question.id),
  }));
}

function getBestAttempt(db: Db, personId: number, quizId: number) {
  return db
    .select({ score: quizAttempts.score, passed: quizAttempts.passed })
    .from(quizAttempts)
    .where(
      and(eq(quizAttempts.userId, personId), eq(quizAttempts.quizId, quizId))
    )
    .orderBy(desc(quizAttempts.score))
    .limit(1)
    .get();
}

export function getQuiz(db: Db, lessonId: number, personId: number | null) {
  const record = db
    .select()
    .from(quizzes)
    .where(eq(quizzes.lessonId, lessonId))
    .get();
  if (!record) return { quiz: null, bestAttempt: null };

  // Pick each field: isCorrect must never reach the browser.
  const quiz = {
    id: record.id,
    title: record.title,
    passingScore: record.passingScore,
    questions: getQuestions(db, record.id).map((question) => ({
      id: question.id,
      questionText: question.questionText,
      questionType: question.questionType,
      position: question.position,
      options: question.options.map(({ id, optionText }) => ({
        id,
        optionText,
      })),
    })),
  };
  const bestAttempt =
    personId === null ? null : getBestAttempt(db, personId, record.id);
  return { quiz, bestAttempt: bestAttempt ?? null };
}

export type Quiz = NonNullable<ReturnType<typeof getQuiz>["quiz"]>;
