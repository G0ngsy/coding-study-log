"use client";
import { useState } from "react";
import {
  getLesson,
  type StudyRecord,
  type LearningState,
  type Evaluation,
  type QuestionId,
} from "@/lib/learning";
export const attemptLabels = {
  initial: "최초 평가",
  retry: "재도전",
  review: "추가 복습",
};
export function AttemptHistory({
  record,
  state,
  save,
  editable = false,
}: {
  record: StudyRecord;
  state: LearningState;
  save: (s: LearningState) => Promise<void>;
  editable?: boolean;
}) {
  const questions = getLesson(state, record.lessonId).questions;
  const [message, setMessage] = useState("");
  async function evaluate(
    e: React.FormEvent<HTMLFormElement>,
    attemptId: string,
    qid: QuestionId,
  ) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const score = String(data.get("score") ?? "");
    if (
      score !== "" &&
      (!Number.isFinite(+score) || +score < 0 || +score > 100)
    ) {
      setMessage("점수는 0~100 사이로 입력하거나 비워두세요.");
      return;
    }
    const evaluation: Evaluation = {
      outcome: String(data.get("outcome")) as Evaluation["outcome"],
      feedback: String(data.get("feedback")),
      reason: String(data.get("reason")),
      corrected: String(data.get("corrected")),
      score: score === "" ? null : +score,
      resolved: data.get("resolved") === "on",
    };
    try {
      await save({
        ...state,
        records: state.records.map((r) =>
          r.id !== record.id
            ? r
            : {
                ...r,
                attempts: r.attempts.map((a) =>
                  a.id !== attemptId
                    ? a
                    : {
                        ...a,
                        evaluations: { ...a.evaluations, [qid]: evaluation },
                      },
                ),
              },
        ),
      });
      setMessage("평가를 저장했습니다.");
    } catch (err) {
      setMessage((err as Error).message);
    }
  }
  return (
    <>
      <p role="status">{message}</p>
      {record.attempts.map((a, index) => (
        <details key={a.id} open={index === record.attempts.length - 1}>
          <summary>
            {attemptLabels[a.type]} ·{" "}
            {new Date(a.createdAt).toLocaleString("ko-KR")} ·{" "}
            {
              questions.filter((q) => a.evaluations[q.id].outcome !== "pending")
                .length
            }
            /5 평가
          </summary>
          {questions.map((q) => {
            const v = a.evaluations[q.id];
            return (
              <article key={q.id} className="question-card">
                <h3>{q.title}</h3>
                <div className="comparison">
                  <div>
                    <p>제출한 답안 · 보존</p>
                    <pre>{a.answers[q.id]}</pre>
                  </div>
                  <div>
                    <p>참고 답안</p>
                    <pre>{q.answer}</pre>
                  </div>
                </div>
                <p className="notice">평가 기준: {q.rubric}</p>
                {editable ? (
                  <form
                    key={`${a.id}-${q.id}-${state.revision}`}
                    onSubmit={(e) => evaluate(e, a.id, q.id)}
                  >
                    <div className="filters">
                      <label>
                        수동 평가
                        <select name="outcome" defaultValue={v.outcome}>
                          <option value="pending">평가 대기</option>
                          <option value="correct">정답</option>
                          <option value="incorrect">오답 · 복습 필요</option>
                        </select>
                      </label>
                      <label>
                        수동 점수 / 100 (선택)
                        <input
                          name="score"
                          type="number"
                          min="0"
                          max="100"
                          defaultValue={v.score ?? ""}
                        />
                      </label>
                    </div>
                    <label>
                      피드백
                      <textarea name="feedback" defaultValue={v.feedback} />
                    </label>
                    <label>
                      오답 원인
                      <textarea name="reason" defaultValue={v.reason} />
                    </label>
                    <label>
                      수정한 답안
                      <textarea name="corrected" defaultValue={v.corrected} />
                    </label>
                    <label className="check-label">
                      <input
                        type="checkbox"
                        name="resolved"
                        defaultChecked={v.resolved}
                      />
                      이 오답의 복습 완료
                    </label>
                    <button className="secondary" type="submit">
                      평가·오답 기록 저장
                    </button>
                  </form>
                ) : (
                  <>
                    <p>
                      수동 평가:{" "}
                      {v.outcome === "pending"
                        ? "평가 대기"
                        : v.outcome === "correct"
                          ? "정답"
                          : "오답"}{" "}
                      · {v.score === null ? "점수 미입력" : `${v.score}/100`}
                    </p>
                    <p>피드백: {v.feedback || "미입력"}</p>
                    <p>오답 원인: {v.reason || "미입력"}</p>
                    {v.corrected && <pre>{v.corrected}</pre>}
                  </>
                )}
              </article>
            );
          })}
        </details>
      ))}
    </>
  );
}
