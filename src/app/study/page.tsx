"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Heading } from "@/components/ui";
import { AttemptHistory } from "@/components/attempt-history";
import {
  defaultLesson,
  scheduledLesson,
  newDraft,
  emptyAnswers,
  submitDraft,
  validateDraft,
  type Draft,
  type LearningState,
  type Lesson,
} from "@/lib/learning";
import { useLearning } from "@/lib/use-learning";
import { useStudyDate } from "@/lib/use-study-date";
const stages = [
  "개념 학습 · 5분",
  "결과 예측 · 5분",
  "직접 작성 · 15분",
  "복습·면접 · 5분",
  "평가·피드백",
  "재도전·추가 복습",
];
export default function Study() {
  return (
    <Suspense fallback={<p role="status">학습을 불러오는 중…</p>}>
      <StudyController />
    </Suspense>
  );
}
function StudyController() {
  const store = useLearning();
  const query = useSearchParams();
  const day = useStudyDate();
  const [selected, setSelected] = useState("");
  const [generation, setGeneration] = useState(0);
  const requested =
    selected ||
    query.get("lesson") ||
    scheduledLesson(store.state, day || undefined)?.id ||
    defaultLesson.id;
  const activeId = store.state.draft
    ? (store.state.draft.lessonId ?? defaultLesson.id)
    : requested;
  const lesson =
    activeId === defaultLesson.id
      ? defaultLesson
      : (store.state.lessons?.find((l) => l.id === activeId) ?? defaultLesson);
  return (
    <>
      <Heading
        eyebrow={`${lesson.language.toUpperCase()} · DAILY 30 MIN`}
        title={lesson.title}
      >
        문제 아래에 답안을 작성하고, 오늘의 배움을 기록하세요.
      </Heading>
      <p className="notice">
        {store.cloud
          ? "계정에 저장됩니다. 임시 저장 또는 전체 제출 후 다른 기기에서 같은 계정으로 로그인해 이어갈 수 있어요."
          : "이 기기의 브라우저에 저장됩니다. Supabase 연결 전에는 기기 간 동기화를 사용할 수 없습니다."}
      </p>
      {store.error && (
        <p role="alert" className="notice">
          {store.error}
        </p>
      )}
      {!store.ready ? (
        <p role="status">저장한 학습을 불러오는 중…</p>
      ) : (
        !store.error && (
          <StudyForm
            key={`${lesson.id}-${generation}`}
            state={store.state}
            lesson={lesson}
            onSelect={setSelected}
            save={async (next) => {
              setSelected(lesson.id);
              await store.save(next);
              setGeneration((n) => n + 1);
            }}
          />
        )
      )}
    </>
  );
}
function StudyForm({
  state,
  save: commit,
  lesson,
  onSelect,
}: {
  state: LearningState;
  save: (s: LearningState) => Promise<void>;
  lesson: Lesson;
  onSelect: (id: string) => void;
}) {
  const questions = lesson.questions;
  const relevantRecords = state.records.filter((r) => r.lessonId === lesson.id);
  const [baseRevision] = useState(state.revision);
  const conflicted = baseRevision !== state.revision;
  async function save(next: LearningState) {
    if (conflicted)
      throw new Error(
        "다른 탭에서 기록이 변경됐습니다. 작성 중인 답안을 복사한 뒤 새로고침해주세요. 기존 기록은 덮어쓰지 않았습니다.",
      );
    await commit(next);
  }
  const [draft, setDraft] = useState<Draft>(
    state.draft ?? newDraft(lesson.id, lesson.date ?? undefined),
  );
  const [hints, setHints] = useState<Record<string, number>>({});
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const [recordId, setRecordId] = useState(relevantRecords[0]?.id ?? "");
  const record = relevantRecords.find((r) => r.id === recordId);
  const alreadySubmitted = state.records.some(
    (r) => r.date === draft.date && r.lessonId === lesson.id,
  );
  function update(patch: Partial<Draft>) {
    onSelect(lesson.id);
    setDraft({ ...draft, ...patch });
    setDirty(true);
    setConfirm(false);
    setMessage("");
  }
  async function persist(submit: boolean) {
    try {
      await save(
        submit
          ? submitDraft(
              state,
              draft,
              crypto.randomUUID(),
              new Date().toISOString(),
            )
          : {
              ...state,
              draft: { ...draft, savedAt: new Date().toISOString() },
            },
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "저장에 실패했습니다.");
      setConfirm(false);
    }
  }
  async function retry(type: "retry" | "review") {
    if (!record) return;
    try {
      await save({
        ...state,
        draft: {
          ...newDraft(lesson.id, record.date),
          date: record.date,
          type,
          answers: emptyAnswers(),
        },
      });
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  return (
    <>
      {conflicted && (
        <p role="alert" className="notice">
          다른 탭에서 기록이 변경됐습니다. 입력 중인 답안은 유지했습니다. 내용을
          복사한 뒤 새로고침해주세요.
        </p>
      )}
      <nav className="stage-nav" aria-label="학습 단계">
        {stages.map((s, i) => (
          <a key={s} href={`#stage-${i + 1}`}>
            {i + 1}. {s}
          </a>
        ))}
      </nav>
      <div className="card">
        <label>
          학습 자료 선택
          <select
            value={lesson.id}
            disabled={dirty || !!state.draft}
            onChange={(e) => onSelect(e.target.value)}
          >
            {[...(state.lessons ?? [])]
              .sort((a, b) => b.date!.localeCompare(a.date!))
              .map((l) => (
                <option key={l.id} value={l.id}>
                  {l.date} · {l.language} · {l.title}
                </option>
              ))}
            <option value={defaultLesson.id}>
              예시 학습 · {defaultLesson.title}
            </option>
          </select>
        </label>
        {(dirty || state.draft) && (
          <p className="muted">
            현재 답안을 제출하거나 임시 답안을 버린 뒤 다른 자료를 선택할 수
            있어요.
          </p>
        )}
        <div className="filters">
          <label>
            학습 날짜
            <input
              type="date"
              value={draft.date}
              disabled={draft.type !== "initial" || !!lesson.date}
              onChange={(e) => update({ date: e.target.value })}
            />
          </label>
          <label>
            실제 학습 시간 (분·선택)
            <input
              type="number"
              min="1"
              max="1440"
              value={draft.minutes}
              onChange={(e) => update({ minutes: e.target.value })}
            />
          </label>
        </div>
        <p className="muted">
          {draft.type === "initial"
            ? "최초 학습"
            : draft.type === "retry"
              ? "오답 재도전"
              : "추가 복습"}{" "}
          · {Object.values(draft.answers).filter((a) => a.trim()).length}/
          {questions.length}문제 작성 ·{" "}
          {dirty
            ? "저장하지 않은 변경사항이 있어요."
            : state.draft?.savedAt
              ? `임시 저장됨: ${new Date(state.draft.savedAt).toLocaleString("ko-KR")}`
              : "임시 저장하거나 전체 제출하면 기록이 보관됩니다."}
        </p>
        <p className="muted">
          시간 미입력은 0분으로 추정하지 않습니다. 재도전은 원본 날짜에 연결되며
          최초 기록의 시간은 보존됩니다.
        </p>
      </div>
      <section id="stage-1" className="card">
        <p className="eyebrow">01 / CONCEPT · 5 MIN</p>
        <h2>오늘의 개념 · {lesson.concepts.join(" · ")}</h2>
        <p className="preserve-text">{lesson.conceptNotes}</p>
        <h3>별도 참고 예제</h3>
        <pre>{lesson.exampleCode}</pre>
        <p>참고 예제 출력</p>
        <pre>{lesson.exampleOutput}</pre>
      </section>
      {[2, 3, 4].map((stage) => (
        <section key={stage} id={`stage-${stage}`} className="card">
          <p className="eyebrow">
            0{stage} / {stages[stage - 1]}
          </p>
          <h2>
            {stage === 2
              ? "출력 결과를 먼저 생각해보기"
              : stage === 3
                ? "직접 코드로 풀어보기"
                : "설명할 수 있으면 내 것이 돼요"}
          </h2>
          {questions
            .filter((q) => q.stage === stage)
            .map((q) => (
              <article className="question-card" key={q.id}>
                <h3>{q.title}</h3>
                <p>{q.prompt}</p>
                {q.inputData && (
                  <>
                    <h4>입력 데이터</h4>
                    <pre>{q.inputData}</pre>
                  </>
                )}
                {q.requirements && (
                  <p className="preserve-text">구현 조건: {q.requirements}</p>
                )}
                {q.stage !== 2 && q.expectedOutput && (
                  <>
                    <h4>예상 출력</h4>
                    <pre>{q.expectedOutput}</pre>
                  </>
                )}
                {q.code && (
                  <pre>
                    <code>{q.code}</code>
                  </pre>
                )}
                <label htmlFor={q.id}>
                  {q.id === "write"
                    ? `${lesson.language} 코드 답안`
                    : "나의 답안"}
                </label>
                <textarea
                  id={q.id}
                  spellCheck={false}
                  className={q.id === "write" ? "code-answer" : ""}
                  value={draft.answers[q.id]}
                  onChange={(e) =>
                    update({
                      answers: { ...draft.answers, [q.id]: e.target.value },
                    })
                  }
                />
                <div className="actions">
                  <button
                    className="secondary"
                    onClick={() =>
                      setHints({
                        ...hints,
                        [q.id]: Math.min(
                          (hints[q.id] ?? 0) + 1,
                          q.hints.length,
                        ),
                      })
                    }
                    disabled={hints[q.id] === q.hints.length}
                    aria-controls={`${q.id}-hints`}
                  >
                    힌트{" "}
                    {(hints[q.id] ?? 0) + 1 > q.hints.length
                      ? "모두 확인함"
                      : `${(hints[q.id] ?? 0) + 1} 보기`}
                  </button>
                </div>
                <ol id={`${q.id}-hints`}>
                  {q.hints.slice(0, hints[q.id] ?? 0).map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ol>
              </article>
            ))}
          {stage === 4 && (
            <label>
              오늘의 학습 메모
              <textarea
                value={draft.notes}
                onChange={(e) => update({ notes: e.target.value })}
              />
            </label>
          )}
        </section>
      ))}
      <div className="card submit-bar">
        <h2>오늘의 답안 마무리</h2>
        <p>
          임시 저장은 미작성 상태에서도 가능합니다. 전체 제출 후 답안은
          보존되고, 참고 답안과 수동 평가 화면이 열립니다.
        </p>
        {alreadySubmitted && draft.type === "initial" && (
          <p className="notice">
            이 날짜에는 제출한 기록이 있어요. 아래 6단계에서 재도전을 시작하거나
            다른 학습 날짜를 선택하세요.
          </p>
        )}
        <div className="actions">
          <button className="secondary" onClick={() => persist(false)}>
            임시 저장
          </button>
          <button
            className="button"
            disabled={alreadySubmitted && draft.type === "initial"}
            onClick={async () => {
              const error = validateDraft(draft, lesson);
              if (error) {
                setMessage(error);
                setConfirm(false);
              } else {
                setMessage("");
                setConfirm(true);
              }
            }}
          >
            전체 답안 제출
          </button>
          {(state.draft || dirty) && (
            <button className="secondary" onClick={() => setDiscard(true)}>
              임시 답안 버리기
            </button>
          )}
        </div>
        {discard && (
          <div className="notice">
            <p>
              작성 중인 임시 답안을 버릴까요? 이미 제출한 이력은 보존됩니다.
            </p>
            <div className="actions">
              <button
                className="secondary"
                onClick={async () => {
                  try {
                    await save({ ...state, draft: null });
                  } catch (e) {
                    setMessage((e as Error).message);
                  }
                }}
              >
                임시 답안 삭제 확정
              </button>
              <button className="secondary" onClick={() => setDiscard(false)}>
                임시 답안 유지
              </button>
            </div>
          </div>
        )}
        {confirm && (
          <div className="notice">
            <p>
              5문제의 답안을 확정할까요? 제출 후 원본 답안은 수정하지 않고
              재도전으로 남깁니다.
            </p>
            <div className="actions">
              <button className="button" onClick={() => persist(true)}>
                제출 확정
              </button>
              <button className="secondary" onClick={() => setConfirm(false)}>
                계속 작성
              </button>
            </div>
          </div>
        )}
        <p role="status">{message}</p>
      </div>
      <section id="stage-5" className="card">
        <p className="eyebrow">05 / FEEDBACK</p>
        <h2>수동 평가 및 피드백</h2>
        <p>
          코드를 실행하거나 자동 채점하지 않습니다. 참고 답안과 기준을 읽고
          문제별 평가·점수·피드백을 직접 기록하세요.
        </p>
        {relevantRecords.length > 0 && (
          <label>
            제출 기록 선택
            <select
              value={recordId}
              onChange={(e) => setRecordId(e.target.value)}
            >
              {relevantRecords.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.date} · {lesson.title}
                </option>
              ))}
            </select>
          </label>
        )}
        {record ? (
          <AttemptHistory
            record={record}
            state={state}
            save={save}
            editable={!dirty}
          />
        ) : (
          <p className="notice">
            아직 제출한 답안이 없습니다. 제출 전에는 참고 답안을 표시하지
            않습니다.
          </p>
        )}
        {dirty && (
          <p className="muted">
            작성 중인 답안을 임시 저장하면 기존 기록의 평가를 수정할 수 있어요.
          </p>
        )}
      </section>
      <section id="stage-6" className="card">
        <p className="eyebrow">06 / RETRY & REVIEW</p>
        <h2>다시 풀고, 더 단단하게</h2>
        <p>최초 제출과 각 재도전의 답안·평가는 따로 보존됩니다.</p>
        <div className="actions">
          <button
            className="button"
            disabled={!record || dirty || !!state.draft}
            onClick={() => retry("retry")}
          >
            오답 재도전 시작
          </button>
          <button
            className="secondary"
            disabled={!record || dirty || !!state.draft}
            onClick={() => retry("review")}
          >
            추가 복습 시작
          </button>
        </div>
        {state.draft && (
          <p className="muted">
            기존 임시 답안을 제출한 뒤 새 재도전을 시작할 수 있습니다.
          </p>
        )}
      </section>
    </>
  );
}
