"use client";
import { useState } from "react";
import { Heading } from "@/components/ui";
import { sessions } from "@/lib/demo";
export default function Archive() {
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState("전체");
  const [selected, setSelected] = useState<number | null>(null);
  const filtered = sessions.filter(
    (s) =>
      (language === "전체" || s.language === language) &&
      `${s.topic} ${s.concept} ${s.date}`.includes(query),
  );
  return (
    <>
      <Heading eyebrow="LEARNING ARCHIVE" title="배운 것을, 나의 언어로.">
        날짜와 개념으로 돌아보는 작은 학습 서재.
      </Heading>
      <div className="filters">
        <label>
          기록 검색
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="날짜, 제목, 개념 검색"
          />
        </label>
        <label>
          언어
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option>전체</option>
            <option>Python</option>
            <option>JavaScript</option>
          </select>
        </label>
      </div>
      <p className="muted">{filtered.length}개의 예시 기록</p>
      <div className="archive-grid">
        {filtered.map((s) => (
          <article className="card" key={s.id}>
            <p className="eyebrow">
              DAY {s.day} · {s.language}
            </p>
            <h2>{s.topic}</h2>
            <p>작은 예제로 개념을 익히고, 직접 설명하는 연습을 했어요.</p>
            <div className="tags">
              <span>{s.concept}</span>
              <span>완료</span>
            </div>
            <p className="muted">
              {s.date} · {s.minutes}분
            </p>
            <button
              className="secondary"
              aria-expanded={selected === s.id}
              onClick={() => setSelected(selected === s.id ? null : s.id)}
            >
              기록 {selected === s.id ? "접기" : "읽기"} →
            </button>
            {selected === s.id && (
              <div className="article-body">
                <h3>오늘 배운 개념</h3>
                <p>{s.concept}의 동작을 작은 단위로 나누어 확인했어요.</p>
                <h3>다음에 기억할 것</h3>
                <p>입력과 예상 결과를 먼저 적고, 한 단계씩 구현해보기.</p>
              </div>
            )}
          </article>
        ))}
      </div>
      {!filtered.length && (
        <section className="card">
          <h2>검색 결과가 없어요</h2>
          <p>다른 날짜나 개념으로 검색해보세요.</p>
          <button
            onClick={() => {
              setQuery("");
              setLanguage("전체");
            }}
          >
            필터 초기화
          </button>
        </section>
      )}
    </>
  );
}
