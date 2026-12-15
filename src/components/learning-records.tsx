"use client";
import Link from "next/link";
import { useState } from "react";
import { useLearning } from "@/lib/use-learning";
import {
  defaultLesson,
  getLesson,
  scheduledLesson,
  today,
} from "@/lib/learning";
import { useStudyDate } from "@/lib/use-study-date";
import { AttemptHistory, attemptLabels } from "./attempt-history";
export function LearningRecords({
  mode,
}: {
  mode: "home" | "archive" | "mistakes" | "growth";
}) {
  const { state, ready, error, save, cloud } = useLearning();
  const currentDay = useStudyDate();
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState("전체");
  const [date, setDate] = useState("");
  const [message, setMessage] = useState("");
  const [deleteId, setDeleteId] = useState("");
  if (!ready) return <p role="status">학습 기록을 불러오는 중…</p>;
  if (error)
    return (
      <p role="alert" className="notice">
        {error}
      </p>
    );
  const records = state.records
    .filter((r) => {
      const lesson = getLesson(state, r.lessonId);
      return (
        (!date || r.date === date) &&
        (language === "전체" || language === lesson.language) &&
        `${r.date} ${lesson.title} ${lesson.concepts.join(" ")} ${r.notes}`
          .toLowerCase()
          .includes(query.toLowerCase())
      );
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  const dates = new Set(state.records.map((r) => r.date));
  const minutes = state.records.reduce((n, r) => n + (r.minutes ?? 0), 0);
  const unrecorded = state.records.filter((r) => r.minutes === null).length;
  const now = currentDay || today();
  const todaysLesson = scheduledLesson(state, now);
  const languages = [
    ...new Set([
      defaultLesson.language,
      ...(state.lessons ?? []).map((l) => l.language),
      ...state.records.map((r) => getLesson(state, r.lessonId).language),
    ]),
  ].sort();
  const days = Array.from({ length: 84 }, (_, i) => {
    const d = new Date(`${now}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - (83 - i));
    return d.toISOString().slice(0, 10);
  });
  let streak = 0;
  const cursor = new Date(`${now}T12:00:00Z`);
  if (!dates.has(now)) cursor.setUTCDate(cursor.getUTCDate() - 1);
  while (dates.has(cursor.toISOString().slice(0, 10))) {
    streak++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  const wrong = state.records.flatMap((r) =>
    r.attempts.flatMap((a) =>
      getLesson(state, r.lessonId)
        .questions.filter((q) => a.evaluations[q.id].outcome === "incorrect")
        .map((q) => ({
          record: r,
          attempt: a,
          question: q,
          value: a.evaluations[q.id],
        })),
    ),
  );
  return (
    <>
      <p className="notice">
        {cloud
          ? "현재 계정의 서버 기록입니다. 다른 기기에서 저장한 내용은 다시 열거나 최신 기록 확인을 누르면 반영됩니다."
          : "현재 기록은 이 브라우저에만 저장됩니다. Supabase 연결 전에는 기기 간 동기화를 사용할 수 없습니다."}
      </p>
      <p role="status">{message}</p>
      {(mode === "home" || mode === "growth") && (
        <>
          <div className="stats">
            <article className="card">
              <p>연속 학습</p>
              <strong>
                {streak}
                <small> 일</small>
              </strong>
              <span>오늘 또는 어제까지 연속 제출</span>
            </article>
            <article className="card">
              <p>완료한 학습 날짜</p>
              <strong>
                {dates.size}
                <small> 일</small>
              </strong>
              <span>최초 전체 제출 기준</span>
            </article>
            <article className="card">
              <p>기록한 실제 시간</p>
              <strong>
                {minutes}
                <small> 분</small>
              </strong>
              <span>시간 미입력 {unrecorded}건 제외</span>
            </article>
          </div>
          <section className="card">
            <h2>최근 12주 학습 활동</h2>
            <p>
              {days[0]} ~ {now} · 전체 제출한 날짜
            </p>
            <div
              className="heatmap"
              role="img"
              aria-label={`최근 84일 중 ${days.filter((d) => dates.has(d)).length}일 학습 완료`}
            >
              {days.map((d) => (
                <span
                  key={d}
                  title={`${d}: ${dates.has(d) ? "학습 완료" : "기록 없음"}`}
                  className={dates.has(d) ? "level-3" : ""}
                />
              ))}
            </div>
            <p className="muted">
              완료 날짜:{" "}
              {days.filter((d) => dates.has(d)).join(", ") || "아직 없습니다."}
            </p>
          </section>
        </>
      )}
      {mode === "home" && (
        <>
          <section className="today" aria-label="오늘의 학습">
            <div>
              <p className="eyebrow">{now} · 한국 시간 · 30 MIN</p>
              <h2>오늘의 학습</h2>
              {todaysLesson ? (
                <>
                  <h3>{todaysLesson.title}</h3>
                  <p>
                    {todaysLesson.language} ·{" "}
                    {todaysLesson.concepts.join(" · ")}
                    {state.records.some((r) => r.lessonId === todaysLesson.id)
                      ? " · 제출 완료 ✓"
                      : ""}
                  </p>
                </>
              ) : (
                <p>
                  오늘 등록된 학습 자료가 없어요. ChatGPT 자료를 가져와 일정을
                  등록해주세요.
                </p>
              )}
            </div>
            {todaysLesson ? (
              <Link
                className="button"
                href={`/study?lesson=${encodeURIComponent(todaysLesson.id)}`}
              >
                오늘의 학습 열기 →
              </Link>
            ) : (
              <div className="actions">
                <Link className="button" href="/materials">
                  학습 자료 등록
                </Link>
                <Link
                  className="secondary"
                  href={`/study?lesson=${defaultLesson.id}`}
                >
                  예시 학습 열기
                </Link>
              </div>
            )}
          </section>
          {state.draft && (
            <section className="card">
              <h2>이어서 학습하기</h2>
              <p>
                {state.draft.date} ·{" "}
                {
                  getLesson(state, state.draft.lessonId ?? defaultLesson.id)
                    .title
                }
              </p>
              <Link
                className="secondary"
                href={`/study?lesson=${encodeURIComponent(state.draft.lessonId ?? defaultLesson.id)}`}
              >
                임시 답안 이어서 작성
              </Link>
            </section>
          )}
        </>
      )}
      {mode === "growth" ? (
        <>
          <section className="card">
            <h2>평가 유형별 점수 기록</h2>
            <p>
              직접 입력한 문제별 점수입니다. 서로 다른 문제를 같은 시험의
              향상률로 비교하지 않습니다.
            </p>
            {(["initial", "retry", "review"] as const).map((type) => (
              <div key={type}>
                <h3>{attemptLabels[type]}</h3>
                {state.records.flatMap((r) =>
                  r.attempts
                    .filter((a) => a.type === type)
                    .map((a) => (
                      <div key={a.id} className="question-card">
                        <p>
                          {r.date} ·{" "}
                          {new Date(a.createdAt).toLocaleString("ko-KR")}
                        </p>
                        {getLesson(state, r.lessonId).questions.map((q) => (
                          <p key={q.id}>
                            {q.title}:{" "}
                            {a.evaluations[q.id].score === null
                              ? "점수 미입력"
                              : `${a.evaluations[q.id].score}/100`}
                          </p>
                        ))}
                      </div>
                    )),
                )}
                {!state.records.some((r) =>
                  r.attempts.some((a) => a.type === type),
                ) && <p className="muted">아직 기록이 없습니다.</p>}
              </div>
            ))}
          </section>
          <section className="card">
            <h2>오답 복습 현황</h2>
            <p>
              오답 {wrong.length}건 · 복습 완료{" "}
              {wrong.filter((w) => w.value.resolved).length}건
            </p>
            {languages.map((language) => (
              <p key={language}>
                {language} 기록 시간{" "}
                {state.records
                  .filter(
                    (r) => getLesson(state, r.lessonId).language === language,
                  )
                  .reduce((total, r) => total + (r.minutes ?? 0), 0)}
                분
              </p>
            ))}
          </section>
        </>
      ) : mode === "mistakes" ? (
        <>
          <p>{wrong.length}개의 수동 오답 기록</p>
          {wrong.length === 0 && (
            <section className="card">
              <h2>아직 오답 기록이 없어요</h2>
              <p>
                전체 제출 후 수동 평가를 ‘오답’으로 저장하면 여기에 표시됩니다.
              </p>
              <Link className="button" href="/study#stage-5">
                평가하러 가기
              </Link>
            </section>
          )}
          {wrong.map(({ record: r, attempt: a, question: q, value: v }) => (
            <section className="card" key={`${a.id}-${q.id}`}>
              <span className="badge">
                {v.resolved ? "복습 완료 ✓" : "복습 필요"}
              </span>
              <p>
                {r.date} · {attemptLabels[a.type]}
              </p>
              <h2>{q.title}</h2>
              <div className="comparison">
                <div>
                  <h3>제출 답안 · 보존</h3>
                  <pre>{a.answers[q.id]}</pre>
                </div>
                <div>
                  <h3>내 수정 답안</h3>
                  <pre>{v.corrected || "아직 작성하지 않았어요."}</pre>
                </div>
              </div>
              <p>오답 원인: {v.reason || "미입력"}</p>
              <p>피드백: {v.feedback || "미입력"}</p>
              <div className="actions">
                <button
                  className="secondary"
                  onClick={async () => {
                    try {
                      await save({
                        ...state,
                        records: state.records.map((item) =>
                          item.id !== r.id
                            ? item
                            : {
                                ...item,
                                attempts: item.attempts.map((at) =>
                                  at.id !== a.id
                                    ? at
                                    : {
                                        ...at,
                                        evaluations: {
                                          ...at.evaluations,
                                          [q.id]: {
                                            ...v,
                                            resolved: !v.resolved,
                                          },
                                        },
                                      },
                                ),
                              },
                        ),
                      });
                      setMessage("복습 상태를 저장했습니다.");
                    } catch (e) {
                      setMessage((e as Error).message);
                    }
                  }}
                >
                  {v.resolved ? "복습 필요로 변경" : "복습 완료 표시"}
                </button>
                <Link
                  className="button"
                  href={`/study?lesson=${encodeURIComponent(r.lessonId)}#stage-6`}
                >
                  재도전·이력 보기
                </Link>
              </div>
            </section>
          ))}
        </>
      ) : (
        <>
          <section className="card">
            <div className="section-title">
              <h2>
                {mode === "home" ? "최근 학습 기록" : "나의 학습 아카이브"}
              </h2>
              <Link href="/study">학습 열기 →</Link>
            </div>
            <div className="filters">
              <label>
                기록 검색
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="제목·개념·메모 검색"
                />
              </label>
              <label>
                언어
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  <option>전체</option>
                  {languages.map((language) => (
                    <option key={language}>{language}</option>
                  ))}
                </select>
              </label>
              <label>
                날짜
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
            </div>
            {records.length === 0 && (
              <p>
                조건에 맞는 학습 기록이 없어요. 학습 답안을 전체 제출하거나
                필터를 변경해보세요.
              </p>
            )}
            {records.slice(0, mode === "home" ? 3 : undefined).map((r) => {
              const lesson = getLesson(state, r.lessonId);
              return (
                <details key={r.id} className="question-card">
                  <summary>
                    {r.date} · {lesson.title} · {r.attempts.length}회 제출
                  </summary>
                  <p>
                    {lesson.language} ·{" "}
                    {r.minutes === null ? "시간 미입력" : `${r.minutes}분`} ·{" "}
                    {lesson.concepts.join(", ")}
                  </p>
                  <p className="preserve-text">
                    학습 메모: {r.notes || "미입력"}
                  </p>
                  <AttemptHistory record={r} state={state} save={save} />
                  {mode === "archive" && (
                    <>
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const data = new FormData(e.currentTarget);
                          const value = String(data.get("minutes"));
                          if (
                            value !== "" &&
                            (!Number.isInteger(+value) ||
                              +value < 1 ||
                              +value > 1440)
                          ) {
                            setMessage("시간은 1~1440분으로 입력해주세요.");
                            return;
                          }
                          try {
                            await save({
                              ...state,
                              records: state.records.map((item) =>
                                item.id === r.id
                                  ? {
                                      ...item,
                                      minutes: value === "" ? null : +value,
                                      notes: String(data.get("notes")),
                                    }
                                  : item,
                              ),
                            });
                            setMessage("학습 시간과 메모를 수정했습니다.");
                          } catch (err) {
                            setMessage((err as Error).message);
                          }
                        }}
                      >
                        <label>
                          실제 학습 시간 (분)
                          <input
                            name="minutes"
                            type="number"
                            min="1"
                            max="1440"
                            defaultValue={r.minutes ?? ""}
                          />
                        </label>
                        <label>
                          학습 메모
                          <textarea name="notes" defaultValue={r.notes} />
                        </label>
                        <button className="secondary">
                          시간·메모 수정 저장
                        </button>
                      </form>
                      <button
                        className="secondary danger"
                        onClick={() => setDeleteId(r.id)}
                      >
                        이 학습 기록 삭제
                      </button>
                      {deleteId === r.id && (
                        <div className="notice">
                          <p>
                            이 날짜의 최초 답안·재도전·평가도 함께 삭제됩니다.
                            삭제할까요?
                          </p>
                          <button
                            className="secondary danger"
                            onClick={async () => {
                              try {
                                if (state.draft?.date === r.date)
                                  throw new Error(
                                    "이 날짜의 임시 답안이 있습니다. 먼저 제출해주세요.",
                                  );
                                await save({
                                  ...state,
                                  records: state.records.filter(
                                    (item) => item.id !== r.id,
                                  ),
                                });
                                setDeleteId("");
                                setMessage("기록을 삭제했습니다.");
                              } catch (err) {
                                setMessage((err as Error).message);
                              }
                            }}
                          >
                            삭제 확정
                          </button>
                          <button
                            className="secondary"
                            onClick={() => setDeleteId("")}
                          >
                            취소
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </details>
              );
            })}
          </section>
        </>
      )}
    </>
  );
}
