import { Heading, Heatmap } from "@/components/ui";
import { sessions } from "@/lib/demo";
export default function Growth() {
  return (
    <>
      <Heading eyebrow="YOUR GROWTH STORY" title="숫자 너머의 꾸준함.">
        다른 날의 나를 비교하기보다, 쌓여가는 과정을 살펴봐요.
      </Heading>
      <Heatmap />
      <div className="archive-grid">
        <section className="card">
          <h2>언어별 기록 시간</h2>
          {[
            ["Python", 55],
            ["JavaScript", 30],
          ].map(([name, value]) => (
            <div className="metric" key={name}>
              <div className="section-title">
                <span>{name}</span>
                <strong>{value}분</strong>
              </div>
              <meter
                min={0}
                max={85}
                value={Number(value)}
                aria-label={`${name} 학습 시간`}
              />
            </div>
          ))}
          <p className="muted">입력된 시간만 합산한 예시 통계입니다.</p>
        </section>
        <section className="card">
          <h2>개념별 복습 현황</h2>
          <div className="record">
            <span>변수 초기화</span>
            <span className="badge">오답 1건 · 재도전 1회</span>
          </div>
          <div className="record">
            <span>반복문</span>
            <span className="badge">학습 완료</span>
          </div>
          <p className="muted">숙련도나 실력을 자동으로 판단하지 않아요.</p>
        </section>
      </div>
      <section className="card">
        <h2>평가 유형별 기록</h2>
        <p>최초 평가 점수 예시 · 각기 다른 문제의 수동 평가</p>
        <div className="score-grid">
          {sessions.map((s) => (
            <article key={s.id}>
              <p>{s.date}</p>
              <h3>{s.concept}</h3>
              <strong>
                {s.score}
                <small> / 100</small>
              </strong>
            </article>
          ))}
        </div>
        <p className="notice">
          재도전·추가 복습 점수는 아직 없습니다. 서로 다른 문제의 점수를 동일
          시험의 향상률로 해석하지 않습니다.
        </p>
      </section>
    </>
  );
}
