// Entirely fictional fixtures. Never replace these with personal study answers.
export const sessions = [
  {
    id: 1,
    date: "2026-12-12",
    day: "03",
    language: "Python",
    topic: "반복문으로 데이터 다루기",
    concept: "반복문",
    minutes: 30,
    score: 80,
  },
  {
    id: 2,
    date: "2026-12-11",
    day: "02",
    language: "Python",
    topic: "조건에 따라 다른 선택하기",
    concept: "조건문",
    minutes: 25,
    score: 70,
  },
  {
    id: 3,
    date: "2026-12-10",
    day: "01",
    language: "JavaScript",
    topic: "변수에 이름 붙이기",
    concept: "변수",
    minutes: 30,
    score: 90,
  },
];
export const original =
  "numbers = [2, 4, 6]\nfor number in numbers:\n    total += number\nprint(total)";
export const corrected =
  "numbers = [2, 4, 6]\ntotal = 0\nfor number in numbers:\n    total += number\nprint(total)";
