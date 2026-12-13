import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("PostgreSQL: owner RLS, CAS conflicts, immutable answers, validation and deletion", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      `create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth, public to authenticated, anon; grant execute on function auth.uid() to authenticated, anon;`,
    );
    await db.exec(
      await readFile(
        new URL(
          "../supabase/migrations/20261213022717_learning_sync.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const alice = "11111111-1111-4111-8111-111111111111",
      bob = "22222222-2222-4222-8222-222222222222";
    await db.query("insert into auth.users values ($1),($2)", [alice, bob]);
    const qids = ["predict-1", "predict-2", "write", "review", "interview"];
    const answers = Object.fromEntries(
      qids.map((q) => [q, "fictional answer"]),
    );
    const evaluations = Object.fromEntries(
      qids.map((q) => [
        q,
        {
          outcome: "pending",
          feedback: "",
          reason: "",
          corrected: "",
          score: null,
          resolved: false,
        },
      ]),
    );
    const initial = {
      version: 1,
      revision: 0,
      draft: null,
      records: [
        {
          id: "record-1",
          lessonId: "python-loops-v1",
          date: "2026-12-13",
          minutes: null,
          notes: "fictional",
          attempts: [
            {
              id: "attempt-1",
              type: "initial",
              createdAt: "2026-12-13T01:00:00Z",
              answers,
              evaluations,
            },
          ],
        },
      ],
    };
    const save = async (revision, doc) =>
      (
        await db.query(
          "select public.save_learning_state($1,$2::jsonb) as document",
          [revision, JSON.stringify(doc)],
        )
      ).rows[0].document;
    const asUser = async (id) => {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
        id,
      ]);
      await db.exec("set role authenticated");
    };
    await asUser(alice);
    const first = await save(0, initial);
    assert.equal(first.revision, 1);
    await assert.rejects(save(0, initial), /another device/);
    await asUser(bob);
    assert.equal(
      (await db.query("select * from public.learning_states")).rows.length,
      0,
    );
    await assert.rejects(
      db.query(
        "insert into public.learning_states(user_id,revision,document) values($1,1,$2)",
        [alice, JSON.stringify(first)],
      ),
      /row-level security/,
    );
    assert.equal(
      (
        await db.query(
          "update public.learning_states set revision=revision+1 where user_id=$1 returning *",
          [alice],
        )
      ).rows.length,
      0,
    );
    const bobState = await save(0, {
      version: 1,
      revision: 0,
      draft: null,
      records: [],
    });
    assert.equal(bobState.revision, 1);
    await asUser(alice);
    const mutated = structuredClone(first);
    mutated.records[0].attempts[0].answers.write = "changed original";
    await assert.rejects(save(1, mutated), /immutable/);
    const invalid = structuredClone(first);
    invalid.records[0].attempts[0].evaluations.write.score = 200;
    await assert.rejects(save(1, invalid), /score/);
    const retry = structuredClone(first);
    retry.records[0].attempts.push({
      ...structuredClone(retry.records[0].attempts[0]),
      id: "attempt-2",
      type: "retry",
    });
    const second = await save(1, retry);
    assert.equal(second.records[0].attempts.length, 2);
    await assert.rejects(save(1, first), /another device/);
    const removeAttempt = structuredClone(second);
    removeAttempt.records[0].attempts.pop();
    await assert.rejects(save(2, removeAttempt), /immutable/);
    const deleted = await save(2, { ...second, records: [] });
    assert.equal(deleted.records.length, 0);
    await assert.rejects(
      db.exec("delete from public.learning_states"),
      /permission denied/,
    );
    await db.exec("reset role; set role anon");
    await assert.rejects(
      db.exec("select * from public.learning_states"),
      /permission denied/,
    );
    await assert.rejects(save(0, initial), /permission denied/);
  } finally {
    await db.close();
  }
});
