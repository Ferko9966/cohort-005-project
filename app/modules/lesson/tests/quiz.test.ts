import { beforeEach, describe, expect, it } from "vitest";
import * as schema from "~/db/schema";
import { QuestionType } from "~/db/schema";
import { addQuiz, NOW, setupCourse, type CourseFixture } from "./fixtures";

let fixture: CourseFixture;
let quiz: ReturnType<typeof addQuiz>;

beforeEach(() => {
  fixture = setupCourse();
  quiz = addQuiz(
    fixture,
    fixture.lessons.a.id,
    Array.from({ length: 10 }, (_, i) => ({
      type: i % 2 ? QuestionType.TrueFalse : QuestionType.MultipleChoice,
      options: ["Wrong", "Right"],
    }))
  );
});

function submit(rightAnswers: number, lessonId = fixture.lessons.a.id) {
  const answers = Object.fromEntries(
    quiz.questions.map((q, i) => [q.id, i < rightAnswers ? q.right : q.wrong])
  );
  return fixture.page.submitQuiz(
    fixture.user.id,
    { lessonId, quizId: quiz.id, answers },
    NOW
  );
}

describe("reading a quiz", () => {
  it("gives the questions in position order without the answers", () => {
    const { quiz: shown } = fixture.page.getQuiz(fixture.lessons.a.id, null);

    expect(shown).toMatchObject({
      id: quiz.id,
      title: "Check",
      passingScore: 0.7,
    });
    expect(shown?.questions.map((q) => q.id)).toEqual(
      quiz.questions.map((q) => q.id).reverse()
    );
    const last = quiz.questions[9];
    expect(shown?.questions[0]).toEqual({
      id: last.id,
      questionText: "Question 10",
      questionType: QuestionType.TrueFalse,
      position: 1,
      options: [
        { id: last.wrong, optionText: "Wrong" },
        { id: last.right, optionText: "Right" },
      ],
    });
  });

  it("gives nothing for a lesson without a quiz", () => {
    expect(fixture.page.getQuiz(fixture.lessons.b.id, fixture.user.id)).toEqual(
      { quiz: null, bestAttempt: null }
    );
  });

  it("gives the Person's own best attempt", () => {
    submit(9);
    submit(3);
    const read = (personId: number | null) =>
      fixture.page.getQuiz(fixture.lessons.a.id, personId).bestAttempt;

    expect(read(fixture.user.id)).toEqual({ score: 0.9, passed: true });
    expect(read(fixture.instructor.id)).toBeNull();
    expect(read(null)).toBeNull();
  });
});

describe("submitting a quiz", () => {
  it.each([
    [10, "A", true],
    [9, "A", true],
    [8, "B", true],
    [7, "C", false],
    [6, "D", false],
    [5, "F", false],
  ])("grades %i of 10 as %s", (right, grade, passed) => {
    expect(submit(right)).toMatchObject({
      score: right / 10,
      grade,
      passed,
      totalCorrect: right,
      totalQuestions: 10,
    });
  });

  it("records the attempt and each given answer", () => {
    const [first, second] = quiz.questions;
    const result = fixture.page.submitQuiz(
      fixture.user.id,
      {
        lessonId: fixture.lessons.a.id,
        quizId: quiz.id,
        answers: { [first.id]: first.right, [second.id]: second.wrong },
      },
      NOW
    );

    expect(
      result?.questionResults.find((r) => r.questionId === second.id)
    ).toEqual({
      questionId: second.id,
      correct: false,
      selectedOptionId: second.wrong,
      correctOptionId: second.right,
    });
    expect(
      result?.questionResults.find((r) => r.questionId === quiz.questions[2].id)
    ).toEqual({
      questionId: quiz.questions[2].id,
      correct: false,
      selectedOptionId: null,
      correctOptionId: null,
    });
    expect(fixture.db.select().from(schema.quizAnswers).all()).toHaveLength(2);
  });

  it("records an attempt with no answers", () => {
    const result = fixture.page.submitQuiz(
      fixture.user.id,
      { lessonId: fixture.lessons.a.id, quizId: quiz.id, answers: {} },
      NOW
    );

    expect(result).toMatchObject({ score: 0, passed: false, totalCorrect: 0 });
    expect(fixture.db.select().from(schema.quizAttempts).all()).toMatchObject([
      { userId: fixture.user.id, attemptedAt: NOW.toISOString() },
    ]);
  });

  it("marks every answer wrong when no option is correct", () => {
    fixture.db.update(schema.quizOptions).set({ isCorrect: false }).run();

    const result = submit(10);

    expect(result?.totalCorrect).toBe(0);
    expect(result?.questionResults[0].correctOptionId).toBeNull();
  });

  it("scores a quiz with no questions as 0", () => {
    const empty = addQuiz(fixture, fixture.lessons.b.id, []);

    expect(
      fixture.page.submitQuiz(
        fixture.user.id,
        { lessonId: fixture.lessons.b.id, quizId: empty.id, answers: {} },
        NOW
      )
    ).toMatchObject({ score: 0, totalQuestions: 0 });
  });

  it("refuses a quiz from another lesson, recording nothing", () => {
    expect(submit(10, fixture.lessons.b.id)).toBeNull();
    expect(fixture.db.select().from(schema.quizAttempts).all()).toEqual([]);
  });
});
