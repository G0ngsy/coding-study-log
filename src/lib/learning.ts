import {
  parseLesson,
  validDate,
  type Lesson,
  type QuestionId,
} from "./material-schema";
export type { Lesson, QuestionId } from "./material-schema";
// Fictional default lesson. Imported materials and personal answers are account data.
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
export const defaultLesson: Lesson = {
  ...lesson,
  date: null,
  conceptNotes:
    "for는 값을 하나씩 꺼내고, if는 조건에 맞는 경우만 실행해요. 합계 변수는 반복 전에 한 번 초기화합니다.",
  exampleCode:
    'colors = ["green", "white"]\nfor color in colors:\n    print(color)',
  exampleOutput: "green\nwhite",
  questions: questions.map((q) =>
    q.id === "write"
      ? {
          ...q,
          inputData: "numbers = [1, 2, 3, 4, 5, 6]",
          requirements: "total을 반복 전에 초기화하고 for와 if를 사용하세요.",
          expectedOutput: "12",
        }
      : q,
  ),
};
export function getLesson(state: LearningState, id = lesson.id): Lesson {
  if (id === lesson.id) return defaultLesson;
  const material = state.lessons?.find((l) => l.id === id);
  if (!material)
    throw new Error(
      "학습 자료를 찾을 수 없습니다. 최신 기록을 다시 불러와주세요.",
    );
  return material;
}
export function scheduledLesson(state: LearningState, date = today()) {
  return state.lessons?.find((l) => l.date === date);
}
export function addMaterials(
  state: LearningState,
  materials: Lesson[],
  newId: () => string,
): LearningState {
  if (!materials.length || materials.length > 31)
    throw new Error("1~31일의 자료를 선택해주세요.");
  const dates = new Set((state.lessons ?? []).map((l) => l.date));
  const ids = new Set((state.lessons ?? []).map((l) => l.id));
  const added = materials.map((material, i) => {
    const { id: ignored, ...input } = material;
    void ignored;
    const validated = parseLesson(input, `자료 ${i + 1}`);
    if (dates.has(validated.date))
      throw new Error(
        `${validated.date}: 이미 등록된 학습 날짜입니다. 기존 자료는 덮어쓰지 않았습니다.`,
      );
    dates.add(validated.date);
    const id = "lesson-" + newId();
    if (ids.has(id))
      throw new Error("자료 ID가 중복되었습니다. 다시 시도해주세요.");
    ids.add(id);
    return { ...validated, id };
  });
  if ((state.lessons?.length ?? 0) + added.length > 1000)
    throw new Error("등록 가능한 자료 수 1,000개를 초과했습니다.");
  return { ...state, lessons: [...(state.lessons ?? []), ...added] };
}
export function removeMaterial(
  state: LearningState,
  id: string,
): LearningState {
  if (
    state.draft?.lessonId === id ||
    state.records.some((r) => r.lessonId === id)
  )
    throw new Error(
      "임시 답안이나 제출 이력이 연결된 자료는 삭제할 수 없습니다.",
    );
  return {
    ...state,
    lessons: (state.lessons ?? []).filter((l) => l.id !== id),
  };
}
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
  lessonId?: string;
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
  lessons?: Lesson[];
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
export function newDraft(lessonId = lesson.id, date = today()): Draft {
  return {
    lessonId,
    answers: emptyAnswers(),
    date,
    minutes: "",
    notes: "",
    savedAt: "",
    type: "initial",
  };
}
export function validateDraft(
  draft: Draft,
  material: Lesson = defaultLesson,
): string | null {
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
  if (material.date && material.date !== draft.date)
    return "등록된 학습 날짜와 답안 날짜가 다릅니다.";
  const missing = material.questions.filter((q) => !draft.answers[q.id].trim());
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
  const material = getLesson(state, draft.lessonId ?? lesson.id);
  const error = validateDraft(draft, material);
  if (error) throw new Error(error);
  const existing = state.records.find(
    (r) => r.date === draft.date && r.lessonId === material.id,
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
        lessonId: material.id,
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
  if (!object(s)) throw new Error("저장 데이터가 올바르지 않습니다.");
  const materialIds = new Set([lesson.id]);
  const materialDates = new Set<string>();
  const scheduledDates = new Map<string, string>();
  if (s.lessons !== undefined) {
    if (!Array.isArray(s.lessons) || s.lessons.length > 1000)
      throw new Error("학습 자료 목록이 올바르지 않습니다.");
    for (const item of s.lessons) {
      const material = parseLesson(item, "저장된 자료", true);
      if (materialIds.has(material.id) || materialDates.has(material.date!))
        throw new Error("저장된 자료의 ID 또는 날짜가 중복됩니다.");
      materialIds.add(material.id);
      materialDates.add(material.date!);
      scheduledDates.set(material.id, material.date!);
    }
  }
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
    typeof v.lessonId === "string" &&
    materialIds.has(v.lessonId) &&
    validDate(v.date) &&
    (!scheduledDates.has(v.lessonId) ||
      scheduledDates.get(v.lessonId) === v.date) &&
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
    (v.lessonId === undefined ||
      (typeof v.lessonId === "string" && materialIds.has(v.lessonId))) &&
    (typeof v.lessonId !== "string" ||
      !scheduledDates.has(v.lessonId) ||
      scheduledDates.get(v.lessonId) === v.date) &&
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
