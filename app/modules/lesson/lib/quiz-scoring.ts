import { and, eq } from "drizzle-orm";
import { quizAnswers, quizAttempts, quizzes } from "~/db/schema";
import type { Db } from "./db";
import { getQuestions } from "./quiz";

/** Question id to the option id the Student chose. */
export type QuizAnswers = Record<number, number>;

type QuestionResult = {
  questionId: number;
  correct: boolean;
  selectedOptionId: number | null;
  correctOptionId: number | null;
};

function calculateGrade(score: number): string {
  if (score >= 0.9) return "A";
  if (score >= 0.8) return "B";
  if (score >= 0.7) return "C";
  if (score >= 0.6) return "D";
  return "F";
}

function scoreQuestion(
  question: ReturnType<typeof getQuestions>[number],
  selected: number | undefined
): QuestionResult {
  if (!selected) {
    return {
      questionId: question.id,
      correct: false,
      selectedOptionId: null,
      correctOptionId: null,
    };
  }
  const correctOptionId =
    question.options.find((option) => option.isCorrect)?.id ?? null;
  return {
    questionId: question.id,
    correct: selected === correctOptionId,
    selectedOptionId: selected,
    correctOptionId,
  };
}

type Attempt = {
  studentId: number;
  quizId: number;
  score: number;
  passed: boolean;
  questionResults: QuestionResult[];
  now: Date;
};

function recordAttempt(db: Db, attempt: Attempt) {
  const { studentId, quizId, score, passed, questionResults, now } = attempt;
  return db.transaction((tx) => {
    const { id } = tx
      .insert(quizAttempts)
      .values({
        userId: studentId,
        quizId,
        score,
        passed,
        attemptedAt: now.toISOString(),
      })
      .returning({ id: quizAttempts.id })
      .get();
    const answers = questionResults.flatMap(
      ({ questionId, selectedOptionId }) =>
        selectedOptionId === null
          ? []
          : [{ attemptId: id, questionId, selectedOptionId }]
    );
    if (answers.length > 0) tx.insert(quizAnswers).values(answers).run();
    return id;
  });
}

export function submitQuiz(
  db: Db,
  submission: {
    studentId: number;
    lessonId: number;
    quizId: number;
    answers: QuizAnswers;
    now: Date;
  }
) {
  const { studentId, lessonId, quizId, answers, now } = submission;
  // Scoped to the lesson so a quiz elsewhere can't be reached by posting its id.
  const quiz = db
    .select({ id: quizzes.id })
    .from(quizzes)
    .where(and(eq(quizzes.id, quizId), eq(quizzes.lessonId, lessonId)))
    .get();
  if (!quiz) return null;

  const questionResults = getQuestions(db, quizId).map((question) =>
    scoreQuestion(question, answers[question.id])
  );
  const totalQuestions = questionResults.length;
  const totalCorrect = questionResults.filter((r) => r.correct).length;
  const score = totalQuestions > 0 ? totalCorrect / totalQuestions : 0;
  const passed = score > 0.7;
  const attemptId = recordAttempt(db, {
    studentId,
    quizId,
    score,
    passed,
    questionResults,
    now,
  });

  return {
    attemptId,
    score,
    passed,
    grade: calculateGrade(score),
    totalCorrect,
    totalQuestions,
    questionResults,
  };
}

export type QuizResult = NonNullable<ReturnType<typeof submitQuiz>>;
