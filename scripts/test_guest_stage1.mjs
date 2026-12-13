import assert from 'node:assert/strict';
import {
  GUEST_PREFIX_MAX_UNITS,
  getPrefixDisplayUnits,
  sanitizeGuestPrefix,
  validateGuestPrefix,
  getGuestPrefix,
  getEffectiveLearningGrade,
  isGuestStudent,
  isTeacherRoleStudent,
  formatStudentDisplayName,
  formatStudentBadge,
  parseLeaderboardIdentity,
  doesLeaderboardEntryMatchStudent
} from '../src/utils/studentIdHelper.js';
import { encodeGuestSaveCode, decodeGuestSaveCode } from '../src/utils/guestSaveCodeHelper.js';
import { getGradeAutoScope } from '../src/utils/dailyAdventureHelper.js';

console.log('=== Stage 1 External Explorer Unit Tests ===');

// 1. Display units & truncation (3 CJK = 6 ASCII = 6 units)
assert.equal(GUEST_PREFIX_MAX_UNITS, 6);
assert.equal(getPrefixDisplayUnits('小旅人'), 6);
assert.equal(getPrefixDisplayUnits('TPE123'), 6);
assert.equal(getPrefixDisplayUnits('臺12'), 4);

assert.equal(sanitizeGuestPrefix('小旅人多字'), '小旅人');
assert.equal(sanitizeGuestPrefix('ABCDEFGH'), 'ABCDEF');
assert.equal(sanitizeGuestPrefix('北A12345'), '北A123');
assert.equal(sanitizeGuestPrefix('[屏東] (海)'), '屏東海');
assert.equal(sanitizeGuestPrefix('  台北  '), '台北');
assert.equal(sanitizeGuestPrefix('A中B文C'), 'A中B文'); // 1+2+1+2 = 6, stops before C

// 2. Prefix validation (reserved impersonation & profanity)
assert.equal(validateGuestPrefix('').valid, true);
assert.equal(validateGuestPrefix('屏東').valid, true);
assert.equal(validateGuestPrefix('TPE99').valid, true);

for (const badReserved of ['教師', '老師', '校長', '霧臺', '霧台', '管理員', '官方', 'Teacher', 'ADMIN', 'Wutai', '4年甲', 'G4A', '040209']) {
  const res = validateGuestPrefix(badReserved, 'zh-TW');
  assert.equal(res.valid, false, `Expected reserved prefix "${badReserved}" to be rejected`);
}

for (const profane of ['fuck', '白痴', '靠北']) {
  const res = validateGuestPrefix(profane, 'zh-TW');
  assert.equal(res.valid, false, `Expected profane prefix "${profane}" to be rejected`);
}

// 3. Guest vs Teacher detection, formatting, and leaderboard parsing
const explorer = {
  student_id: '999999',
  grade: '99',
  class: '99',
  seat: '99',
  custom_prefix: '屏東',
  learning_grade: '05',
  nickname: '小明'
};
assert.equal(isGuestStudent(explorer), true);
assert.equal(isTeacherRoleStudent(explorer), false);
assert.equal(getGuestPrefix(explorer, 'zh-TW'), '屏東');
assert.equal(formatStudentDisplayName(explorer, 'zh-TW'), '[屏東] 小明');
assert.equal(formatStudentBadge(explorer, 'zh-TW'), '[屏東]');
assert.equal(getEffectiveLearningGrade(explorer), '05');

// Leaderboard row detection
assert.equal(isGuestStudent({ name: '[屏東] 小明' }), true);
assert.equal(isGuestStudent({ name: '[TPE] Amy' }), true);
assert.equal(isTeacherRoleStudent({ name: '[教師] Mark' }), true);
assert.equal(isGuestStudent({ name: '[教師] Mark' }), false);
assert.equal(isTeacherRoleStudent({ name: '[Teacher] Mario' }), true);
assert.equal(isGuestStudent({ name: '[Teacher] Mario' }), false);

const parsedGuest = parseLeaderboardIdentity('[TPE] Amy');
assert.deepEqual(parsedGuest, { kind: 'guest', prefix: 'TPE', nickname: 'Amy' });

const parsedTeacher = parseLeaderboardIdentity('[教師] Mark');
assert.deepEqual(parsedTeacher, { kind: 'teacher', nickname: 'Mark' });

assert.equal(doesLeaderboardEntryMatchStudent({ name: '[屏東] 小明' }, explorer), true);
assert.equal(doesLeaderboardEntryMatchStudent({ name: '[屏東] 小華' }, explorer), false);
assert.equal(doesLeaderboardEntryMatchStudent({ name: '4年甲班 01號 (小明)' }, explorer), false);

// Grade auto-scope follows learning_grade
const scopeG5 = getGradeAutoScope(explorer, new Date('2026-10-01T00:00:00Z'));
assert.equal(scopeG5.grade, 5);
assert.equal(scopeG5.book, '5');

const scopeAll = getGradeAutoScope({ ...explorer, learning_grade: '99' }, new Date('2026-10-01T00:00:00Z'));
assert.equal(scopeAll.grade, 3);
assert.equal(scopeAll.book, '1');

// 4. Cross-device save code encode/decode & tamper protection
const saveCode = encodeGuestSaveCode({
  profile: {
    ...explorer,
    avatar_id: 'girl_lily',
    avatar_frame: 'frame_gold',
    coins: 245,
    quest_points: 60,
    inventory: [{ id: 'apple_item', count: 2 }],
    daily_quest: {
      _arena_unlocked: ['boar_warrior'],
      _secret_cheat: 'ignored'
    }
  },
  grimoireProgress: { '5': { quiz: 3 } },
  grimoireHistory: [{ academicYear: '115', grade: '05', masteredStars: 2 }]
});

assert.ok(saveCode.startsWith('WT1-'));
const decoded = decodeGuestSaveCode(saveCode, 'zh-TW');
assert.equal(decoded.ok, true);
assert.equal(decoded.profile.student_id, '999999');
assert.equal(decoded.profile.custom_prefix, '屏東');
assert.equal(decoded.profile.nickname, '小明');
assert.equal(decoded.profile.learning_grade, '05');
assert.equal(decoded.profile.coins, 245);
assert.equal(decoded.profile.quest_points, 60);
assert.equal(decoded.profile.avatar_id, 'girl_lily');
assert.equal(decoded.profile.avatar_frame, 'frame_gold');
assert.deepEqual(decoded.profile.daily_quest, { _arena_unlocked: ['boar_warrior'] });
assert.deepEqual(decoded.grimoireProgress, { '5': { quiz: 3 } });
assert.equal(decoded.grimoireHistory.length, 1);

// Tamper check
const tampered = saveCode.slice(0, -1) + (saveCode.endsWith('0') ? '1' : '0');
assert.equal(decodeGuestSaveCode(tampered, 'zh-TW').ok, false);
assert.equal(decodeGuestSaveCode('INVALID-CODE', 'zh-TW').ok, false);

// Tamper payload with reserved prefix + huge coins + profanity nickname
const forgedPayload = Buffer.from(JSON.stringify({
  v: 1,
  p: '教師',
  n: 'fuck',
  lg: '08',
  c: 9999999,
  q: 999999
}), 'utf8').toString('base64url');
// Compute matching FNV-1a checksum to test server-side field sanitization even on valid checksum
let h = 0x811c9dc5;
for (let i = 0; i < forgedPayload.length; i++) {
  h ^= forgedPayload.charCodeAt(i);
  h = Math.imul(h, 0x01000193);
}
const forgedSig = (h >>> 0).toString(16).padStart(8, '0');
const forgedDecoded = decodeGuestSaveCode(`WT1-${forgedPayload}.${forgedSig}`, 'zh-TW');
assert.equal(forgedDecoded.ok, true);
assert.equal(forgedDecoded.profile.custom_prefix, '旅人');
assert.equal(forgedDecoded.profile.nickname, '文明好學生');
assert.equal(forgedDecoded.profile.learning_grade, '99');
assert.equal(forgedDecoded.profile.coins, 100000);
assert.equal(forgedDecoded.profile.quest_points, 7200);

console.log('✓ All Stage 1 external explorer unit tests passed!');
