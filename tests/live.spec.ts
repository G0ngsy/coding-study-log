import { test, expect, type Page } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { questions, defaultLesson, today } from "../src/lib/learning";
type Fixture = { id: string; email: string; password: string };
const fixturePath = ".env.live-fixtures.local";
const available = existsSync(fixturePath) && existsSync(".env.local");
const fixtures: Fixture[] = available
  ? JSON.parse(readFileSync(fixturePath, "utf8"))
  : [];
test.skip(
  !available,
  "Requires explicitly provisioned disposable live-test accounts.",
);
async function login(page: Page, user: Fixture) {
  await page.goto("/study");
  await page.getByLabel("이메일", { exact: true }).fill(user.email);
  await page.getByLabel("비밀번호", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page.locator("#write")).toBeVisible({ timeout: 20000 });
}
async function fill(page: Page, prefix: string) {
  for (const q of questions)
    await page.locator(`#${q.id}`).fill(`${prefix} ${q.id}`);
}
async function submit(page: Page) {
  await page
    .getByRole("button", { name: "전체 답안 제출", exact: true })
    .click();
  await page.getByRole("button", { name: "제출 확정", exact: true }).click();
}

test("live Supabase: password login, two-device persistence, feedback, immutable retry and RLS", async ({
  browser,
  page,
}) => {
  const [alice, bob] = fixtures;
  expect(fixtures).toHaveLength(2);
  const env = Object.fromEntries(
    readFileSync(".env.local", "utf8")
      .split(/\r?\n/)
      .filter((l) => l.includes("="))
      .map((l) => {
        const n = l.indexOf("=");
        return [l.slice(0, n), l.slice(n + 1)];
      }),
  );
  const client = () =>
    createClient(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
  const anonymous = client();
  const anonResult = await anonymous.from("learning_states").select("user_id");
  expect(anonResult.error?.code).toBe("42501");
  await login(page, alice);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await fill(page, "fictional live initial");
  await page.getByRole("button", { name: "임시 저장", exact: true }).click();
  await expect(
    page.getByText("서버에 저장했습니다. 다른 기기에서도 이어갈 수 있어요."),
  ).toBeVisible({ timeout: 20000 });
  const other = await browser.newContext();
  const device = await other.newPage();
  await login(device, alice);
  await expect(device.locator("#write")).toHaveValue(
    "fictional live initial write",
  );
  await submit(device);
  await expect(device.locator("#stage-5 summary")).toHaveCount(1, {
    timeout: 20000,
  });
  const form = device.locator("#stage-5 form").first();
  await form
    .getByRole("combobox", { name: "수동 평가", exact: true })
    .selectOption("incorrect");
  await form.getByLabel("오답 원인").fill("fictional live reason");
  await form.getByRole("button", { name: "평가·오답 기록 저장" }).click();
  await expect(
    device.getByText("서버에 저장했습니다. 다른 기기에서도 이어갈 수 있어요."),
  ).toBeVisible({ timeout: 20000 });
  await device.getByRole("button", { name: "오답 재도전 시작" }).click();
  await expect(device.locator("#write")).toHaveValue("");
  await fill(device, "fictional live retry");
  await submit(device);
  await expect(device.locator("#stage-5 summary")).toHaveCount(2, {
    timeout: 20000,
  });
  await page.reload();
  await expect(page.locator("#stage-5 summary")).toHaveCount(2, {
    timeout: 20000,
  });
  await page.goto("/mistakes");
  await expect(
    page.getByText("오답 원인: fictional live reason"),
  ).toBeVisible();
  const owner = client(),
    outsider = client();
  expect(
    (
      await owner.auth.signInWithPassword({
        email: alice.email,
        password: alice.password,
      })
    ).error,
  ).toBeNull();
  expect(
    (
      await outsider.auth.signInWithPassword({
        email: bob.email,
        password: bob.password,
      })
    ).error,
  ).toBeNull();
  const { data: own, error } = await owner
    .from("learning_states")
    .select("document")
    .eq("user_id", alice.id)
    .single();
  expect(error).toBeNull();
  if (!own) throw new Error("The test owner has no saved record.");
  expect(own.document.records[0].attempts[0].answers.write).toBe(
    "fictional live initial write",
  );
  expect(own.document.records[0].attempts[1].answers.write).toBe(
    "fictional live retry write",
  );
  const foreign = await outsider
    .from("learning_states")
    .select("user_id")
    .eq("user_id", alice.id);
  expect(foreign.error).toBeNull();
  expect(foreign.data).toEqual([]);
  const conflict = await owner.rpc("save_learning_state", {
    expected_revision: 0,
    next_document: own.document,
  });
  expect(conflict.error?.code).toBe("40001");
  const modified = structuredClone(own.document);
  modified.records[0].attempts[0].answers.write = "illegal original edit";
  const immutable = await owner.rpc("save_learning_state", {
    expected_revision: own.document.revision,
    next_document: modified,
  });
  expect(immutable.error?.code).toBe("22023");
  await device.goto("/materials");
  const { id: ignored, ...content } = defaultLesson;
  void ignored;
  await device
    .getByLabel("학습 자료 JSON", { exact: true })
    .fill(
      JSON.stringify({
        format: "coding-study-log/v1",
        lessons: [
          {
            ...content,
            date: today(),
            title: "Fictional live imported lesson",
          },
        ],
      }),
    );
  await device
    .getByRole("button", { name: "미리보기 확인", exact: true })
    .click();
  await device.getByRole("checkbox").check();
  await device
    .getByRole("button", { name: "학습 자료 일괄 등록", exact: true })
    .click();
  await expect(
    device
      .getByRole("status")
      .filter({ hasText: "1일의 학습 자료를 등록했습니다." }),
  ).toBeVisible({ timeout: 20000 });
  await page.goto("/");
  const todayCard = page.getByRole("region", { name: "오늘의 학습" });
  await expect(todayCard).toContainText("Fictional live imported lesson", {
    timeout: 20000,
  });
  await todayCard.getByRole("link").click();
  await fill(page, "fictional imported live");
  await page.getByRole("button", { name: "임시 저장", exact: true }).click();
  await expect(
    page.getByText("서버에 저장했습니다. 다른 기기에서도 이어갈 수 있어요."),
  ).toBeVisible({ timeout: 20000 });
  await device.goto("/study");
  await expect(
    device.getByRole("heading", {
      name: "Fictional live imported lesson",
      exact: true,
    }),
  ).toBeVisible({ timeout: 20000 });
  await expect(device.locator("#write")).toHaveValue(
    "fictional imported live write",
  );
  await submit(device);
  await expect(device.locator("#stage-5 summary")).toHaveCount(1, {
    timeout: 20000,
  });
  await page.goto("/archive");
  await expect(
    page
      .locator("summary")
      .filter({ hasText: "Fictional live imported lesson" }),
  ).toBeVisible({ timeout: 20000 });
  await device.getByRole("button", { name: "로그아웃", exact: true }).click();
  await expect(
    device.getByRole("heading", { name: "학습 공간에 로그인" }),
  ).toBeVisible();
  await login(device, bob);
  await expect(device.locator("#write")).toHaveValue("");
  await expect(device.locator("#stage-5 summary")).toHaveCount(0);
  await owner.auth.signOut();
  await outsider.auth.signOut();
  await other.close();
});
