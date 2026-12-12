"use client";
import { useState } from "react";
import Link from "next/link";
import { Heading } from "@/components/ui";
import { original, corrected } from "@/lib/demo";
export default function Mistakes() {
  const [reviewed, setReviewed] = useState(false);
  return (
    <>
      <Heading eyebrow="A CHANCE TO GROW" title="틀린 만큼, 더 단단하게.">
        실수를 남기고, 다시 이해하는 공간.
      </Heading>
      <section className="card">
        <div className="section-title">
          <span className="badge">
            {reviewed ? "복습 완료 ✓ (임시)" : "복습 필요"}
          </span>
          <span>가상 오답 · Python</span>
        </div>
        <h2>합계 변수의 초기화를 잊었어요</h2>
        <p>원인: total을 정의하기 전에 값을 더하면 NameError가 발생해요.</p>
        <div className="comparison">
          <div>
            <h3>최초 답안 · 보존</h3>
            <pre>{original}</pre>
          </div>
          <div>
            <h3>수정 코드 · 기존 피드백 예시</h3>
            <pre>{corrected}</pre>
            <p>예상 출력: 12</p>
          </div>
        </div>
        <h3>재도전 이력</h3>
        <ol className="timeline">
          <li>12월 10일 · 최초 답안 · 변수 초기화 누락</li>
          <li>12월 11일 · 재도전 · 초기화 후 합계 계산</li>
        </ol>
        <div className="actions">
          <button className="button" onClick={() => setReviewed(!reviewed)}>
            {reviewed ? "복습 필요로 변경" : "복습 완료 표시"}
          </button>
          <Link className="secondary" href="/study">
            다시 연습하기 →
          </Link>
        </div>
        <p className="muted">상태 변경은 이 화면에서만 유지됩니다.</p>
      </section>
    </>
  );
}
