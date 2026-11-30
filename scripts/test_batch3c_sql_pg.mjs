import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const ROOT = process.cwd();
const SCHEMA_SQL_PATH = path.join(ROOT, 'supabase_schema.sql');
const TEACHER_SQL_PATH = path.join(ROOT, 'supabase_teacher_accounts.sql');

async function callRpc(db, role, fnSql, params = []) {
  await db.exec('BEGIN;');
  try {
    await db.exec(`SET LOCAL ROLE ${role};`);
    const res = await db.query(fnSql, params);
    await db.exec('COMMIT;');
    return res.rows?.[0] ? Object.values(res.rows[0])[0] : null;
  } catch (err) {
    try {
      await db.exec('ROLLBACK;');
    } catch {}
    throw err;
  }
}

async function run() {
  console.log('=== Batch 3C Real PostgreSQL (PGlite + pgcrypto) Wardrobe & Anti-Cheat Audit ===');
  const schemaSql = fs.readFileSync(SCHEMA_SQL_PATH, 'utf8');
  const teacherSql = fs.readFileSync(TEACHER_SQL_PATH, 'utf8');

  const db = new PGlite({ extensions: { pgcrypto } });

  await db.exec(`
    CREATE SCHEMA IF NOT EXISTS extensions;
    CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        CREATE ROLE anon NOLOGIN;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        CREATE ROLE authenticated NOLOGIN;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
        CREATE ROLE service_role NOLOGIN;
      END IF;
    END $$;
    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
    GRANT USAGE ON SCHEMA extensions TO anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated, service_role;

    CREATE TABLE IF NOT EXISTS public.student_profiles (
      student_id text primary key,
      grade text not null,
      class text not null,
      seat text not null,
      nickname text not null,
      coins integer default 0,
      quest_points integer default 0,
      semester_id text default '115-1',
      semester_history jsonb default '[]'::jsonb,
      inventory jsonb default '[]'::jsonb,
      daily_quest jsonb default '{}'::jsonb,
      updated_at timestamp with time zone default timezone('utc'::text, now())
    );
    ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Allow all read on student_profiles" ON public.student_profiles FOR SELECT USING (true);
  `);

  await db.exec(schemaSql);
  await db.exec(teacherSql);

  // 1. Seed a student profile with 12 apples (mixed stacked + unstacked) and 1 milk
  await db.query(
    `INSERT INTO public.student_profiles (student_id, grade, class, seat, nickname, coins, quest_points, inventory, daily_quest)
     VALUES ('040105', '04', '01', '05', '小雲豹', 150, 20, $1::jsonb, '{}'::jsonb)`,
    [JSON.stringify([
      { id: 'apple_item', count: 6 },
      { id: 'apple_item' },
      { id: 'apple_item', count: 5 },
      { id: 'milk_item' }
    ])]
  );

  // 2. Trying to commit a locked item (hair_punk = index 4) before unlocking must fail
  const lockedCommit = await callRpc(
    db,
    'anon',
    'SELECT public.wutai_commit_daily_outfit($1, $2);',
    ['040105', '014000']
  );
  assert.equal(lockedCommit?.ok, false);
  assert.equal(lockedCommit?.error, 'part_locked', 'Cannot commit locked hair_punk');

  // 3. Trying to unlock hair_buns (needs 8 bananas + 2 milk) must fail with insufficient_items
  const failUnlock = await callRpc(
    db,
    'anon',
    'SELECT public.wutai_unlock_avatar_part($1, $2, $3);',
    ['040105', 'hair', 'hair_buns']
  );
  assert.equal(failUnlock?.ok, false);
  assert.equal(failUnlock?.error, 'insufficient_items');

  // 4. Unlock hair_punk (needs 10 apples) -> succeeds, consumes 10 apples, leaves 2 apples + 1 milk
  const okUnlock = await callRpc(
    db,
    'anon',
    'SELECT public.wutai_unlock_avatar_part($1, $2, $3);',
    ['040105', 'hair', 'hair_punk']
  );
  assert.equal(okUnlock?.ok, true);
  assert.equal(okUnlock?.alreadyUnlocked, false);
  assert.ok(okUnlock?.wardrobe?.unlocked?.includes('hair_punk'), 'hair_punk must be added to unlocked');
  const remApples = (okUnlock?.inventory || [])
    .filter((it) => it.id === 'apple_item')
    .reduce((acc, it) => acc + (Number(it.count) || 1), 0);
  assert.equal(remApples, 2, 'Should leave exactly 2 apples after consuming 10 from 12');

  // 5. Re-unlocking hair_punk must be idempotent and NOT consume remaining 2 apples
  const dupUnlock = await callRpc(
    db,
    'anon',
    'SELECT public.wutai_unlock_avatar_part($1, $2, $3);',
    ['040105', 'hair', 'hair_punk']
  );
  assert.equal(dupUnlock?.ok, true);
  assert.equal(dupUnlock?.alreadyUnlocked, true);
  const remApplesAfterDup = (dupUnlock?.inventory || [])
    .filter((it) => it.id === 'apple_item')
    .reduce((acc, it) => acc + (Number(it.count) || 1), 0);
  assert.equal(remApplesAfterDup, 2, 'Duplicate unlock must not double-consume apples');

  // 6. Commit today's outfit wearing unlocked hair_punk ('014000') -> succeeds
  const okCommit = await callRpc(
    db,
    'anon',
    'SELECT public.wutai_commit_daily_outfit($1, $2);',
    ['040105', '014000']
  );
  assert.equal(okCommit?.ok, true);
  assert.equal(okCommit?.committedCode, '014000');
  assert.match(okCommit?.lastCommitDate || '', /^\d{4}-\d{2}-\d{2}$/);

  // 7. Second commit on the same Taipei day must be rejected
  const secondCommit = await callRpc(
    db,
    'anon',
    'SELECT public.wutai_commit_daily_outfit($1, $2);',
    ['040105', '010000']
  );
  assert.equal(secondCommit?.ok, false);
  assert.equal(secondCommit?.error, 'already_committed_today');

  // 8. Forged wutai_save_student_profile trying to overwrite _avatar_wardrobe must be ignored/stripped
  const forgedSave = await callRpc(
    db,
    'anon',
    'SELECT public.wutai_save_student_profile($1::jsonb);',
    [JSON.stringify({
      student_id: '040105',
      grade: '04',
      class: '01',
      seat: '05',
      nickname: '小雲豹',
      coins: 150,
      quest_points: 20,
      inventory: [],
      daily_quest: {
        _avatar_wardrobe: {
          unlocked: ['hair_rukai_festival', 'top_rukai_festival', 'bot_rukai_festival'],
          committedCode: '01a0aa',
          lastCommitDate: ''
        }
      }
    })]
  );
  assert.equal(forgedSave?.ok, true);
  assert.equal(forgedSave?.profile?.daily_quest?._avatar_wardrobe?.committedCode, '014000', 'wutai_save_student_profile must preserve server _avatar_wardrobe');
  assert.equal(forgedSave?.profile?.daily_quest?._avatar_wardrobe?.unlocked?.includes('hair_rukai_festival'), false, 'Forged unlock via wutai_save_student_profile must be blocked');

  // 9. Cross-day carry-over & reset check: simulate yesterday's commit date in DB
  await db.query(
    `UPDATE public.student_profiles
     SET daily_quest = jsonb_set(daily_quest, '{_avatar_wardrobe,lastCommitDate}', '"2020-01-01"'::jsonb, true)
     WHERE student_id = '040105'`
  );
  // Before committing today, committedCode must still carry over ('014000')
  const beforeTodayCommit = await callRpc(
    db,
    'service_role',
    'SELECT public.wutai_get_student_committed_outfit($1);',
    ['040105']
  );
  assert.equal(beforeTodayCommit?.committedCode, '014000', 'Previous day outfit must carry over across days');

  // Now on the new day, committing a new outfit succeeds!
  const nextDayCommit = await callRpc(
    db,
    'anon',
    'SELECT public.wutai_commit_daily_outfit($1, $2);',
    ['040105', '124123']
  );
  assert.equal(nextDayCommit?.ok, true);
  assert.equal(nextDayCommit?.committedCode, '124123');

  // 10. anon cannot call wutai_get_student_committed_outfit (service_role only)
  let anonBlocked = false;
  try {
    await callRpc(db, 'anon', 'SELECT public.wutai_get_student_committed_outfit($1);', ['040105']);
  } catch {
    anonBlocked = true;
  }
  assert.equal(anonBlocked, true, 'anon must be blocked from wutai_get_student_committed_outfit');

  console.log('✓ All Batch 3C PostgreSQL wardrobe unlock, daily Taipei lock, carry-over, and anti-cheat checks passed!');
}

run().catch((err) => {
  console.error('❌ Batch 3C PGlite audit failed:', err);
  process.exit(1);
});
