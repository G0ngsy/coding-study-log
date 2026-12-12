"use client";
import { useState } from "react";
import { Heading } from "@/components/ui";
type Tab = "개념" | "문제" | "코드" | "결과";
export default function Study() {
  const [tab, setTab] = useState<Tab>("개념");
  const [code, setCode] = useState("# 1부터 3까지의 합을 구해보세요.\n");
  const [attempts, setAttempts] = useState<string[]>([]);
  const [hint, setHint] = useState(false);
  return (
    <>
      <Heading
        eyebrow="DAY 03 · PYTHON · 30 MIN"
        title="반복문으로 데이터 다루기"
      >
        개념 5분 → 결과 예측 5분 → 직접 작성 15분 → 복습 5분
      </Heading>
      <div className="mobile-tabs" role="tablist" aria-label="학습 영역">
        {(["개념", "문제", "코드", "결과"] as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="study-grid">
        <section
          className={`card study-panel ${tab === "개념" ? "selected" : ""}`}
        >
          <p className="eyebrow">01 / CONCEPT</p>
          <h2>반복되는 일을 간결하게</h2>
          <p>
            for 문은 여러 값을 하나씩 꺼내 같은 작업을 수행해요. 합계를 구할
            때는 반복 전에 변수를 초기화해요.
          </p>
          <h3>별도 참고 예제</h3>
          <pre>
            <code>
              {
                'colors = ["green", "white"]\nfor color in colors:\n    print(color)'
              }
            </code>
          </pre>
          <p>예제 출력</p>
          <pre>green{"\n"}white</pre>
        </section>
        <section
          className={`card study-panel ${tab === "문제" ? "selected" : ""}`}
        >
          <p className="eyebrow">02 / PRACTICE</p>
          <h2>숫자의 합 구하기</h2>
          <p>입력: numbers = [1, 2, 3]</p>
          <p>변수 total을 초기화하고 for 문으로 합계를 구한 뒤 출력하세요.</p>
          <p>예상 출력: 6</p>
          <button
            className="secondary"
            onClick={() => setHint(!hint)}
            aria-expanded={hint}
          >
            힌트 {hint ? "닫기" : "보기"}
          </button>
          {hint && <p>total의 시작 값을 0으로 설정하세요.</p>}
          <hr />
          <h3>결과 예측 · 복습</h3>
          <pre>
            {"value = 2\nfor n in [1, 3]:\n    value += n\nprint(value)"}
          </pre>
          <label>
            예측한 결과
            <input placeholder="직접 생각한 값을 적어보세요" />
          </label>
          <p className="muted">
            결과 예측의 정답은 이 초기 UI에서 제공하지 않아요.
          </p>
        </section>
        <section
          className={`card study-panel ${tab === "코드" ? "selected" : ""}`}
        >
          <p className="eyebrow">03 / YOUR CODE</p>
          <h2>직접 작성하기</h2>
          <label htmlFor="code">Python 답안</label>
          <textarea
            id="code"
            spellCheck={false}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button
            className="button"
            disabled={!code.trim()}
            onClick={() => {
              setAttempts([...attempts, code]);
              setTab("결과");
            }}
          >
            답안 임시 저장
          </button>
          <p className="muted">
            이 화면에만 보관됩니다. 이동·새로고침하면 사라져요.
          </p>
        </section>
        <section
          className={`card study-panel ${tab === "결과" ? "selected" : ""}`}
        >
          <p className="eyebrow">04 / REFLECTION</p>
          <h2>저장한 답안과 복습</h2>
          <p role="status">
            {attempts.length
              ? `${attempts.length}개 답안을 임시 보관 중입니다.`
              : "아직 저장한 답안이 없어요."}
          </p>
          {attempts.map((a, i) => (
            <details key={i} open={i === attempts.length - 1}>
              <summary>{i === 0 ? "최초 답안" : `재도전 ${i}`}</summary>
              <pre>{a}</pre>
            </details>
          ))}
          <p className="notice">
            코드 실행과 자동 채점은 제공하지 않습니다. 저장된 실행 결과·피드백도
            아직 없어요.
          </p>
          <label>
            오늘의 복습 메모
            <textarea placeholder="어떤 개념을 더 연습하고 싶나요? (임시 메모)" />
          </label>
        </section>
      </div>
    </>
  );
}
