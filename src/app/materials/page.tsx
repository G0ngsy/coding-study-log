"use client";
import Link from "next/link";
import { useState } from "react";
import { Heading } from "@/components/ui";
import { useLearning } from "@/lib/use-learning";
import {
  addMaterials,
  defaultLesson,
  removeMaterial,
  today,
  type Lesson,
} from "@/lib/learning";
import { useStudyDate } from "@/lib/use-study-date";
import { parseMaterialImport } from "@/lib/material-schema";

export function materialTemplate(date = today()) {
  const { id: ignored, ...content } = defaultLesson;
  void ignored;
  return { format: "coding-study-log/v1", lessons: [{ ...content, date }] };
}
export default function Materials() {
  const store = useLearning();
  const day = useStudyDate();
  const [raw, setRaw] = useState("");
  const [preview, setPreview] = useState<Lesson[] | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState("");
  const prompt =
    "매일 30분 코딩 학습 자료를 아래 JSON 형식으로 만들어줘. 원하는 학습 날짜·언어·주제는 내가 지정할게. 결과는 JSON 하나만 반환해줘. lessons 배열로 최대 31일을 한 번에 작성할 수 있어. 각 날짜는 YYYY-MM-DD이며 중복되지 않아야 해. 6단계 구조(개념 5분, 결과 예측 2문제 5분, 직접 작성 15분, 복습·면접 5분, 수동 평가, 재도전)를 유지해줘. questions는 predict-1, predict-2(stage 2), write(stage 3), review, interview(stage 4) 각각 하나씩 총 5개야. 모든 문제에 단계별 hints와 비어 있지 않은 answer, rubric을 넣어줘. 결과 예측에는 code가 필요하고 expectedOutput은 넣지 마. write에는 inputData, requirements, expectedOutput이 필수야. conceptNotes, 별도 참고 예제 exampleCode와 exampleOutput을 넣고 예제·정답·출력이 일치하는지 확인해줘. 아래는 가상 예시이므로 원하는 주제로 내용을 새로 작성해줘. 실제 개인 답안은 포함하지 마.\n\n" +
    JSON.stringify(materialTemplate(day || "YYYY-MM-DD"), null, 2);
  function change(value: string) {
    setRaw(value);
    setPreview(null);
    setReviewed(false);
    setError("");
    setMessage("");
  }
  async function readFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 1048576) {
      setError("1MB 이하의 JSON 파일을 선택해주세요.");
      return;
    }
    try {
      change(await file.text());
    } catch {
      setError(
        "파일을 읽지 못했습니다. 다시 선택하거나 JSON을 붙여넣어주세요.",
      );
    }
  }
  function inspect() {
    setError("");
    setPreview(null);
    setReviewed(false);
    try {
      const values = parseMaterialImport(raw);
      addMaterials(store.state, values, () => crypto.randomUUID());
      setPreview(values);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function register() {
    if (!preview || !reviewed) return;
    try {
      await store.save(
        addMaterials(store.state, preview, () => crypto.randomUUID()),
      );
      setMessage(`${preview.length}일의 학습 자료를 등록했습니다.`);
      setRaw("");
      setPreview(null);
      setReviewed(false);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setMessage("ChatGPT 요청문을 복사했습니다.");
    } catch {
      setMessage("아래 요청문을 직접 선택해서 복사해주세요.");
    }
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(materialTemplate(), null, 2)], {
        type: "application/json",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "coding-study-material-template.json";
    link.click();
    URL.revokeObjectURL(url);
  }
  return (
    <>
      <Heading eyebrow="IMPORT YOUR LEARNING" title="학습 자료 가져오기">
        ChatGPT에서 만든 자료를 날짜별로 등록하고, 6단계 학습으로 이어가세요.
      </Heading>
      <p className="notice">
        JSON을 붙여넣거나 파일을 선택하세요. 한 번에 1~31일, 최대 1MB입니다.
        날짜는 한국 시간 기준이며, 기존 자료와 답안은 덮어쓰지 않습니다.
      </p>
      <p role="status">{message}</p>
      {(error || store.error) && (
        <p role="alert" className="notice">
          {error || store.error}
        </p>
      )}
      {!store.ready ? (
        <p role="status">등록한 자료를 불러오는 중…</p>
      ) : (
        !store.error && (
          <>
            <section className="card">
              <h2>1. ChatGPT에서 자료 준비하기</h2>
              <div className="actions">
                <button className="secondary" onClick={copyPrompt}>
                  ChatGPT 요청문 복사
                </button>
                <button className="secondary" onClick={download}>
                  JSON 양식 다운로드
                </button>
              </div>
              <details>
                <summary>요청문과 JSON 예시 보기</summary>
                <textarea
                  aria-label="ChatGPT 요청문"
                  readOnly
                  value={prompt}
                  className="import-source"
                />
              </details>
              <p className="muted">
                자유 형식 대화나 Markdown 문서는 요청문을 이용해 JSON으로 정리한
                뒤 가져오세요. 코드 실행이나 자동 채점은 추가하지 않습니다.
              </p>
            </section>
            <section className="card">
              <h2>2. 자료 확인하기</h2>
              <label>
                JSON 파일 선택
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => void readFile(e.target.files?.[0])}
                />
              </label>
              <label>
                학습 자료 JSON
                <textarea
                  className="import-source"
                  value={raw}
                  onChange={(e) => change(e.target.value)}
                  placeholder="ChatGPT가 작성한 JSON 전체를 붙여넣으세요."
                  spellCheck={false}
                />
              </label>
              <button
                className="button"
                disabled={!raw.trim() || store.busy}
                onClick={inspect}
              >
                미리보기 확인
              </button>
            </section>
            {preview && (
              <section className="card">
                <h2>3. {preview.length}일 학습 미리보기</h2>
                {preview.map((item) => (
                  <article className="question-card" key={item.date}>
                    <p className="eyebrow">
                      {item.date} · {item.language} · 30분
                    </p>
                    <h3>{item.title}</h3>
                    <p>{item.concepts.join(" · ")}</p>
                    <p className="preserve-text">{item.conceptNotes}</p>
                    <ol>
                      {item.questions.map((q) => (
                        <li key={q.id}>
                          {q.stage}단계 · {q.title} · 힌트 {q.hints.length}개
                        </li>
                      ))}
                    </ol>
                  </article>
                ))}
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={reviewed}
                    onChange={(e) => setReviewed(e.target.checked)}
                  />
                  JSON의 문제·힌트·참고 답안과 출력이 일치하는지 검토했습니다.
                </label>
                <button
                  className="button"
                  disabled={!reviewed || store.busy}
                  onClick={register}
                >
                  학습 자료 일괄 등록
                </button>
              </section>
            )}
            <section className="card">
              <div className="section-title">
                <h2>등록한 학습 일정</h2>
                <span>{store.state.lessons?.length ?? 0}일</span>
              </div>
              {!store.state.lessons?.length && (
                <p>
                  아직 등록한 자료가 없어요. 오늘과 다음 학습 날짜의 자료를
                  가져와보세요.
                </p>
              )}
              {[...(store.state.lessons ?? [])]
                .sort((a, b) => a.date!.localeCompare(b.date!))
                .map((item) => {
                  const used =
                    store.state.draft?.lessonId === item.id ||
                    store.state.records.some((r) => r.lessonId === item.id);
                  return (
                    <article className="question-card" key={item.id}>
                      <p>
                        {item.date} · {item.language}
                        {item.date === today() ? " · 오늘의 학습" : ""}
                      </p>
                      <h3>{item.title}</h3>
                      <div className="actions">
                        <Link
                          className="button"
                          href={`/study?lesson=${encodeURIComponent(item.id)}`}
                        >
                          학습 열기
                        </Link>
                        <button
                          className="secondary"
                          disabled={used || store.busy}
                          onClick={() => setDeleting(item.id)}
                        >
                          미사용 자료 삭제
                        </button>
                      </div>
                      {used && (
                        <p className="muted">
                          답안이 연결된 자료는 원본 보존을 위해 수정·삭제하지
                          않습니다.
                        </p>
                      )}
                      {deleting === item.id && (
                        <div className="notice">
                          <p>이 날짜의 미사용 자료를 삭제할까요?</p>
                          <button
                            className="secondary"
                            disabled={store.busy}
                            onClick={async () => {
                              try {
                                await store.save(
                                  removeMaterial(store.state, item.id),
                                );
                                setDeleting("");
                                setMessage("미사용 자료를 삭제했습니다.");
                              } catch (e) {
                                setError((e as Error).message);
                              }
                            }}
                          >
                            자료 삭제 확정
                          </button>
                          <button
                            className="secondary"
                            onClick={() => setDeleting("")}
                          >
                            취소
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
            </section>
          </>
        )
      )}
    </>
  );
}
