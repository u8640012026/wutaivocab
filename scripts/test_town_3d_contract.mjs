import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();

// 1. Verify 30-seat classroom manifest
const schoolMod = await import(pathToFileURL(path.join(root, 'src/games/world3d/worlds/wutaiSchoolIndoor.js')).href);
const school = schoolMod.WUTAI_SCHOOL_INDOOR;
assert.equal(school.desks.length, 30, 'Classroom must have exactly 30 student desks/seats');
const seatIds = new Set(school.desks.map((d) => d.id));
assert.equal(seatIds.size, 30, 'All 30 seat IDs must be unique');
assert.ok(school.principalNpc.waypoints.length >= 4, 'Principal must have classroom patrol waypoints');

// 2. Verify Teacher Role ('98') helper behavior (980001 default shared, 980002+ personal, 980000 hidden superuser)
const helper = await import(pathToFileURL(path.join(root, 'src/utils/studentIdHelper.js')).href);
assert.equal(helper.formatStudentId('98', '00', '00'), '980001');
assert.equal(helper.formatStudentId('98', '00', '02'), '980002');
assert.equal(helper.isTeacherRoleStudent('980001'), true);
assert.equal(helper.isTeacherRoleStudent('980002'), true);
assert.equal(helper.isSharedTeacherAccount('980001'), true);
assert.equal(helper.isSharedTeacherAccount('980002'), false);
assert.equal(helper.isGuestStudent('980001'), false);
assert.equal(helper.isGuestStudent('000101'), true);
assert.equal(helper.isNonRegularStudent('000101'), true);
assert.equal(helper.isRegularSchoolStudentId('000101'), false);
assert.equal(helper.isRegularSchoolStudentId('060301'), true);
assert.equal(helper.isNonRegularStudent('980001'), true);
assert.equal(helper.isNonRegularStudent('040209'), false);
assert.ok(helper.formatStudentDisplayName({ student_id: '980001', grade: '98', nickname: 'Mark老師' }, 'zh-TW').includes('[教師]'));

// 3. Verify Supermarket textbook quest catalog & Worker DO rules
const questMod = await import(pathToFileURL(path.join(root, 'src/games/world3d/classQuestsCatalog.js')).href);
assert.equal(questMod.CLASS_QUEST_DURATION_MS, 5 * 60 * 1000, 'Class quest must expire in 5 minutes');
assert.ok(questMod.CLASS_QUEST_TEMPLATES.length >= 6, 'Supermarket textbook quest catalog must have >= 6 items');

const fs = await import('node:fs');
const workerSrc = fs.readFileSync(path.join(root, 'workers/wutai-town-do/src/index.js'), 'utf8');
assert.ok(workerSrc.includes('acceptWebSocket'), 'Worker DO must use WebSocket Hibernation API');
assert.ok(workerSrc.includes('MAX_STUDENTS = 30'), 'Worker DO must enforce 30-student cap');
assert.ok(workerSrc.includes('MAX_TOTAL_USERS = 50'), 'Worker DO must enforce 50-total-user cap');
assert.ok(workerSrc.includes('IDLE_TIMEOUT_MS = 20 * 60 * 1000'), 'Worker DO must enforce 20-minute idle timeout');
assert.ok(workerSrc.includes('setAlarm'), 'Worker DO must use setAlarm instead of setInterval');
assert.ok(workerSrc.includes('waiting_queue'), 'Worker DO must implement waiting queue');
assert.ok(workerSrc.includes('SUPERUSER_PASSCODE_HASH'), 'Worker must support superuser passcode');
assert.ok(workerSrc.includes('isVerifiedTeacher'), 'Worker DO must enforce server-verified teacher token');
assert.ok(workerSrc.includes('quest_bought_item') && workerSrc.includes('quest_submit'), 'Worker DO must validate timed quest lifecycle');
assert.ok(workerSrc.includes('reserved_until'), 'Worker DO must reserve waiting_queue slot atomically before WS upgrade');
assert.ok(workerSrc.includes('lecture_mode') && workerSrc.includes('admin_set_lecture_mode'), 'Worker DO must support teacher lecture_mode idle exemption');
assert.ok(workerSrc.includes('QUEST_CATALOG'), 'Worker DO must map quests from server QUEST_CATALOG');
assert.ok(workerSrc.includes('DEV_ALLOW_DEFAULT_AUTH'), 'Worker must block default secrets unless DEV_ALLOW_DEFAULT_AUTH is enabled');

// 4. Verify client hardening against teacher 98 leaderboard leaks, WS reconnect loops, and bought_item sync
const honorSrc = fs.readFileSync(path.join(root, 'src/components/HonorSubmissionCard.jsx'), 'utf8');
assert.ok(honorSrc.includes('isTeacherRoleStudent'), 'HonorSubmissionCard must exclude 98 teacher role from student leaderboards/coins');

const studentCtxSrc = fs.readFileSync(path.join(root, 'src/context/StudentContext.jsx'), 'utf8');
assert.ok(studentCtxSrc.includes('wutai_teacher_profile'), 'StudentContext must keep 98 teacher profiles local per device');

const hookSrc = fs.readFileSync(path.join(root, 'src/games/world3d/useTownMultiplayer.js'), 'utf8');
assert.ok(hookSrc.includes('selfIdRef') && hookSrc.includes('bought_item') && hookSrc.includes('seat_denied'), 'useTownMultiplayer must sync self quest status, bought_item, and seat_denied');

const authSrc = fs.readFileSync(path.join(root, 'src/services/teacherAuthService.js'), 'utf8');
assert.ok(authSrc.includes('import.meta.env.DEV'), 'teacherAuthService must only allow URL worker overrides in DEV');

// 5. Verify temporary quest allowance, teacher-only backpack discard, 3D overhead quest markers, and unified TeacherHub capsules
assert.ok(workerSrc.includes('allowance_coins'), 'Worker DO must persist temporary quest allowanceCoins');
assert.ok(hookSrc.includes('questAllowance'), 'useTownMultiplayer must compute session-only questAllowance');

const shopSrc = fs.readFileSync(path.join(root, 'src/games/town/ShopModal.jsx'), 'utf8');
assert.ok(shopSrc.includes('isAllowanceEligible') && shopSrc.includes('questId'), 'ShopModal must cover quest allowance and tag paid quest items');

const backpackSrc = fs.readFileSync(path.join(root, 'src/games/town/BackpackModal.jsx'), 'utf8');
assert.ok(backpackSrc.includes('canTeacherDiscard'), 'BackpackModal must restrict item discard to teachers');

const town3dSrc = fs.readFileSync(path.join(root, 'src/games/world3d/WutaiTown3DGame.jsx'), 'utf8');
assert.ok(town3dSrc.includes('useI18n') && town3dSrc.includes('questWithAllowance'), 'WutaiTown3DGame must support i18n and teacher allowance dispatch toggle');

const markerSrc = fs.readFileSync(path.join(root, 'src/games/world3d/questMarker3D.js'), 'utf8');
assert.ok(markerSrc.includes('createOverheadQuestMarker') && markerSrc.includes('updateOverheadQuestMarker'), 'questMarker3D must provide shared 3D ! and star markers');

const teacherHubSrc = fs.readFileSync(path.join(root, 'src/components/TeacherHub.jsx'), 'utf8');
assert.ok(teacherHubSrc.includes('DOMAIN_CAPSULES') && teacherHubSrc.includes('PrioriTeacherDashboard'), 'TeacherHub must unify domains with top capsules');
assert.ok(!teacherHubSrc.includes('wt7902230') && !authSrc.includes('16d704d1'), 'Zero hardcoded passcodes or hashes allowed in frontend source');
const sqlSrc = fs.readFileSync(path.join(root, 'supabase_teacher_accounts.sql'), 'utf8');
assert.ok(!sqlSrc.includes('TO PUBLIC;'), 'SQL REVOKE statements must use FROM PUBLIC');
assert.ok(sqlSrc.includes('wutai_internal_assert_teacher_tier') && sqlSrc.includes('wutai_teacher_insert_words'), 'SQL must enforce advanced+ tier inside DB write RPCs');
assert.ok(sqlSrc.includes('DROP POLICY IF EXISTS "Allow public insert words"') && sqlSrc.includes('DROP POLICY IF EXISTS "Allow public insert leaderboard"') && sqlSrc.includes('DROP POLICY IF EXISTS "Allow public update leaderboard"') && sqlSrc.includes('DROP POLICY IF EXISTS "Allow public delete leaderboard"'), 'SQL must drop all permissive public write/update/delete policies on words and leaderboard');
assert.ok(sqlSrc.includes('FOR UPDATE;') && sqlSrc.includes('wutai_sync_student_profile_backup') && sqlSrc.includes('wutai_claim_town_quest_reward') && sqlSrc.includes('wutai_town_quest_claims') && sqlSrc.includes('wutai_spend_quest_coins') && sqlSrc.includes('wutai_refund_quest_coins') && sqlSrc.includes('wutai_town_wallets') && sqlSrc.includes('wutai_student_credentials') && sqlSrc.includes('wutai_town_entry_tickets') && sqlSrc.includes('wutai_verify_town_entry_ticket') && sqlSrc.includes('wutai_save_student_profile') && sqlSrc.includes('wutai_device_bindings') && sqlSrc.includes('Legacy device_id is read-only') && sqlSrc.includes('DROP POLICY IF EXISTS "Allow all update on student_profiles"') && sqlSrc.includes("mode NOT IN ('profile-sync'"), 'SQL must isolate 3D wallets, hash student PINs privately, require server tickets, lock quest/coin RPCs to service_role, drop student_profiles public writes, and protect legacy device_id');
assert.ok(sqlSrc.includes('REVOKE ALL ON FUNCTION public.wutai_claim_town_quest_reward(TEXT, TEXT, INT, TEXT) FROM PUBLIC, anon, authenticated;') && sqlSrc.includes('REVOKE ALL ON FUNCTION public.wutai_verify_town_entry_ticket(TEXT, TEXT) FROM PUBLIC, anon, authenticated;'), 'SQL must block anon/authenticated from directly calling wutai_claim_town_quest_reward and wutai_verify_town_entry_ticket');
assert.ok(sqlSrc.includes("WHERE account_id = '980000' AND tier = 'superuser'"), 'wutai_teacher_setup_superuser must restrict updates strictly to verified 980000');
assert.ok(studentCtxSrc.includes('wutai_superuser_profile') && studentCtxSrc.includes('completeTownClassQuest') && studentCtxSrc.includes('sessionGenRef') && studentCtxSrc.includes('authenticateTownEntry'), 'StudentContext must isolate 980000, guard shared-device session generation, support server 3D tickets, and sync worker-settled rewards');
assert.ok(hookSrc.includes('quest_bought_ack') && hookSrc.includes('opId') && hookSrc.includes('settled: Boolean(msg.settled)') && hookSrc.includes('quest_ack_received') && hookSrc.includes('townTicket') && town3dSrc.includes('completeTownClassQuest'), '3D quest flow must match opId, authenticate with townTicket, confirm browser ACK, and accept only Worker-settled 3D wallet rewards');
assert.ok(workerSrc.includes('_assertLiveAdmin') && workerSrc.includes('_toPublicPlayer') && workerSrc.includes('CLASSROOM_NPC_WAYPOINTS') && workerSrc.includes('_settleAndSendQuestSubmitAck') && workerSrc.includes('wutai_spend_quest_coins') && workerSrc.includes('wutai_refund_quest_coins') && workerSrc.includes('wutai_verify_town_entry_ticket') && workerSrc.includes('pending_spend') && workerSrc.includes('quest_ack_received'), 'Worker DO must verify townTicket, persist pending_spend before coin deduction with auto-refund, require browser ACK, whitelist public fields, and verify live session revocation');

// 6. Batch 2 Verification: 5-room Home (2D+3D), Books 1-8 Shops, 50 Deduplicated Dialogues, 60 Quests, & 44 Cross-Building 3D Quests
const homeRoomsMod = await import(pathToFileURL(path.join(root, 'src/games/town/homeRoomsData.js')).href);
assert.equal(homeRoomsMod.HOME_ROOMS.length, 5, 'Home must have exactly 5 interactive rooms');

const homeIndoorMod = await import(pathToFileURL(path.join(root, 'src/games/world3d/worlds/wutaiHomeIndoor.js')).href);
assert.equal(homeIndoorMod.WUTAI_HOME_INDOOR.rooms.length, 5, '3D Home indoor must have 5 rooms');
assert.ok(homeIndoorMod.WUTAI_HOME_INDOOR.seats.length >= 5, '3D Home indoor must have interactive seats');
assert.ok(homeIndoorMod.WUTAI_HOME_INDOOR.interactiveProps.length >= 10, '3D Home indoor must have Book 4 interactive props');

const wutaiWorldMod = await import(pathToFileURL(path.join(root, 'src/games/world3d/worlds/wutaiWorld.js')).href);
const homeBuilding = wutaiWorldMod.WUTAI_3D_WORLD.buildings.find((b) => b.locationId === 'home');
assert.equal(homeBuilding?.indoorWorldId, 'wutai_home_indoor', '3D World home building must link to wutai_home_indoor');
assert.ok(workerSrc.includes('wutai_home_indoor'), 'Worker DO must accept wutai_home_indoor scene changes');

const townDataMod = await import(pathToFileURL(path.join(root, 'src/games/town/townData.js')).href);
const shopIds = ['bookstore', 'supermarket', 'station', 'clinic', 'plaza', 'cinema', 'park'];
const townItemById = new Map();
townDataMod.TOWN_ITEMS.forEach((it) => {
  assert.ok(!townItemById.has(it.id), `Duplicate TOWN_ITEMS id: ${it.id}`);
  townItemById.set(it.id, it);
});
shopIds.forEach((sid) => {
  const count = townDataMod.TOWN_ITEMS.filter((it) => it.shopId === sid).length;
  assert.ok(count >= 6, `Shop ${sid} must have >= 6 items (found ${count})`);
  const loc = townDataMod.TOWN_LOCATIONS.find((l) => l.id === sid);
  assert.equal(loc?.hasShop, true, `Location ${sid} must have hasShop: true`);
});

// Verify 50 dialogues graph integrity & no duplicate closing sentences
const dlgMod = await import(pathToFileURL(path.join(root, 'src/games/town/townDialogueData.js')).href);
const allTrees = [
  ...Object.values(dlgMod.DIALOGUE_VARIANTS).flat(),
  ...Object.values(dlgMod.VISITING_TEACHER_VARIANTS).flat()
];
assert.equal(allTrees.length, 50, 'Town dialogue catalog must have exactly 50 variants');
const endTexts = new Set();
allTrees.forEach((tree) => {
  assert.ok(tree.nodes[tree.startNode], `Missing startNode in ${tree.variantId}`);
  Object.values(tree.nodes).forEach((node) => {
    assert.ok(Array.isArray(node.options) && node.options.length > 0, `Empty options in ${tree.variantId}.${node.id}`);
    node.options.forEach((opt) => {
      if (opt.target_id && opt.target_id !== 'END') {
        assert.ok(tree.nodes[opt.target_id], `Dangling target_id ${opt.target_id} in ${tree.variantId}.${node.id}`);
      }
      if (opt.target_id === 'END') {
        assert.ok(!endTexts.has(opt.text_en), `Duplicate END closing option text: "${opt.text_en}" in ${tree.variantId}`);
        endTexts.add(opt.text_en);
      }
    });
  });
});

// Verify 60 2D quests & daily board uniqueness
const townQuestMod = await import(pathToFileURL(path.join(root, 'src/games/town/townQuestData.js')).href);
assert.ok(townQuestMod.DAILY_QUEST_MASTER_POOL.length >= 60, 'Town daily quest pool must have >= 60 quests');
const questIds2d = new Set();
townQuestMod.DAILY_QUEST_MASTER_POOL.forEach((q) => {
  assert.ok(!questIds2d.has(q.id), `Duplicate 2D quest id: ${q.id}`);
  questIds2d.add(q.id);
  if (q.targetItemId) {
    assert.ok(townItemById.has(q.targetItemId), `Missing targetItemId ${q.targetItemId} in TOWN_ITEMS`);
  }
});
const board = townQuestMod.getDailyQuestBoard('2026-12-01');
assert.equal(new Set(board.map((q) => q.id)).size, 7, 'Daily quest board must pick 7 distinct quests');
['norm_buy_train_ticket', 'norm_buy_cooling_patch', 'norm_buy_glass_bead', 'norm_explore_culture', 'adv_tour_school_supermarket', 'adv_tour_station_plaza'].forEach((legacyId) => {
  assert.ok(questIds2d.has(legacyId), `Legacy 2D quest id ${legacyId} must remain preserved`);
});

// Verify Books 1-8 cross-building 3D quest tree & Worker QUEST_CATALOG parity
assert.ok(questMod.CLASS_QUEST_TEMPLATES.length >= 40, '3D class quest tree must have >= 40 cross-building quests');
for (let b = 1; b <= 8; b++) {
  assert.ok(questMod.searchClassQuests({ book: String(b) }).length >= 2, `Book ${b} must have >= 2 quests in 3D catalog`);
}
shopIds.forEach((sid) => {
  assert.ok(questMod.searchClassQuests({ shopId: sid }).length >= 3, `Building ${sid} must have >= 3 quests in 3D catalog`);
  assert.ok(workerSrc.includes(`"${sid}"`) || workerSrc.includes(`${sid}:`), `Worker SHOP_ZONES must include ${sid}`);
});
questMod.CLASS_QUEST_TEMPLATES.forEach((q) => {
  const item = townItemById.get(q.targetItemId);
  assert.ok(item, `3D quest ${q.id} targetItemId ${q.targetItemId} must exist in TOWN_ITEMS`);
  assert.equal(item.shopId, q.shopId, `3D quest ${q.id} shopId must match TOWN_ITEMS`);
  assert.equal(item.price, q.price, `3D quest ${q.id} price must match TOWN_ITEMS`);
  assert.ok(workerSrc.includes(`"${q.id}"`), `Worker QUEST_CATALOG must include ${q.id}`);
});

// 7. Batch 3A Verification: Rukai slate CanvasTextures, 9 landmark silhouettes, & pure client-side roaming NPCs/pets
const slateSrc = fs.readFileSync(path.join(root, 'src/games/world3d/slateTextures3D.js'), 'utf8');
assert.ok(slateSrc.includes('getRukaiSlateWallTexture') && slateSrc.includes('getRukaiDiamondTrimTexture') && slateSrc.includes('getRukaiFlagstoneTexture'), 'slateTextures3D must export Rukai slate and diamond trim generators');
const buildersSrc = fs.readFileSync(path.join(root, 'src/games/world3d/townBuilders3D.js'), 'utf8');
['school', 'supermarket', 'cinema', 'clinic', 'station', 'plaza', 'bookstore', 'park', 'home'].forEach((styleId) => {
  assert.ok(buildersSrc.includes(`'${styleId}'`), `townBuilders3D must customize building style ${styleId}`);
});
assert.ok(buildersSrc.includes('buildRoamingAmbientNpcs') && buildersSrc.includes('createStylizedAnimal'), 'townBuilders3D must provide roaming villagers and cats/dogs');
const canvas3dSrc = fs.readFileSync(path.join(root, 'src/games/world3d/World3DCanvas.jsx'), 'utf8');
assert.ok(canvas3dSrc.includes('buildRoamingAmbientNpcs') && canvas3dSrc.includes('parkWindmill'), 'World3DCanvas must mount and animate ambient villagers/animals and park windmill');

// 8. Batch 3B Verification: Paper-Doll Avatar Catalog, 9 Unlockables, 4 Sets, & 3D Builder Engine
const avatarCatMod = await import(pathToFileURL(path.join(root, 'src/games/world3d/avatarCatalog.js')).href);
assert.equal(avatarCatMod.AVATAR_BODIES.length, 4, 'Avatar catalog must have 4 body types');
assert.equal(avatarCatMod.AVATAR_SKINS.length, 4, 'Avatar catalog must have 4 skin tones');
assert.equal(avatarCatMod.AVATAR_HAIR_COLORS.length, 4, 'Avatar catalog must have 4 hair colors');
assert.equal(avatarCatMod.AVATAR_HAIRS.filter((h) => h.tier === 'free').length, 4, 'Must have 4 free hairstyles');
assert.equal(avatarCatMod.AVATAR_TOPS.filter((t) => t.tier === 'free').length, 4, 'Must have 4 free tops');
assert.equal(avatarCatMod.AVATAR_BOTTOMS.filter((b) => b.tier === 'free').length, 4, 'Must have 4 free bottoms');

const unlockableSingles = [
  ...avatarCatMod.AVATAR_HAIRS.filter((h) => h.tier === 'unlockable'),
  ...avatarCatMod.AVATAR_TOPS.filter((t) => t.tier === 'unlockable'),
  ...avatarCatMod.AVATAR_BOTTOMS.filter((b) => b.tier === 'unlockable')
];
assert.equal(unlockableSingles.length, 9, 'Must have exactly 9 unlockable single avatar items');
unlockableSingles.forEach((item) => {
  assert.ok(Array.isArray(item.recipe) && item.recipe.length > 0, `Unlockable ${item.id} must have recipe`);
  item.recipe.forEach((ing) => {
    assert.ok(townItemById.has(ing.itemId), `Unlockable ${item.id} references missing TOWN_ITEMS id: ${ing.itemId}`);
    assert.ok(ing.count > 0, `Unlockable ${item.id} ingredient ${ing.itemId} count must be > 0`);
  });
});

assert.equal(avatarCatMod.AVATAR_SETS.length, 4, 'Must have exactly 4 cross-building themed sets');
avatarCatMod.AVATAR_SETS.forEach((s) => {
  assert.ok(avatarCatMod.AVATAR_HAIRS.some((h) => h.id === s.hairId), `Set ${s.id} missing hairId ${s.hairId}`);
  assert.ok(avatarCatMod.AVATAR_TOPS.some((t) => t.id === s.topId), `Set ${s.id} missing topId ${s.topId}`);
  assert.ok(avatarCatMod.AVATAR_BOTTOMS.some((b) => b.id === s.bottomId), `Set ${s.id} missing bottomId ${s.bottomId}`);
  s.recipe.forEach((ing) => {
    assert.ok(townItemById.has(ing.itemId), `Set ${s.id} references missing TOWN_ITEMS id: ${ing.itemId}`);
  });
});

const avatarBuilderSrc = fs.readFileSync(path.join(root, 'src/games/world3d/avatarBuilder3D.js'), 'utf8');
assert.ok(avatarBuilderSrc.includes('createPaperDollAvatar') && avatarBuilderSrc.includes('animatePaperDollLimbs'), 'avatarBuilder3D must export createPaperDollAvatar and animatePaperDollLimbs');
assert.ok(avatarBuilderSrc.includes('NearestFilter') && avatarBuilderSrc.includes('TEXTURE_CACHE'), 'avatarBuilder3D must use crisp NearestFilter CanvasTextures with caching');
const remoteSrc = fs.readFileSync(path.join(root, 'src/games/world3d/remotePlayers3D.js'), 'utf8');
assert.ok(remoteSrc.includes('createPaperDollAvatar') && canvas3dSrc.includes('createPaperDollAvatar'), 'World3DCanvas and remotePlayers3D must share createPaperDollAvatar');

// 9. Batch 3C Verification: Shared 2D+3D Backpack, Home Wardrobe, Compact Outfit Code, & Daily Commit Lock
for (const b of avatarCatMod.AVATAR_BODIES) {
  for (const h of avatarCatMod.AVATAR_HAIRS) {
    const sample = {
      body: b.id,
      skin: avatarCatMod.AVATAR_SKINS[2].id,
      hair: h.id,
      hairColor: avatarCatMod.AVATAR_HAIR_COLORS[1].id,
      top: avatarCatMod.AVATAR_TOPS[avatarCatMod.AVATAR_TOPS.length - 1].id,
      bottom: avatarCatMod.AVATAR_BOTTOMS[avatarCatMod.AVATAR_BOTTOMS.length - 1].id
    };
    const code = avatarCatMod.encodeCompactOutfit(sample);
    assert.ok(avatarCatMod.isValidCompactOutfitCode(code), `Compact code ${code} must pass validation`);
    assert.deepEqual(avatarCatMod.decodeCompactOutfit(code), sample, `Compact roundtrip failed for ${code}`);
  }
}
assert.match(avatarCatMod.getTaipeiDateStr(), /^\d{4}-\d{2}-\d{2}$/, 'getTaipeiDateStr must return YYYY-MM-DD');

const punkTarget = avatarCatMod.findUnlockTarget({ unlockType: 'hair', targetId: 'hair_punk' });
assert.ok(punkTarget && punkTarget.recipe.length === 1, 'findUnlockTarget must resolve hair_punk');
const shortCraft = avatarCatMod.consumeRecipeItemsFromInventory(punkTarget.recipe, [{ id: 'apple_item', count: 5 }]);
assert.equal(shortCraft.ok, false, 'consumeRecipeItemsFromInventory must fail when items insufficient');
const okCraft = avatarCatMod.consumeRecipeItemsFromInventory(punkTarget.recipe, [
  { id: 'apple_item', count: 6 },
  { id: 'apple_item' },
  { id: 'apple_item', count: 5 },
  { id: 'milk_item' }
]);
assert.equal(okCraft.ok, true, 'consumeRecipeItemsFromInventory must succeed across mixed stacked/unstacked items');
assert.equal(avatarCatMod.getInventoryQuantityMap(okCraft.nextInventory).get('apple_item'), 2, 'Should leave exactly 2 apples');
assert.equal(avatarCatMod.getInventoryQuantityMap(okCraft.nextInventory).get('milk_item'), 1, 'Should preserve unrelated items');

const wardrobeSrc = fs.readFileSync(path.join(root, 'src/games/town/WardrobeModal.jsx'), 'utf8');
assert.ok(
  wardrobeSrc.includes('useI18n') && wardrobeSrc.includes('dark:') && wardrobeSrc.includes('createPaperDollAvatar') && wardrobeSrc.includes('animatePaperDollLimbs'),
  'WardrobeModal must implement i18n, dark mode, and 3D walking avatar preview'
);
const homeSceneSrc = fs.readFileSync(path.join(root, 'src/games/town/HomeScene.jsx'), 'utf8');
assert.ok(homeSceneSrc.includes('WardrobeModal') && homeRoomsMod.HOME_ROOMS.some((r) => r.objects.some((o) => o.actionType === 'wardrobe')), '2D HomeScene must integrate WardrobeModal');
assert.ok(homeIndoorMod.WUTAI_HOME_INDOOR.interactiveProps.some((p) => p.specialAction === 'wardrobe'), '3D Home indoor must have wardrobe prop');
assert.ok(town3dSrc.includes('isHomeIndoor && isWardrobeOpen') && town3dSrc.includes('avatarOutfit={committedOutfit}') && town3dSrc.includes('sendCommitOutfit'), 'WutaiTown3DGame must restrict WardrobeModal to Home and sync committed outfit');
assert.ok(shopSrc.includes('isServerQuestCoinsEligible') && shopSrc.includes('purchaseShopItem'), 'ShopModal must separate 3D quest wallet from shared 2D+3D personal coin purchases');
assert.ok(workerSrc.includes('daily_outfit_commits') && workerSrc.includes('commit_outfit') && workerSrc.includes('must_be_at_home') && workerSrc.includes('outfit_already_committed_today'), 'Worker DO must enforce home-only commit_outfit and daily Taipei lock');
assert.ok(sqlSrc.includes('wutai_unlock_avatar_part') && sqlSrc.includes('wutai_commit_daily_outfit') && sqlSrc.includes('wutai_get_student_committed_outfit') && sqlSrc.includes("'_avatar_wardrobe'"), 'SQL must enforce atomic wardrobe unlock, daily commit lock, and protect _avatar_wardrobe');

// 10. Tag Game (鬼抓人), Visiting Teacher School Shop, Paid/Class Quest Random Drop, & Quit Board Verification
const tagPropsMod = await import(pathToFileURL(path.join(root, 'src/games/world3d/tagPropsCatalog.js')).href);
assert.equal(tagPropsMod.TAG_SHOP_ITEMS.length, 4, 'Tag shop must have exactly 4 props');
tagPropsMod.TAG_SHOP_ITEMS.forEach((it) => {
  assert.equal(it.price, 20, `Tag prop ${it.id} must cost 20 coins`);
  assert.equal(it.shopId, 'visiting_teacher', `Tag prop ${it.id} must belong to visiting_teacher shop`);
  assert.ok(townItemById.has(it.id), `TOWN_ITEMS must include Tag prop ${it.id}`);
});
assert.equal(tagPropsMod.computeTagSpeedMultiplier({ isTeacher: false, isGhost: false }), 1.0);
assert.equal(tagPropsMod.computeTagSpeedMultiplier({ isTeacher: false, isGhost: true, ghostActiveSec: 0 }), 1.08);
assert.equal(tagPropsMod.computeTagSpeedMultiplier({ isTeacher: false, isGhost: true, ghostActiveSec: 60 }), 1.5);
assert.equal(tagPropsMod.computeTagSpeedMultiplier({ isTeacher: true, isGhost: false }), 1.2);
assert.equal(tagPropsMod.computeTagSpeedMultiplier({ isTeacher: true, isGhost: true, ghostActiveSec: 0 }), 1.5);
assert.equal(tagPropsMod.computeTagSpeedMultiplier({ isTeacher: true, isGhost: true, ghostActiveSec: 60 }), 2.0);
assert.ok(
  tagPropsMod.computeTagSpeedMultiplier({ isTeacher: false, isGhost: true, ghostActiveSec: 60, hasSpeedBoost: true }) > 1.5,
  'Swift Boots Potion must proportionally boost ghost speed above 1.5'
);
assert.equal(
  tagPropsMod.formatTagAnnouncementName('030105', '小豹'),
  '小豹(3年1班5號)',
  'formatTagAnnouncementName must format 6-digit student ID cleanly'
);

const tagQuizMod = await import(pathToFileURL(path.join(root, 'src/games/world3d/tagVocabQuiz.js')).href);
const octG3 = tagQuizMod.resolveTagQuizScope({ studentId: '030105', date: new Date('2026-10-15T04:00:00Z') });
assert.deepEqual(octG3.books, ['1']);
assert.deepEqual(octG3.lessons, ['1', '2']);
const decG4 = tagQuizMod.resolveTagQuizScope({ studentId: '040105', date: new Date('2026-12-03T04:00:00Z') });
assert.deepEqual(decG4.books, ['3']);
assert.deepEqual(decG4.lessons, ['3', '4']);
const marG5 = tagQuizMod.resolveTagQuizScope({ studentId: '050105', date: new Date('2026-03-15T04:00:00Z') });
assert.deepEqual(marG5.books, ['6']);
assert.deepEqual(marG5.lessons, ['1', '2']);
const junG6 = tagQuizMod.resolveTagQuizScope({ studentId: '060105', date: new Date('2026-06-15T04:00:00Z') });
assert.deepEqual(junG6.books, ['8']);
assert.deepEqual(junG6.lessons, ['3', '4']);
const teacherScope = tagQuizMod.resolveTagQuizScope({ studentId: '980001', isTeacher: true });
assert.equal(teacherScope.isAllBooks, true);

const q0 = tagQuizMod.buildTagQuizQuestion({ studentId: '030105', attemptIndex: 0 });
const q1 = tagQuizMod.buildTagQuizQuestion({ studentId: '030105', attemptIndex: 1 });
const q2 = tagQuizMod.buildTagQuizQuestion({ studentId: '030105', attemptIndex: 2 });
assert.equal(q0.options.length, 4, 'Attempt 0 must have 4 options');
assert.equal(q1.options.length, 3, 'Attempt 1 must have 3 options');
assert.equal(q2.options.length, 2, 'Attempt 2+ must have 2 options');

const transferHelperSrc = fs.readFileSync(path.join(root, 'src/services/accountTransferHelper.js'), 'utf8');
assert.ok(transferHelperSrc.includes("'_tag_prop_buff'"), 'INTERNAL_DQ_META_KEYS must preserve _tag_prop_buff');
assert.ok(
  workerSrc.includes('tag_ghost_quits') &&
    workerSrc.includes('tag_join') &&
    workerSrc.includes('tag_leave') &&
    workerSrc.includes('tag_quiz_done') &&
    workerSrc.includes('tag_disguise') &&
    workerSrc.includes('admin_reset_tag_quit') &&
    workerSrc.includes('ORDER BY quit_count DESC, student_id DESC') &&
    workerSrc.includes('TAG_NPC_FUNNY_NAMES') &&
    workerSrc.includes('_pickDistinctNpcNames') &&
    workerSrc.includes('NPC拜託不要抓我') &&
    workerSrc.includes("NPC you can't see me!") &&
    workerSrc.includes('NPC來抓我啊') &&
    workerSrc.includes('NPC你太弱了吧') &&
    workerSrc.includes('NPC我不想玩鬼抓人') &&
    workerSrc.includes('hasAnyRealRunner'),
  'Worker DO must implement Tag game protocol, sorted quit board, funny NPC names, and player-priority catch'
);
assert.ok(
  town3dSrc.includes('TagQuizModal') &&
    town3dSrc.includes('grantRandomTagProp') &&
    town3dSrc.includes('tag_quits') &&
    town3dSrc.includes('isExecutingClassQuest'),
  'WutaiTown3DGame must integrate TagQuizModal, prop drops, quit board tab, and 3-mode HUD'
);

// 11. TagNpcController Ghost Human-Player Priority Verification
const tagNpcMod = await import(pathToFileURL(path.join(root, 'src/games/world3d/tagNpcEngine.js')).href);
const npcCtrl = new tagNpcMod.TagNpcController();
const simNow = Date.now();
npcCtrl.syncFromServer(
  [
    { id: 'tag_npc_1', displayName: 'NPC來抓我啊', isTagNpc: true, sceneId: 'wutai', x: 0, z: 0, yaw: 0, tagProtectedUntil: 0 },
    { id: 'tag_npc_2', displayName: 'NPC你太弱了吧', isTagNpc: true, sceneId: 'wutai', x: -2, z: 0, yaw: 0, tagProtectedUntil: 0 }
  ],
  simNow
);
const steppedNpcs = npcCtrl.step({
  dt: 0.1,
  now: simNow + 100,
  tagState: { phase: 'playing', ghostId: 'tag_npc_1', ghostActiveSince: simNow - 5000, npcGhostStreakStartAt: simNow - 5000 },
  realTagPlayers: [{ id: 'player_1', sceneId: 'wutai', x: 10, z: 0, tagProtectedUntil: 0 }]
});
const steppedGhostNpc = steppedNpcs.find((n) => n.id === 'tag_npc_1');
assert.ok(steppedGhostNpc && steppedGhostNpc.x > 0, 'NPC Ghost must move toward real human runner (+x) rather than closer fellow NPC (-x)');

console.log('✓ 30-seat classroom, Teacher role (98), Batch 2 Home/Shops/Dialogues/Quests, Batch 3A/3B/3C 3D visuals, Avatar, Shared Backpack, Home Wardrobe, Daily Commit, & Tag Game contracts passed!');
