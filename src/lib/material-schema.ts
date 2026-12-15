export const questionIds = [
  "predict-1",
  "predict-2",
  "write",
  "review",
  "interview",
] as const;
export type QuestionId = (typeof questionIds)[number];
export type Question = {
  id: QuestionId;
  stage: 2 | 3 | 4;
  title: string;
  prompt: string;
  code: string;
  inputData?: string;
  requirements?: string;
  expectedOutput?: string;
  hints: readonly string[];
  answer: string;
  rubric: string;
};
export type Lesson = {
  id: string;
  date: string | null;
  title: string;
  language: string;
  concepts: readonly string[];
  conceptNotes: string;
  exampleCode: string;
  exampleOutput: string;
  questions: readonly Question[];
};
export function validDate(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
function object(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error(`${path}: 객체가 필요합니다.`);
  return value as Record<string, unknown>;
}
function text(value: unknown, path: string, max = 20000, allowEmpty = false) {
  if (
    typeof value !== "string" ||
    (!allowEmpty && !value.trim()) ||
    value.length > max
  )
    throw new Error(
      `${path}: ${allowEmpty ? "0" : "1"}~${max}자의 문자열이 필요합니다.`,
    );
  return value;
}
function strings(
  value: unknown,
  path: string,
  maxItems: number,
  maxLength: number,
) {
  if (!Array.isArray(value) || value.length < 1 || value.length > maxItems)
    throw new Error(`${path}: 1~${maxItems}개 항목이 필요합니다.`);
  return value.map((v, i) => text(v, `${path}[${i + 1}]`, maxLength));
}
function fields(
  value: Record<string, unknown>,
  allowed: string[],
  path: string,
) {
  const unknown = Object.keys(value).find((k) => !allowed.includes(k));
  if (unknown)
    throw new Error(
      `${path}.${unknown}: 지원하지 않는 필드입니다. 양식을 확인해주세요.`,
    );
}
export function parseLesson(
  value: unknown,
  path = "학습",
  stored = false,
): Lesson {
  const source = object(value, path);
  fields(
    source,
    [
      "date",
      "title",
      "language",
      "concepts",
      "conceptNotes",
      "exampleCode",
      "exampleOutput",
      "questions",
      ...(stored ? ["id"] : []),
    ],
    path,
  );
  if (!validDate(source.date))
    throw new Error(`${path}.date: YYYY-MM-DD 형식의 실제 날짜가 필요합니다.`);
  if (!Array.isArray(source.questions) || source.questions.length !== 5)
    throw new Error(
      `${path}.questions: 결과 예측 2개·직접 작성 1개·복습 1개·면접 1개, 총 5문제가 필요합니다.`,
    );
  const seen = new Set<string>();
  const parsed: Question[] = source.questions.map((value, i) => {
    const p = `${path}.questions[${i + 1}]`,
      q = object(value, p);
    fields(
      q,
      [
        "id",
        "stage",
        "title",
        "prompt",
        "code",
        "inputData",
        "requirements",
        "expectedOutput",
        "hints",
        "answer",
        "rubric",
      ],
      p,
    );
    if (!questionIds.includes(q.id as QuestionId) || seen.has(String(q.id)))
      throw new Error(`${p}.id: 문제 ID가 잘못되었거나 중복됩니다.`);
    const id = q.id as QuestionId;
    seen.add(id);
    const stage = id.startsWith("predict-") ? 2 : id === "write" ? 3 : 4;
    if (q.stage !== stage)
      throw new Error(`${p}.stage: ${id} 문제는 ${stage}단계여야 합니다.`);
    const code =
      q.code === undefined ? "" : text(q.code, `${p}.code`, 20000, true);
    if (stage === 2 && !code.trim())
      throw new Error(`${p}.code: 결과 예측 코드를 입력해주세요.`);
    if (
      stage === 2 &&
      q.expectedOutput !== undefined &&
      q.expectedOutput !== ""
    )
      throw new Error(
        `${p}.expectedOutput: 결과 예측 문제의 예상 출력은 제출 전에 노출할 수 없습니다. 이 필드를 제거해주세요.`,
      );
    const extras: Partial<Question> = {};
    for (const key of [
      "inputData",
      "requirements",
      "expectedOutput",
    ] as const) {
      if (q[key] !== undefined)
        extras[key] = text(q[key], `${p}.${key}`, 20000, true);
      if (id === "write" && !extras[key]?.trim())
        throw new Error(
          `${p}.${key}: 직접 작성 문제의 입력·조건·예상 출력은 필수입니다.`,
        );
    }
    return {
      id,
      stage,
      title: text(q.title, `${p}.title`, 160),
      prompt: text(q.prompt, `${p}.prompt`),
      code,
      ...extras,
      hints: strings(q.hints, `${p}.hints`, 5, 2000),
      answer: text(q.answer, `${p}.answer`),
      rubric: text(q.rubric, `${p}.rubric`),
    };
  });
  const id = stored ? text(source.id, `${path}.id`, 100) : "";
  if (stored && !/^lesson-[a-zA-Z0-9-]+$/.test(id))
    throw new Error(`${path}.id: 등록된 자료 ID가 올바르지 않습니다.`);
  return {
    id,
    date: source.date,
    title: text(source.title, `${path}.title`, 160),
    language: text(source.language, `${path}.language`, 40),
    concepts: strings(source.concepts, `${path}.concepts`, 10, 80),
    conceptNotes: text(source.conceptNotes, `${path}.conceptNotes`),
    exampleCode: text(source.exampleCode, `${path}.exampleCode`),
    exampleOutput: text(source.exampleOutput, `${path}.exampleOutput`),
    questions: questionIds.map((id) => parsed.find((q) => q.id === id)!),
  };
}
export function parseMaterialImport(raw: string): Lesson[] {
  if (new TextEncoder().encode(raw).length > 1048576)
    throw new Error("한 번에 1MB 이하의 JSON 자료만 가져올 수 있습니다.");
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i, "$1")
    .replace(/^\uFEFF/, "");
  let value: unknown;
  try {
    value = JSON.parse(cleaned);
  } catch {
    throw new Error(
      "JSON을 읽을 수 없습니다. ChatGPT에서 JSON 전체를 복사하거나 .json 파일을 선택해주세요.",
    );
  }
  const root = object(value, "자료");
  fields(root, ["format", "lessons"], "자료");
  if (root.format !== "coding-study-log/v1")
    throw new Error("format은 coding-study-log/v1이어야 합니다.");
  if (
    !Array.isArray(root.lessons) ||
    root.lessons.length < 1 ||
    root.lessons.length > 31
  )
    throw new Error("한 번에 1~31일의 학습 자료를 등록할 수 있습니다.");
  const dates = new Set<string>();
  return root.lessons.map((v, i) => {
    const lesson = parseLesson(v, `lessons[${i + 1}]`);
    if (dates.has(lesson.date!))
      throw new Error(
        `${lesson.date}: 가져올 자료 안에 같은 날짜가 중복됩니다.`,
      );
    dates.add(lesson.date!);
    return lesson;
  });
}
