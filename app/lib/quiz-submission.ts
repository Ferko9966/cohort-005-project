import { z } from "zod";

const ANSWER_PREFIX = "question-";
const idSchema = z.coerce.number().int().positive();

const quizSubmissionSchema = z.object({
  quizId: idSchema,
  answers: z.record(idSchema, idSchema),
});

/**
 * Reads a posted quiz: `quizId`, and one `question-{questionId}` field per
 * answer holding the chosen option's id.
 */
export function parseQuizSubmission(formData: FormData) {
  const answers = [...formData.entries()]
    .filter(([name]) => name.startsWith(ANSWER_PREFIX))
    .map(([name, optionId]) => [name.slice(ANSWER_PREFIX.length), optionId]);
  return quizSubmissionSchema.safeParse({
    quizId: formData.get("quizId"),
    answers: Object.fromEntries(answers),
  });
}
