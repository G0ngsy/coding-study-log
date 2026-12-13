// Fictional lesson content only; personal answers live in browser storage.
export const lesson = {
  id: "python-loops-v1",
  title: "반복문으로 데이터 다루기",
  language: "Python",
  concepts: ["변수 초기화", "반복문", "조건문"],
};
export const questions = [
  {
    id: "predict-1",
    stage: 2,
    title: "누적 값 예측하기",
    prompt: "다음 코드의 출력 결과를 적어보세요.",
    code: "value = 2\nfor n in [1, 3]:\n    value += n\nprint(value)",
    hints: ["반복 전 value는 2입니다.", "1을 더한 뒤 3을 더합니다."],
    answer: "6",
    rubric: "초기 값 2에 1과 3을 순서대로 더하면 6입니다.",
  },
  {
    id: "predict-2",
    stage: 2,
    title: "조건에 맞는 값 예측하기",
    prompt: "출력되는 값을 줄바꿈하여 적어보세요.",
    code: "for n in [1, 2, 3, 4]:\n    if n % 2 == 0:\n        print(n)",
    hints: [
      "%는 나머지를 구하는 연산자입니다.",
      "2로 나눈 나머지가 0인 값만 출력합니다.",
    ],
    answer: "2\n4",
    rubric: "조건을 만족하는 2와 4가 각각 한 줄에 출력됩니다.",
  },
  {
    id: "write",
    stage: 3,
    title: "짝수의 합 구하기",
    prompt:
      "입력 numbers = [1, 2, 3, 4, 5, 6]에서 짝수만 더하세요. total을 초기화하고 for와 if를 사용한 뒤 합계를 출력하세요. 예상 출력: 12",
    code: "",
    hints: [
      "합계를 담는 total을 반복 전에 0으로 초기화하세요.",
      "number % 2 == 0이면 total에 number를 더하세요.",
    ],
    answer:
      "numbers = [1, 2, 3, 4, 5, 6]\ntotal = 0\nfor number in numbers:\n    if number % 2 == 0:\n        total += number\nprint(total)",
    rubric:
      "초기화, 반복, 짝수 조건, 누적, 출력이 모두 포함되어야 합니다. 예시 출력은 12입니다.",
  },
  {
    id: "review",
    stage: 4,
    title: "오늘의 복습",
    prompt:
      "합계 변수를 반복문 안에서 매번 0으로 초기화하면 어떤 문제가 생기나요?",
    code: "",
    hints: [
      "이전 반복에서 계산한 값이 남아 있을지 생각해보세요.",
      "초기화 위치와 누적 계산의 관계를 설명하세요.",
    ],
    answer:
      "매 반복마다 이전 합계가 지워져 전체 합계를 누적할 수 없습니다. 초기화는 반복문 전에 한 번 합니다.",
    rubric: "이전 합계가 사라진다는 점과 올바른 초기화 위치를 설명합니다.",
  },
  {
    id: "interview",
    stage: 4,
    title: "기술 면접 연습",
    prompt:
      "for 문과 if 문의 역할을 설명하고, 두 문법을 함께 사용하는 예를 말해보세요.",
    code: "",
    hints: [
      "for는 반복, if는 조건에 따른 실행을 담당합니다.",
      "여러 숫자 중 특정 조건에 맞는 숫자를 처리하는 예를 들어보세요.",
    ],
    answer:
      "for는 값을 순회하며 반복하고, if는 조건을 만족할 때만 코드를 실행합니다. 예를 들어 숫자를 순회하며 짝수만 합산할 수 있습니다.",
    rubric: "반복과 조건을 구분하고, 두 문법을 함께 사용하는 예를 제시합니다.",
  },
] as const;
export type QuestionId = (typeof questions)[number]["id"];
export type Answers = Record<QuestionId, string>;
export type Evaluation = {
  outcome: "pending" | "correct" | "incorrect";
  feedback: string;
  reason: string;
  corrected: string;
  score: number | null;
  resolved: boolean;
};
export type Attempt = {
  id: string;
  type: "initial" | "retry" | "review";
  createdAt: string;
  answers: Answers;
  evaluations: Record<QuestionId, Evaluation>;
};
export type Draft = {
  answers: Answers;
  date: string;
  minutes: string;
  notes: string;
  savedAt: string;
  type: Attempt["type"];
};
export type StudyRecord = {
  id: string;
  lessonId: string;
  date: string;
  minutes: number | null;
  notes: string;
  attempts: Attempt[];
};
export type LearningState = {
  version: 1;
  revision: number;
  draft: Draft | null;
  records: StudyRecord[];
};
export const emptyAnswers = (): Answers => ({
  "predict-1": "",
  "predict-2": "",
  write: "",
  review: "",
  interview: "",
});
export const emptyState: LearningState = {
  version: 1,
  revision: 0,
  draft: null,
  records: [],
};
export function today() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function newDraft(): Draft {
  return {
    answers: emptyAnswers(),
    date: today(),
    minutes: "",
    notes: "",
    savedAt: "",
    type: "initial",
  };
}
export function validateDraft(draft: Draft): string | null {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(draft.date) ||
    Number.isNaN(Date.parse(draft.date)) ||
    new Date(draft.date).toISOString().slice(0, 10) !== draft.date
  )
    return "올바른 학습 날짜를 입력해주세요.";
  if (
    draft.minutes !== "" &&
    (!/^\d+$/.test(draft.minutes) ||
      +draft.minutes < 1 ||
      +draft.minutes > 1440)
  )
    return "실제 학습 시간은 1~1440분으로 입력하거나 비워두세요.";
  const missing = questions.filter((q) => !draft.answers[q.id].trim());
  return missing.length
    ? `미작성 문제 ${missing.length}개: ${missing.map((q) => q.title).join(", ")}`
    : null;
}
export function submitDraft(
  state: LearningState,
  draft: Draft,
  id: string,
  now: string,
): LearningState {
  const error = validateDraft(draft);
  if (error) throw new Error(error);
  const existing = state.records.find(
    (r) => r.date === draft.date && r.lessonId === lesson.id,
  );
  if (existing && draft.type === "initial")
    throw new Error(
      "이 날짜의 최초 제출이 이미 있습니다. 재도전을 시작해주세요.",
    );
  if (!existing && draft.type !== "initial")
    throw new Error("원본 기록을 찾을 수 없습니다.");
  const evaluations = Object.fromEntries(
    questions.map((q) => [
      q.id,
      {
        outcome: "pending",
        feedback: "",
        reason: "",
        corrected: "",
        score: null,
        resolved: false,
      },
    ]),
  ) as Record<QuestionId, Evaluation>;
  const attempt: Attempt = {
    id,
    type: draft.type,
    createdAt: now,
    answers: { ...draft.answers },
    evaluations,
  };
  const record: StudyRecord = existing
    ? { ...existing, attempts: [...existing.attempts, attempt] }
    : {
        id,
        lessonId: lesson.id,
        date: draft.date,
        minutes: draft.minutes ? +draft.minutes : null,
        notes: draft.notes,
        attempts: [attempt],
      };
  return {
    ...state,
    draft: null,
    records: existing
      ? state.records.map((r) => (r.id === existing.id ? record : r))
      : [record, ...state.records],
  };
}
export function parseState(raw: string | null): LearningState {
  if (!raw) return emptyState;
  const s: unknown = JSON.parse(raw);
  const object = (v: unknown): v is Record<string, unknown> =>
    typeof v === "object" && v !== null;
  const answers = (v: unknown) =>
    object(v) && questions.every((q) => typeof v[q.id] === "string");
  const evaluation = (v: unknown) =>
    object(v) &&
    ["pending", "correct", "incorrect"].includes(String(v.outcome)) &&
    ["feedback", "reason", "corrected"].every(
      (k) => typeof v[k] === "string",
    ) &&
    typeof v.resolved === "boolean" &&
    (v.score === null ||
      (typeof v.score === "number" &&
        Number.isFinite(v.score) &&
        v.score >= 0 &&
        v.score <= 100));
  const attempt = (v: unknown) =>
    object(v) &&
    typeof v.id === "string" &&
    typeof v.createdAt === "string" &&
    ["initial", "retry", "review"].includes(String(v.type)) &&
    answers(v.answers) &&
    object(v.evaluations) &&
    questions.every((q) =>
      evaluation((v.evaluations as Record<string, unknown>)[q.id]),
    );
  const record = (v: unknown) =>
    object(v) &&
    typeof v.id === "string" &&
    v.lessonId === lesson.id &&
    typeof v.date === "string" &&
    typeof v.notes === "string" &&
    (v.minutes === null ||
      (typeof v.minutes === "number" &&
        Number.isFinite(v.minutes) &&
        v.minutes > 0 &&
        v.minutes <= 1440)) &&
    Array.isArray(v.attempts) &&
    v.attempts.length > 0 &&
    v.attempts.every(attempt);
  const draft = (v: unknown) =>
    object(v) &&
    answers(v.answers) &&
    ["date", "minutes", "notes", "savedAt"].every(
      (k) => typeof v[k] === "string",
    ) &&
    ["initial", "retry", "review"].includes(String(v.type));
  if (
    !object(s) ||
    s.version !== 1 ||
    !Number.isInteger(s.revision) ||
    !Array.isArray(s.records) ||
    !s.records.every(record) ||
    (s.draft !== null && !draft(s.draft))
  )
    throw new Error(
      "저장 데이터 형식이 올바르지 않습니다. 기존 데이터는 덮어쓰지 않았습니다.",
    );
  return s as LearningState;
}
