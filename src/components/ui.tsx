import type { ReactNode } from "react";
export function Heading({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <header className="page-heading">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      <p>{children}</p>
    </header>
  );
}
export function Heatmap() {
  return (
    <section className="card">
      <div className="section-title">
        <h2>작은 실천이 쌓이는 중</h2>
        <span>2026년 12월</span>
      </div>
      <div
        className="heatmap"
        role="img"
        aria-label="12월 예시 학습 활동. 10일, 11일, 12일 총 3일 학습 완료."
      >
        {Array.from({ length: 84 }, (_, i) => (
          <span key={i} className={i >= 9 && i <= 11 ? `level-${i - 8}` : ""} />
        ))}
      </div>
      <div className="section-title text-sm">
        <span>3일의 학습 기록 · 예시 데이터</span>
        <span>적음 ░ ▒ ▓ 많음</span>
      </div>
    </section>
  );
}
