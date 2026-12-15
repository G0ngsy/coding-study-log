import { test, expect } from "@playwright/test";
import {
  defaultLesson,
  today,
  emptyState,
  addMaterials,
  newDraft,
  submitDraft,
  removeMaterial,
  parseState,
} from "../src/lib/learning";
import { parseMaterialImport } from "../src/lib/material-schema";

function batch() {
  const { id, ...content } = defaultLesson;
  void id;
  const tomorrow = new Date(`${today()}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  return {
    format: "coding-study-log/v1",
    lessons: [
      {
        ...content,
        date: today(),
        title: "가상 오늘의 반복문",
        conceptNotes: "가상 개념 설명: 누적 계산",
      },
      {
        ...content,
        date: tomorrow.toISOString().slice(0, 10),
        title: "가상 내일의 복습",
      },
    ],
  };
}

test("import validation is atomic, scheduled identities and original answers survive retries", () => {
  const input = batch();
  const parsed = parseMaterialImport(
    "```json\n" + JSON.stringify(input) + "\n```",
  );
  let n = 0;
  const state = addMaterials(emptyState, parsed, () => String(++n));
  expect(state.lessons).toHaveLength(2);
  expect(emptyState.lessons).toBeUndefined();
  expect(() => addMaterials(state, parsed, () => "duplicate")).toThrow(
    "이미 등록",
  );
  const invalid = structuredClone(input);
  invalid.lessons[1].questions = invalid.lessons[1].questions.slice(1);
  expect(() => parseMaterialImport(JSON.stringify(invalid))).toThrow();
  const draft = newDraft(state.lessons![0].id, today());
  for (const q of defaultLesson.questions)
    draft.answers[q.id] = "fictional original";
  const submitted = submitDraft(state, draft, "one", new Date().toISOString());
  const retry = submitDraft(
    submitted,
    {
      ...draft,
      type: "retry",
      answers: { ...draft.answers, write: "fictional retry" },
    },
    "two",
    new Date().toISOString(),
  );
  expect(retry.records[0].attempts[0].answers.write).toBe("fictional original");
  expect(() => removeMaterial(retry, state.lessons![0].id)).toThrow();
  expect(parseState(JSON.stringify(retry))).toEqual(retry);
});

test("batch registration, Korea date selection, six stages, draft restore and material archive", async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/materials");
  await page
    .getByLabel("학습 자료 JSON", { exact: true })
    .fill(JSON.stringify(batch()));
  await page
    .getByRole("button", { name: "미리보기 확인", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "3. 2일 학습 미리보기" }),
  ).toBeVisible();
  const register = page.getByRole("button", {
    name: "학습 자료 일괄 등록",
    exact: true,
  });
  await expect(register).toBeDisabled();
  await page.getByRole("checkbox").check();
  await register.click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "2일의 학습 자료를 등록했습니다." }),
  ).toBeVisible();
  await page
    .getByLabel("학습 자료 JSON", { exact: true })
    .fill(JSON.stringify(batch()));
  await page
    .getByRole("button", { name: "미리보기 확인", exact: true })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "이미 등록" }),
  ).toContainText("이미 등록");
  await page.goto("/");
  const card = page.getByRole("region", { name: "오늘의 학습" });
  await expect(card).toContainText("가상 오늘의 반복문");
  await expect(card).not.toContainText("가상 내일의 복습");
  await card.getByRole("link").click();
  await expect(
    page.getByRole("heading", { name: "가상 오늘의 반복문", exact: true }),
  ).toBeVisible();
  await expect(page.locator("#stage-1")).toContainText("가상 개념 설명");
  for (let i = 1; i <= 6; i++)
    await expect(page.locator(`#stage-${i}`)).toBeVisible();
  await expect(page.getByText("참고 답안", { exact: true })).toHaveCount(0);
  for (const q of defaultLesson.questions)
    await page.locator(`#${q.id}`).fill("fictional imported " + q.id);
  await page.getByRole("button", { name: "임시 저장", exact: true }).click();
  await page.reload();
  await expect(page.locator("#write")).toHaveValue("fictional imported write");
  await page
    .getByRole("button", { name: "전체 답안 제출", exact: true })
    .click();
  await page.getByRole("button", { name: "제출 확정", exact: true }).click();
  await expect(page.getByText("참고 답안", { exact: true })).toHaveCount(5);
  await page.goto("/archive");
  await expect(
    page.locator("summary").filter({ hasText: "가상 오늘의 반복문" }),
  ).toBeVisible();
  await page.goto("/materials");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("materials.png"),
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
