# Wutai Quest（霧臺小鎮任務）交接文件 — Muse → Antigravity
日期：2026-12-18

## 這是什麼
獨立任務解謎遊戲，與現有霧臺小鎮隔開、只借主題與 NPC 形象。學生在霧臺小鎮接 NPC 任務（找東西、送東西、分類、排序、選回應、聽力），第 5 冊社區場所課起可搭客運進高雄城市辦事（11 熱區：壽山動物園、高雄車站、美麗島站、museum、hospital、bank、post office、mall、restaurant、library、airport），辦完搭車回鎮交付。一回合 5 任務，約 3.5–7 分鐘。主要情境：學生橫向 iPad；陳陳克以 Chrome 驗收。

## 包內容與部署方式（重要：不是單檔）
export 單檔 HTML 的靜態資產已內嵌，但動態組字串路徑（地圖四季日夜、場景、物品圖）未內嵌，單獨部署會 404。因此本包以**完整資料夾**交付：
- `public/games/wutai-quest/index.html` — 遊戲本體（Bridge v1.0 內建）
- `public/games/wutai-quest/assets/maps/` — 小鎮地圖四季日夜 8 張
- `public/games/wutai-quest/assets/scenes/` — 小鎮 9 地點日夜場景 18 張
- `public/games/wutai-quest/assets/scenes-city/` — 高雄 11 專屬場景（無人物底圖，NPC 獨立疊加）
- `public/games/wutai-quest/assets/items/` — 任務物品圖 28 張
- `art-assets/` — 全部圖檔獨立檔案存檔（城市底圖、錨點圖、11 室內、城市 NPC 去背、小鎮 NPC/地圖/場景），供日後改版取用，不需部署
- `cover-wutai-quest.webp` — 入口封面 1280×720、<200KB
部署：整個 `public/games/wutai-quest/` 資料夾覆蓋即可，不需動 React 遊戲邏輯。相對路徑 `assets/...` 以 index.html 所在目錄為基準，iframe src 指向該目錄 index.html 即可。

## Bridge v1.0 介面（照 2026-12-18 定案）
- 外殼 → 遊戲 `WUTAI_INIT`：`book` 字串 '1'–'8'/'abc'/'all'、`unit` 字串 '0'=Starter、'1'–'4'、節慶字串 id，`unit: null` 時附 `units` 陣列（全冊/複選/自由模式，遊戲退回混合模式：當冊約 70%＋已學冊 30%、只往回複習）；`grade` '01'–'06'（訪客 null）、`gradeBand` 'g12'|'g34'|'g56'、`questions: []`。遊戲**不送** `WUTAI_REQUEST_QUESTIONS`，任務資料內建。
- 遊戲 → 外殼 `WUTAI_GAME_COMPLETE`：`score` 1000 分制（5 任務各 200，答錯扣 20、提示扣 30、下限 80）、`totalCount: 5`、`correctCount` 一次答對任務數、`durationSec` 實際秒數、`wrongItems` 每筆 `{en, zh, book, unit}`。
- 金幣/排行榜/practiceOnly 照外殼統一規則（本年級冊別發幣、過關 +1、Top 50 +10）；熱門活動權重 **×5**（比照密室逃脫/戰棋），之後以 durationSec 實測校準。

## 請 AGY 做的事
1. 建 `WutaiQuestGame.jsx` 外殼包裝：INIT 傳 `unit`/`units` 與 `questions: []`，iframe 載入 `public/games/wutai-quest/index.html`。
2. `Lobby.jsx`「探索解謎」分頁掛入口卡（game-id `wutai-quest`、徽章「任務解謎」、封面用附的 cover），`App.jsx` 路由。
3. `popularActivitiesHelper.js` 註冊 `wutai-quest` 權重 ×5，接進 `LeaderboardView.jsx`。
4. 跑 `npm run lint && npm run build && node scripts/smoke_test.mjs` 全套驗證後推送部署。
5. **回傳小鎮 NPC 聲音參數表**：正式站霧臺小鎮 10 位動物 NPC 現有 voice/pitch/rate 設定，請提供對照表，Muse 套入遊戲內 `NPC_VOICES` 設定（目前為預設值，未與正式站同步，勿假設一致）。

## 任務與教學設計要點
- 分課出題：每筆任務標 book/unit；單元模式一回合當課 3–4＋往回複習 1–2；第 5 冊起每回合恰好 1 個進城大任務（排第一），第 4 冊以下純小鎮。
- 語言比例：1–2 冊中文主線、3–4 冊英文主線＋中文小字、5–8 冊全英文＋「看中文」按需顯示。
- 聽力模板（排除寫與說，只做穩定聽＋讀）：只聽不看英文、重播＋慢速（rate×0.8）不限次不扣分、答錯第二次才顯示英文鷹架、TTS 不可用自動顯示文字不卡死。不開麥克風、不做語音辨識與拼字。
- NPC 聲音：每位綁 gender 對齊挑 voice（女 pitch 1.0–1.3、男 0.75–1.0），中英夾雜切段依序朗讀；地名照原字念（近似音拼法在 Chrome 實聽更怪，已移除），待 iPad 實聽 Kaohsiung 等地名。
- 場景出現誰由任務決定（店員/訪客混池、跨地點重逢），不綁固定店員；解任務時常駐 NPC 退場不遮擋任務物件，任務層最上層。
- 計分國家題只考課本 8 國（Australia、Spain、India、Taiwan、Japan、the UK、Singapore、the USA）；法/義/巴西/北歐只作委託情境，不作計分答案。

## 音效
無 BGM、無音檔。語音為瀏覽器內建 TTS（speechSynthesis，裝置語音庫，iPad 為主設計）。合成音效參數（WebAudio sine oscillator，程式內 `tone(freq,dur,delay)`）：答對 880Hz 0.18s＋1318Hz 0.22s（延遲 0.09s）；答錯 220Hz 0.2s；結算 fanfare 523/659/784/1046Hz 各 0.28s、間隔 0.13s。

## 已驗 / 未驗
已驗（Muse 端）：桌面完整跑回合（含進城搭車三步驟、回鎮、結算）、自由模式往返、抽題模擬（各冊×單元模式數百回合：進城恰好 1、聽力至少 1、不往前跨）、假外殼 INIT unit/units 解析與 GAME_COMPLETE payload、動物園任務 NPC 不遮擋、城市地圖招牌/小汽車百分比對位（桌面＋手機寬度）、第 4 冊中文小字與第 5 冊看中文、TTS 失敗備援。陳陳克 Chrome 實玩整體 OK。
未驗（上站後以訪客 999999 複驗）：真實 iPad 觸控手感、Safari 語音庫實際聲音與 Kaohsiung 原字念法、真實外殼 iframe 嵌入、1180×820 精確版面。城市夜晚圖未產（夜間進城用日間底圖）；船/渡輪/飛機動態層未做（已做高鐵彩蛋＋車流）；美麗島/機場/動物園自由逛為名牌佔位（任務中由角色池出場）。
