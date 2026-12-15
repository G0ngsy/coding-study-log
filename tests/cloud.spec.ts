import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import {
  emptyState,
  defaultLesson,
  today,
  newDraft,
  questions,
  type LearningState,
} from "../src/lib/learning";
const key = "coding-study-log:learning:v1";
const alice = "11111111-1111-4111-8111-111111111111",
  bob = "22222222-2222-4222-8222-222222222222";
function backend() {
  const records = new Map<string, LearningState>();
  let failSave = false;
  const users = new Map([
    [
      alice,
      {
        id: alice,
        email: "alice@example.test",
        aud: "authenticated",
        role: "authenticated",
      },
    ],
    [
      bob,
      {
        id: bob,
        email: "bob@example.test",
        aud: "authenticated",
        role: "authenticated",
      },
    ],
  ]);
  const token = (id: string) =>
    `${Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url")}.${Buffer.from(JSON.stringify({ sub: id, exp: Math.floor(Date.now() / 1000) + 3600, aud: "authenticated", role: "authenticated" })).toString("base64url")}.fake`;
  async function install(context: BrowserContext) {
    await context.route(
      "https://learning-test.supabase.co/**",
      async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        const data = request.postDataJSON();
        const bearer = request
          .headers()
          ["authorization"]?.replace("Bearer ", "");
        let id: string | undefined;
        for (const uid of users.keys()) if (bearer === token(uid)) id = uid;
        // Token expiry second can tick; decode the fake fixture's subject.
        if (!id && bearer?.includes(".")) {
          try {
            id = JSON.parse(
              Buffer.from(bearer.split(".")[1], "base64url").toString(),
            ).sub;
          } catch {
            /* anonymous */
          }
        }
        const respond = (status: number, body: unknown) =>
          route.fulfill({
            status,
            contentType: "application/json",
            body: JSON.stringify(body),
          });
        if (request.method() === "OPTIONS")
          return route.fulfill({
            status: 204,
            headers: {
              "access-control-allow-origin": "*",
              "access-control-allow-headers": "*",
              "access-control-allow-methods": "*",
            },
          });
        if (url.pathname === "/auth/v1/token") {
          if (data.password !== "Fictional-password-1!")
            return respond(400, { message: "Invalid login credentials" });
          const user =
            data.email === "alice@example.test"
              ? users.get(alice)
              : users.get(bob);
          return respond(200, {
            access_token: token(user!.id),
            refresh_token: "fake-refresh",
            token_type: "bearer",
            expires_in: 3600,
            expires_at: Math.floor(Date.now() / 1000) + 3600,
            user,
          });
        }
        if (url.pathname === "/auth/v1/signup")
          return respond(200, { user: users.get(alice), session: null });
        if (url.pathname === "/auth/v1/logout") return respond(200, {});
        if (url.pathname === "/auth/v1/user")
          return respond(
            id ? 200 : 401,
            id ? users.get(id) : { message: "not logged in" },
          );
        if (!id || !users.has(id))
          return respond(401, { message: "not logged in" });
        if (url.pathname === "/rest/v1/learning_states")
          return respond(
            200,
            records.has(id) ? [{ document: records.get(id) }] : [],
          );
        if (url.pathname === "/rest/v1/rpc/save_learning_state") {
          if (failSave)
            return respond(503, {
              code: "network",
              message: "fictional outage",
            });
          const old = records.get(id) ?? emptyState;
          if (data.expected_revision !== old.revision)
            return respond(409, { code: "40001", message: "conflict" });
          const next = { ...data.next_document, revision: old.revision + 1 };
          records.set(id, next);
          return respond(200, next);
        }
        return respond(404, { message: "unhandled mock route" });
      },
    );
  }
  return {
    install,
    records,
    setFailure: (value: boolean) => {
      failSave = value;
    },
  };
}
async function login(page: Page, email = "alice@example.test") {
  await page.goto("/study");
  await page.getByLabel("이메일", { exact: true }).fill(email);
  await page
    .getByLabel("비밀번호", { exact: true })
    .fill("Fictional-password-1!");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page.locator("#write")).toBeVisible();
}
test("login, cross-device drafts, owner isolation, logout, conflict and offline save recovery", async ({
  browser,
  context,
  page,
}) => {
  const mock = backend();
  await mock.install(context);
  await page.goto("/study");
  await expect(
    page.getByRole("heading", { name: "학습 공간에 로그인" }),
  ).toBeVisible();
  await expect(page.locator("#write")).toHaveCount(0);
  await login(page);
  await page.locator("#write").fill("fictional device A draft");
  await page.getByRole("button", { name: "임시 저장", exact: true }).click();
  await expect(
    page.getByText("서버에 저장했습니다. 다른 기기에서도 이어갈 수 있어요."),
  ).toBeVisible();
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBeNull();
  const second = await browser.newContext();
  await mock.install(second);
  const device = await second.newPage();
  await login(device);
  await expect(device.locator("#write")).toHaveValue(
    "fictional device A draft",
  );
  await device.locator("#write").fill("fictional device B draft");
  await device.getByRole("button", { name: "임시 저장", exact: true }).click();
  await expect.poll(() => mock.records.get(alice)?.revision).toBe(2);
  await page.locator("#write").fill("fictional stale input");
  await page.getByRole("button", { name: "임시 저장", exact: true }).click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "다른 기기에서 기록이 변경됐습니다" })
      .first(),
  ).toBeVisible();
  await expect(page.locator("#write")).toHaveValue("fictional stale input");
  expect(mock.records.get(alice)?.draft?.answers.write).toBe(
    "fictional device B draft",
  );
  await device.locator("#write").fill("fictional offline draft");
  mock.setFailure(true);
  await device.getByRole("button", { name: "임시 저장", exact: true }).click();
  await expect(
    device
      .getByRole("status")
      .filter({ hasText: "서버에 저장하지 못했습니다" })
      .first(),
  ).toBeVisible();
  await expect(device.locator("#write")).toHaveValue("fictional offline draft");
  mock.setFailure(false);
  await device.getByRole("button", { name: "임시 저장", exact: true }).click();
  await expect.poll(() => mock.records.get(alice)?.revision).toBe(3);
  await device.getByRole("button", { name: "로그아웃", exact: true }).click();
  await expect(
    device.getByRole("heading", { name: "학습 공간에 로그인" }),
  ).toBeVisible();
  await login(device, "bob@example.test");
  await expect(device.locator("#write")).toHaveValue("");
  await device.getByRole("button", { name: "로그아웃", exact: true }).click();
  await login(device);
  await expect(device.locator("#write")).toHaveValue("fictional offline draft");
  await second.close();
});
test("local migration requires explicit confirmation and keeps original backup", async ({
  context,
  page,
}) => {
  const mock = backend();
  await mock.install(context);
  await page.goto("/study");
  const draft = newDraft();
  draft.answers.write = "fictional local backup";
  await page.evaluate(
    ({ key, state }) => localStorage.setItem(key, JSON.stringify(state)),
    { key, state: { ...emptyState, draft } },
  );
  await login(page);
  expect(mock.records.has(alice)).toBe(false);
  await page
    .getByRole("button", { name: "로컬 기록 가져오기", exact: true })
    .click();
  expect(mock.records.has(alice)).toBe(false);
  await page.getByRole("button", { name: "가져오기 확정" }).click();
  await expect
    .poll(() => mock.records.get(alice)?.draft?.answers.write)
    .toBe("fictional local backup");
  await expect(page.locator("#write")).toHaveValue("fictional local backup");
  expect(
    await page.evaluate(
      (k) => JSON.parse(localStorage.getItem(k)!).draft.answers.write,
      key,
    ),
  ).toBe("fictional local backup");
});

test("submitted answers, feedback and retry history survive a separate device login", async ({
  browser,
  context,
  page,
}) => {
  const mock = backend();
  await mock.install(context);
  await login(page);
  for (const q of questions)
    await page.locator(`#${q.id}`).fill(`fictional initial ${q.id}`);
  await page
    .getByRole("button", { name: "전체 답안 제출", exact: true })
    .click();
  await page.getByRole("button", { name: "제출 확정", exact: true }).click();
  await expect(page.locator("#stage-5 summary")).toHaveCount(1);
  const form = page.locator("#stage-5 form").first();
  await form
    .getByRole("combobox", { name: "수동 평가", exact: true })
    .selectOption("incorrect");
  await form.getByLabel("오답 원인").fill("fictional cause");
  await form.getByRole("button", { name: "평가·오답 기록 저장" }).click();
  await expect
    .poll(
      () =>
        mock.records.get(alice)?.records[0]?.attempts[0]?.evaluations[
          "predict-1"
        ].reason,
    )
    .toBe("fictional cause");
  await page.getByRole("button", { name: "오답 재도전 시작" }).click();
  for (const q of questions)
    await page.locator(`#${q.id}`).fill(`fictional retry ${q.id}`);
  await page
    .getByRole("button", { name: "전체 답안 제출", exact: true })
    .click();
  await page.getByRole("button", { name: "제출 확정", exact: true }).click();
  await expect(page.locator("#stage-5 summary")).toHaveCount(2);
  const other = await browser.newContext();
  await mock.install(other);
  const device = await other.newPage();
  await login(device);
  await expect(device.locator("#stage-5 summary")).toHaveCount(2);
  expect(mock.records.get(alice)?.records[0].attempts[0].answers.write).toBe(
    "fictional initial write",
  );
  await device.goto("/mistakes");
  await expect(device.getByText("오답 원인: fictional cause")).toBeVisible();
  await other.close();
});

test("guest can import, restore and submit without server writes; login migration is explicit", async ({
  page,
  context,
  browser,
}) => {
  const mock = backend();
  await mock.install(context);
  let serverWrites = 0;
  page.on("request", (req) => {
    if (req.url().includes("/rest/v1/") && req.method() === "POST")
      serverWrites++;
  });
  await page.goto("/materials");
  await page
    .getByRole("button", { name: "로그인 없이 시작하기", exact: true })
    .click();
  await expect(
    page.getByText("로그인 없이 이용 중 · 이 브라우저에 저장"),
  ).toBeVisible();
  const { id: ignored, ...content } = defaultLesson;
  void ignored;
  await page
    .getByLabel("학습 자료 JSON", { exact: true })
    .fill(
      JSON.stringify({
        format: "coding-study-log/v1",
        lessons: [
          { ...content, date: today(), title: "Fictional guest lesson" },
        ],
      }),
    );
  await page
    .getByRole("button", { name: "미리보기 확인", exact: true })
    .click();
  await page.getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "학습 자료 일괄 등록", exact: true })
    .click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "1일의 학습 자료를 등록했습니다." }),
  ).toBeVisible();
  await page.goto("/");
  await page
    .getByRole("region", { name: "오늘의 학습" })
    .getByRole("link")
    .click();
  for (const q of questions)
    await page.locator(`#${q.id}`).fill("fictional guest " + q.id);
  await page.getByRole("button", { name: "임시 저장", exact: true }).click();
  await page.reload();
  await expect(page.locator("#write")).toHaveValue("fictional guest write");
  await page
    .getByRole("button", { name: "전체 답안 제출", exact: true })
    .click();
  await page.getByRole("button", { name: "제출 확정", exact: true }).click();
  await expect(page.locator("#stage-5 summary")).toHaveCount(1);
  expect(serverWrites).toBe(0);
  expect(mock.records.size).toBe(0);
  const other = await browser.newContext();
  await mock.install(other);
  const device = await other.newPage();
  await device.goto("/materials");
  await device
    .getByRole("button", { name: "로그인 없이 시작하기", exact: true })
    .click();
  await expect(device.getByText("Fictional guest lesson")).toHaveCount(0);
  await other.close();
  await page
    .getByRole("button", { name: "계정으로 로그인", exact: true })
    .click();
  await login(page);
  await expect(page.locator("#stage-5 summary")).toHaveCount(0);
  expect(mock.records.size).toBe(0);
  await page
    .getByRole("button", { name: "로컬 기록 가져오기", exact: true })
    .click();
  expect(mock.records.size).toBe(0);
  await page
    .getByRole("button", { name: "가져오기 확정", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Fictional guest lesson", exact: true }),
  ).toBeVisible();
  await expect(page.locator("#stage-5 summary")).toHaveCount(1);
  expect(mock.records.get(alice)?.lessons?.[0].title).toBe(
    "Fictional guest lesson",
  );
  await page.getByRole("button", { name: "로그아웃", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "학습 공간에 로그인" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "로그인 없이 시작하기", exact: true })
    .click();
  await expect(page.locator("#stage-5 summary")).toHaveCount(1);
});
