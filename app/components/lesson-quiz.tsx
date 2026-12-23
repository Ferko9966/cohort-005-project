import { useEffect, useState } from "react";
import type { FetcherWithComponents } from "react-router";
import { toast } from "sonner";
import { HelpCircle, RotateCcw, Trophy } from "lucide-react";
import {
  LessonQuizResult,
  type QuizResult,
} from "~/components/lesson-quiz-result";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";

export type QuizQuestion = {
  id: number;
  questionText: string;
  options: Array<{ id: number; optionText: string }>;
};

export type Quiz = {
  id: number;
  title: string;
  passingScore: number;
  questions: QuizQuestion[];
};

type QuizFetcher = FetcherWithComponents<{ quizResult?: QuizResult }>;

function PassedQuiz({
  title,
  score,
  onRetake,
}: {
  title: string;
  score: number;
  onRetake: () => void;
}) {
  return (
    <Card className="mb-8">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="size-5 text-green-600" />
            <span className="font-medium">{title}</span>
            <span className="text-sm text-muted-foreground">
              — Best score: {Math.round(score * 100)}%
            </span>
          </div>
          <Button variant="outline" size="sm" onClick={onRetake}>
            <RotateCcw className="mr-2 size-4" />
            Retake
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function QuestionField({
  question,
  number,
  selectedOptionId,
  onSelect,
}: {
  question: QuizQuestion;
  number: number;
  selectedOptionId: number | undefined;
  onSelect: (optionId: number) => void;
}) {
  return (
    <div className="rounded-lg border p-4">
      <p className="mb-3 font-medium">
        {number}. {question.questionText}
      </p>
      <div className="space-y-2">
        {question.options.map((option) => (
          <label
            key={option.id}
            className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 hover:bg-muted"
          >
            <input
              type="radio"
              name={`question-${question.id}`}
              value={option.id}
              checked={selectedOptionId === option.id}
              onChange={() => onSelect(option.id)}
              className="size-4 accent-primary"
            />
            <span className="text-sm">{option.optionText}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

function QuizSubmit({
  allAnswered,
  isSubmitting,
}: {
  allAnswered: boolean;
  isSubmitting: boolean;
}) {
  return (
    <div className="mt-6">
      <Button type="submit" disabled={!allAnswered || isSubmitting}>
        {isSubmitting ? "Submitting..." : "Submit Quiz"}
      </Button>
      {!allAnswered && (
        <p className="mt-2 text-sm text-muted-foreground">
          Please answer all questions before submitting.
        </p>
      )}
    </div>
  );
}

function QuizForm({
  quiz,
  fetcher,
  onSubmit,
}: {
  quiz: Quiz;
  fetcher: QuizFetcher;
  onSubmit: () => void;
}) {
  const [answers, setAnswers] = useState<Record<number, number>>({});

  return (
    <Card className="mb-8">
      <CardContent className="p-6">
        <div className="mb-4 flex items-center gap-2">
          <HelpCircle className="size-5 text-primary" />
          <h2 className="text-xl font-semibold">{quiz.title}</h2>
        </div>
        <p className="mb-6 text-sm text-muted-foreground">
          Answer all questions and submit. Passing score:{" "}
          {Math.round(quiz.passingScore * 100)}%.
        </p>

        <fetcher.Form method="post" onSubmit={onSubmit}>
          <input type="hidden" name="intent" value="submit-quiz" />
          <input type="hidden" name="quizId" value={quiz.id} />

          <div className="space-y-6">
            {quiz.questions.map((question, index) => (
              <QuestionField
                key={question.id}
                question={question}
                number={index + 1}
                selectedOptionId={answers[question.id]}
                onSelect={(optionId) =>
                  setAnswers((prev) => ({ ...prev, [question.id]: optionId }))
                }
              />
            ))}
          </div>

          <QuizSubmit
            allAnswered={quiz.questions.every(
              (question) => answers[question.id] !== undefined
            )}
            isSubmitting={fetcher.state !== "idle"}
          />
        </fetcher.Form>
      </CardContent>
    </Card>
  );
}

export function LessonQuiz({
  quiz,
  bestAttempt,
  quizFetcher,
}: {
  quiz: Quiz;
  bestAttempt: { score: number; passed: boolean } | null;
  quizFetcher: QuizFetcher;
}) {
  const [showQuiz, setShowQuiz] = useState(!bestAttempt?.passed);
  const [retaking, setRetaking] = useState(false);
  const quizResult = quizFetcher.data?.quizResult ?? null;

  useEffect(() => {
    if (!quizResult || retaking) return;
    const score = Math.round(quizResult.score * 100);
    if (quizResult.passed) {
      toast.success(`Quiz passed! Score: ${score}%`);
    } else {
      toast.error(`Quiz not passed. Score: ${score}%`);
    }
  }, [quizResult, retaking]);

  if (quizResult && !retaking) {
    return (
      <LessonQuizResult
        quiz={quiz}
        result={quizResult}
        onRetake={() => setRetaking(true)}
      />
    );
  }

  if (!showQuiz && bestAttempt?.passed) {
    return (
      <PassedQuiz
        title={quiz.title}
        score={bestAttempt.score}
        onRetake={() => setShowQuiz(true)}
      />
    );
  }

  return (
    <QuizForm
      quiz={quiz}
      fetcher={quizFetcher}
      onSubmit={() => setRetaking(false)}
    />
  );
}
