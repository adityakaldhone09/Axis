import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
let db: PGlite;
const userA = "11111111-1111-1111-1111-111111111111";
const userB = "22222222-2222-2222-2222-222222222222";
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
    grant usage on schema auth to authenticated;
    insert into auth.users values ('${userA}','a@example.com',now()), ('${userB}','b@example.com',now());
    create table public.profiles(id uuid primary key references auth.users(id) on delete cascade);
  `);
  for (const table of ["habits","habit_logs","habit_reminders","weekly_reviews","tasks","task_categories","task_subtasks","task_reminders","task_deadline_history","user_settings"]) {
    await db.exec(`create table public.${table}(id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade);`);
  }
  for (const file of ["004_account_access_codes.sql", "005_read_model_versions.sql"]) {
    await db.exec(await readFile(new URL(`../../../../supabase/migrations/${file}`, import.meta.url), "utf8"));
  }
}, 30000);
afterAll(async () => { await db?.close(); });
describe("PostgreSQL security and invalidation", () => {
  it("reserves exactly five attempts, including concurrent requests, then unlocks after the window", async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => db.query<{ allowed: boolean }>("select public.consume_account_code_attempt('test',5) as allowed")));
    expect(results.filter(r => r.rows[0].allowed)).toHaveLength(5);
    await db.exec("update public.account_code_attempts set window_start = now() - interval '16 minutes' where bucket = 'test'");
    expect((await db.query<{ allowed: boolean }>("select public.consume_account_code_attempt('test',5) as allowed")).rows[0].allowed).toBe(true);
  });
  it("denies browsers encrypted records, challenges and verification functions", async () => {
    await db.exec("set role authenticated");
    try {
      for (const table of ["account_access_codes", "account_code_attempts", "account_code_challenges", "account_code_audit"]) {
        await expect(db.query(`select * from public.${table}`)).rejects.toThrow(/permission denied/);
      }
      await expect(db.query("select * from public.lookup_account_code('a@example.com')")).rejects.toThrow(/permission denied/);
      await expect(db.query("select public.consume_account_code_attempt('test',5)")).rejects.toThrow(/permission denied/);
    } finally { await db.exec("reset role"); }
  });
  it("invalidates only the owner and resource in the mutation transaction", async () => {
    const versions = async () => (await db.query<{ user_id: string; resource: string; version: string }>("select * from public.read_model_versions order by user_id,resource")).rows;
    const before = await versions();
    await db.exec(`insert into public.habit_logs(user_id) values('${userA}')`);
    const after = await versions();
    for (let i = 0; i < before.length; i++) {
      if (before[i].user_id === userA && before[i].resource === "workspace") expect(after[i].version).not.toBe(before[i].version);
      else expect(after[i].version).toBe(before[i].version);
    }
    await db.exec(`begin; insert into public.habit_logs(user_id) values('${userA}'); rollback;`);
    expect(await versions()).toEqual(after);
  });
  it("keeps account-code lookup and one-time challenges server-only and removable", async () => {
    await db.exec(`insert into public.account_access_codes(user_id,encrypted_code) values('${userA}','sealed');`);
    expect((await db.query("select * from public.lookup_account_code('A@example.com')")).rows).toHaveLength(1);
    const challenge = await db.query<{ id: string }>(`insert into public.account_code_challenges(user_id,code_version) select user_id,version from public.account_access_codes where user_id='${userA}' returning id`);
    const consumed = await Promise.all([1,2].map(() => db.query("delete from public.account_code_challenges where id=$1 returning id", [challenge.rows[0].id])));
    expect(consumed.reduce((n, result) => n + result.rows.length, 0)).toBe(1);
    await db.exec(`delete from public.account_access_codes where user_id='${userA}'`);
    expect((await db.query("select * from public.lookup_account_code('a@example.com')")).rows).toHaveLength(0);
  });
  it("rotates code versions and audit records atomically", async () => {
    await db.query("select public.write_account_code($1,'v1:sealed')", [userA]);
    const first = (await db.query<{ version: string }>("select version from public.account_access_codes where user_id=$1", [userA])).rows[0];
    await db.query("select public.write_account_code($1,'v1:rotated')", [userA]);
    const second = (await db.query<{ version: string }>("select version from public.account_access_codes where user_id=$1", [userA])).rows[0];
    expect(second.version).not.toBe(first.version);
    await db.query("select public.write_account_code($1,null)", [userA]);
    expect((await db.query("select * from public.account_access_codes where user_id=$1", [userA])).rows).toHaveLength(0);
    expect((await db.query("select * from public.account_code_audit where user_id=$1", [userA])).rows).toHaveLength(3);
  });
  it("limits version reads to the authenticated user", async () => {
    await db.exec(`select set_config('test.uid','${userA}',false); set role authenticated;`);
    try {
      const result = await db.query<{ user_id: string }>("select * from public.read_model_versions");
      expect(result.rows).toHaveLength(2);
      expect(result.rows.every(row => row.user_id === userA)).toBe(true);
    } finally { await db.exec("reset role"); }
  });
  it("allows account deletion without resurrecting cache versions", async () => {
    await db.exec(`insert into public.tasks(user_id) values('${userB}'); delete from auth.users where id='${userB}'`);
    expect((await db.query("select * from public.read_model_versions where user_id=$1", [userB])).rows).toHaveLength(0);
  });
});
