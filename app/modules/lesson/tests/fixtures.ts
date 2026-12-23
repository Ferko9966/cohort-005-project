import * as schema from "~/db/schema";
import { createTestDb, seedBaseData } from "~/test/setup";
import { createLessonPage } from "../index.server";

export const NOW = new Date(2026, 9, 6, 12, 0, 0);

/** Two modules of two lessons each, inserted out of order. */
export function setupCourse() {
  const db = createTestDb();
  const base = seedBaseData(db);

  const addModule = (title: string, position: number) =>
    db
      .insert(schema.modules)
      .values({ courseId: base.course.id, title, position })
      .returning()
      .get();
  const addLesson = (moduleId: number, title: string, position: number) =>
    db
      .insert(schema.lessons)
      .values({
        moduleId,
        title,
        position,
        videoUrl: "https://youtu.be/abc",
        durationMinutes: 10,
      })
      .returning()
      .get();

  const second = addModule("Second", 2);
  const first = addModule("First", 1);
  const d = addLesson(second.id, "D", 2);
  const c = addLesson(second.id, "C", 1);
  const b = addLesson(first.id, "B", 2);
  const a = addLesson(first.id, "A", 1);

  return {
    db,
    ...base,
    page: createLessonPage(db),
    modules: { first, second },
    lessons: { a, b, c, d },
  };
}

export type CourseFixture = ReturnType<typeof setupCourse>;

type QuestionSeed = { type: schema.QuestionType; options: string[] };

/** Adds a quiz; the last option of each question is the correct one. */
export function addQuiz(
  { db }: CourseFixture,
  lessonId: number,
  seeds: QuestionSeed[]
) {
  const quiz = db
    .insert(schema.quizzes)
    .values({ lessonId, title: "Check", passingScore: 0.7 })
    .returning()
    .get();
  const questions = seeds.map((seed, index) => {
    const question = db
      .insert(schema.quizQuestions)
      .values({
        quizId: quiz.id,
        questionText: `Question ${index + 1}`,
        questionType: seed.type,
        position: seeds.length - index,
      })
      .returning()
      .get();
    const optionIds = seed.options.map(
      (optionText, i) =>
        db
          .insert(schema.quizOptions)
          .values({
            questionId: question.id,
            optionText,
            isCorrect: i === seed.options.length - 1,
          })
          .returning()
          .get().id
    );
    return {
      id: question.id,
      wrong: optionIds[0],
      right: optionIds[optionIds.length - 1],
    };
  });
  return { id: quiz.id, questions };
}
