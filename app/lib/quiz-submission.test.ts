import { describe, expect, it } from "vitest";
import { parseQuizSubmission } from "./quiz-submission";

function parse(fields: Record<string, string>) {
  const formData = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    formData.set(name, value);
  }
  return parseQuizSubmission(formData);
}

describe("parsing a posted quiz", () => {
  it("reads the quiz id and the option chosen for each question", () => {
    expect(
      parse({
        intent: "submit-quiz",
        quizId: "3",
        "question-7": "21",
        "question-8": "25",
      })
    ).toEqual({
      success: true,
      data: { quizId: 3, answers: { 7: 21, 8: 25 } },
    });
  });

  it("accepts a quiz with no answers", () => {
    expect(parse({ quizId: "3" }).data).toEqual({ quizId: 3, answers: {} });
  });

  it.each([
    ["a missing quiz id", {}],
    ["an empty quiz id", { quizId: "" }],
    ["a quiz id that is not a number", { quizId: "abc" }],
    ["a fractional quiz id", { quizId: "1.5" }],
    ["an empty question id", { quizId: "3", "question-": "21" }],
    ["an empty option id", { quizId: "3", "question-7": "" }],
    ["an option id that is not a number", { quizId: "3", "question-7": "x" }],
  ])("rejects %s", (_name, fields) => {
    expect(parse(fields).success).toBe(false);
  });
});
