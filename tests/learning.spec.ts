import { test, expect, type Page } from "@playwright/test";
import {
  emptyState,
  newDraft,
  questions,
  submitDraft,
  parseState,
  validateDraft,
} from "../src/lib/learning";
const key = "coding-study-log:learning:v1";
async function fillAnswers(page: Page, prefix: string) {
  for (const q of questions)
    await page.locator(`#${q.id}`).fill(`${prefix}-${q.id}`);
}
async function submit(page: Page) {
  await page
    .getByRole("button", { name: "전체 답안 제출", exact: true })
    .click();
  await page.getByRole("button", { name: "제출 확정", exact: true }).click();
  await expect(page.locator("#stage-5 summary")).toHaveCount(1);
}
test("submission invariants: missing fields, unknown time, duplicates, immutable initial, invalid storage", () => {
  const draft = newDraft();
  expect(validateDraft(draft)).toContain("미작성");
  for (const q of questions) draft.answers[q.id] = "fictional";
  const first = submitDraft(emptyState, draft, "first", "2026-12-13T01:00:00Z");
  expect(first.records[0].minutes).toBeNull();
  expect(emptyState.records).toHaveLength(0);
  expect(() =>
    submitDraft(first, draft, "duplicate", "2026-12-13T02:00:00Z"),
  ).toThrow("이미");
  const retry = {
    ...draft,
    type: "retry" as const,
    answers: { ...draft.answers, write: "fictional retry" },
  };
  const next = submitDraft(first, retry, "retry", "2026-12-13T02:00:00Z");
  expect(next.records[0].attempts).toHaveLength(2);
  expect(next.records[0].attempts[0].answers.write).toBe("fictional");
  expect(parseState(JSON.stringify(next))).toEqual(next);
  expect(() => parseState("{")).toThrow();
  expect(() => parseState('{"version":2}')).toThrow();
  expect(validateDraft({ ...draft, minutes: "-1" })).toContain("시간");
  expect(validateDraft({ ...draft, date: "2026-02-30" })).toContain("날짜");
});
test("six-stage flow persists draft, submission, manual feedback, retry, archive and stats", async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/study");
  await expect(page.locator("#predict-1")).toBeVisible();
  await expect(page.getByText("참고 답안", { exact: true })).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("study.png") });
  await page
    .getByRole("button", { name: "전체 답안 제출", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "미작성 문제 5개" }),
  ).toBeVisible();
  await page
    .locator(".question-card")
    .filter({ has: page.locator("#predict-1") })
    .getByRole("button", { name: "힌트 1 보기" })
    .click();
  await expect(page.locator("#predict-1-hints li")).toHaveCount(1);
  await expect(page.locator("#predict-2-hints li")).toHaveCount(0);
  await fillAnswers(page, "fictional-initial");
  await page.getByLabel("실제 학습 시간 (분·선택)").fill("28");
  await page.getByRole("button", { name: "임시 저장", exact: true }).click();
  await page.reload();
  await expect(page.locator("#write")).toHaveValue("fictional-initial-write");
  await expect(page.getByText("참고 답안", { exact: true })).toHaveCount(0);
  await submit(page);
  await expect(page.getByText("참고 답안", { exact: true })).toHaveCount(5);
  // A mistakenly saved blank draft must not trap a submitted session.
  await page.getByRole("button", { name: "임시 저장", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "오답 재도전 시작" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "임시 답안 버리기" }).click();
  await page.getByRole("button", { name: "임시 답안 삭제 확정" }).click();
  await expect(
    page.getByRole("button", { name: "오답 재도전 시작" }),
  ).toBeEnabled();
  const form = page.locator("#stage-5 form").first();
  await form
    .getByRole("combobox", { name: "수동 평가", exact: true })
    .selectOption("incorrect");
  await form.getByLabel("수동 점수 / 100 (선택)").fill("40");
  await form.getByLabel("오답 원인").fill("가상 테스트: 초기화 누락");
  await form.getByLabel("수정한 답안").fill("가상 수정 답안");
  await form.getByRole("button", { name: "평가·오답 기록 저장" }).click();
  await page.getByRole("button", { name: "오답 재도전 시작" }).click();
  await expect(page.locator("#write")).toHaveValue("");
  await fillAnswers(page, "fictional-retry");
  await page
    .getByRole("button", { name: "전체 답안 제출", exact: true })
    .click();
  await page.getByRole("button", { name: "제출 확정", exact: true }).click();
  await expect(page.locator("#stage-5 summary")).toHaveCount(2);
  const stored = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)!),
    key,
  );
  expect(stored.records).toHaveLength(1);
  expect(stored.records[0].attempts[0].answers.write).toBe(
    "fictional-initial-write",
  );
  expect(stored.records[0].attempts[1].answers.write).toBe(
    "fictional-retry-write",
  );
  await page.goto("/mistakes");
  await expect(
    page.getByText("오답 원인: 가상 테스트: 초기화 누락"),
  ).toBeVisible();
  await page.getByRole("button", { name: "복습 완료 표시" }).click();
  await page.reload();
  await expect(page.getByText("복습 완료 ✓", { exact: true })).toBeVisible();
  await page.goto("/archive");
  await page
    .getByRole("textbox", { name: "기록 검색" })
    .fill("존재하지않는기록");
  await expect(
    page.getByText("조건에 맞는 학습 기록이 없어요.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("textbox", { name: "기록 검색" }).fill("반복문");
  await expect(page.locator("summary").first()).toContainText("2회 제출");
  await page.goto("/");
  await expect(page.locator(".stats strong").nth(1)).toHaveText("1 일");
  await expect(page.locator(".stats strong").nth(2)).toHaveText("28 분");
  await page.goto("/growth");
  await expect(page.getByText("누적 값 예측하기: 40/100")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
test("corrupted storage is reported and never overwritten", async ({
  page,
}) => {
  await page.goto("/study");
  await page.evaluate((k) => localStorage.setItem(k, "broken-data"), key);
  await page.reload();
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "덮어쓰지",
  );
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe(
    "broken-data",
  );
  await expect(
    page.getByRole("button", { name: "전체 답안 제출" }),
  ).toHaveCount(0);
});

test("storage write failure keeps typed answers and does not claim success", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === "coding-study-log:learning:v1")
        throw new DOMException("Full", "QuotaExceededError");
      return original.call(this, k, v);
    };
  });
  await page.goto("/study");
  await page.locator("#write").fill("fictional unsaved code");
  await page.getByRole("button", { name: "임시 저장", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "저장 공간이 부족" }),
  ).toBeVisible();
  await expect(page.locator("#write")).toHaveValue("fictional unsaved code");
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBeNull();
});

test("another tab cannot silently discard or overwrite unsaved draft", async ({
  page,
  context,
}) => {
  await page.goto("/study");
  await page.locator("#write").fill("fictional tab one");
  const other = await context.newPage();
  await other.goto("/study");
  await other.locator("#write").fill("fictional tab two");
  await other.getByRole("button", { name: "임시 저장", exact: true }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "입력 중인 답안은 유지",
  );
  await expect(page.locator("#write")).toHaveValue("fictional tab one");
  await page.getByRole("button", { name: "임시 저장", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "다른 탭에서" }),
  ).toBeVisible();
  const stored = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)!),
    key,
  );
  expect(stored.draft.answers.write).toBe("fictional tab two");
});
