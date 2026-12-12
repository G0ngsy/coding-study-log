import Link from "next/link";
import { Heading, Heatmap } from "@/components/ui";
import { sessions } from "@/lib/demo";
export default function Home() {
  return (
    <>
      <Heading eyebrow="YOUR DAILY PROGRESS" title="오늘도, 한 걸음씩.">
        하루 30분의 집중이 내일의 나를 바꿔요.
      </Heading>
      <div className="stats">
        <article className="card">
          <p>연속 학습</p>
          <strong>
            3 <small>일</small>
          </strong>
          <span>꾸준함을 이어가고 있어요</span>
        </article>
        <article className="card">
          <p>완료한 학습</p>
          <strong>
            3 <small>일</small>
          </strong>
          <span>서로 다른 학습 날짜 기준</span>
        </article>
        <article className="card">
          <p>기록한 학습 시간</p>
          <strong>
            85 <small>분</small>
          </strong>
          <span>직접 기록한 시간의 합계</span>
        </article>
      </div>
      <section className="today">
        <div>
          <p className="eyebrow">DAY 03 · PYTHON</p>
          <h2>반복문으로 데이터 다루기</h2>
          <p>하나씩 살펴보고, 반복되는 패턴을 찾아봐요.</p>
          <div className="tags">
            <span>반복문</span>
            <span>리스트</span>
            <span>30분 계획</span>
          </div>
        </div>
        <Link className="button" href="/study">
          오늘의 학습 열기 →
        </Link>
      </section>
      <Heatmap />
      <section className="card">
        <div className="section-title">
          <h2>최근 학습 기록</h2>
          <Link href="/archive">전체 보기 →</Link>
        </div>
        {sessions.map((s) => (
          <Link className="record" key={s.id} href="/archive">
            <span className="day">{s.day}</span>
            <div>
              <h3>{s.topic}</h3>
              <p>
                {s.date} · {s.language} · {s.minutes}분
              </p>
            </div>
            <span className="badge">완료 ✓</span>
          </Link>
        ))}
      </section>
    </>
  );
}
