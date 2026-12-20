# WutaiVocab 專案全域核心守則與唯一交接入口 (Always-On Agent Rules)

本檔案由 Antigravity 於每次新對話啟動時**自動載入**。進行任何開發或進度查詢前，請優先執行下方第 〇 節「強制開工 SOP」，並嚴格遵守全域鐵律與現況交接總手冊 [`HANDOVER.md`](HANDOVER.md)。

---

## 〇、 每次新對話強制開工 SOP（免等使用者提醒，自動執行）

1. **對齊遠端最新分支**：每次新對話收到第一則涉及本專案開發、除錯、查詢進度或修改檔案的請求時，若工作區乾淨（`git status --porcelain` 為空）且處於可執行狀態，立即執行 `git pull origin main`（保留 `.gitignore` 內之本機 `SAA/`、`tmp/`、`textbook_docx/`）；若處於唯讀／規劃模式或工作區尚有未提交修改，先以 `git status -sb` 與 `git ls-remote origin refs/heads/main` 檢查是否落後並於回覆開頭說明。
2. **核對最新提交（防交接漏記）**：執行 `git log -n 10 --format="%h %ad %s" --date=short`，確認 [`HANDOVER.md`](HANDOVER.md) 最後整理日之後是否有尚未補登之新提交。
3. **主動讀取交接總手冊**：讀取 [`HANDOVER.md`](HANDOVER.md) 頂部公告、第五節「專案現況進度與待辦清單」（開頭近期紀錄與現況狀態表），以及與本次任務直接相關之章節／原始碼（純一般觀念問答不需整份通讀，但凡涉及進度確認、架構設計或程式碼異動必讀）。
4. **開頭一句話回報對齊狀態**：於首次回覆或動手前，簡短回報目前對齊之 `origin/main` 最新 commit 雜湊與是否已同步。

---

## 一、 全域不可妥協之工程鐵律 (Global Guardrails)

1. **學生雲端資料永久保護（嚴禁覆蓋金幣與積分）**：
   - **Supabase 帳號**：`liguyt@wutps.ptc.edu.tw`｜**Project ID**：`fqkdkmcqjswufzbvkram`｜**後台**：https://supabase.com/dashboard/project/fqkdkmcqjswufzbvkram
   - **雙軌聯集融合（Union Merge）**：`src/services/supabase.js` 同時讀寫 `student_profiles` 與 `leaderboard (mode = 'profile-sync')`，永遠以 `Math.max` 取最高金幣 (`coins`) 與探索積分 (`quest_points`)。
   - **學期制保留**：由 `src/utils/semesterHelper.js` 判定學期（2/1～7/31 下學期、8/1～隔年1/31 上學期），整學期保留資料，跨學期自動封存至 `semester_history`。**任何更新嚴禁清空或覆蓋學生資料**。
2. **強制 6 階段全自動防回歸測試（杜絕改 A 壞 B、免除人工重測）**：
   - 任何程式碼變更後、推送前，**必須執行**（含 `npm run lint`，因 Cloudflare Pages CI 部署前會強制檢查 ESLint，`0 errors` 才會進行建置與發布）：
     ```powershell
     npm run lint ; if ($LASTEXITCODE -eq 0) { npm run build } ; if ($LASTEXITCODE -eq 0) { node scripts/smoke_test.mjs }
     ```
   - **以 `$LASTEXITCODE` 判斷 build 成敗**（勿用 `$?`）：PowerShell 的 `$?` 在 stderr 被重導（如 `2>&1 | Select-Object`）時，會把 Vite 警告誤判為失敗而跳過 smoke test。另**勿同時啟動兩個 smoke test**（共用 port 4198，會互相干擾產生假失敗）。
   - 必須 100% 通過 6 大階段：(0) 靜態契約檢查（所有 `soundEngine.xxx()` 必須存在於 `src/services/audio.js`，嚴禁 `if (queue.length === 0) return onBack()` 閃退寫法）、(1) 排行榜、(2) 大廳與教師台、(3) 鷹眼神探、(4) 口說評測、(5) 核心遊戲真實互動點擊/按鍵/開房模擬與檢定館 E2E、(6) 14 款遊戲 × 4 身分全量矩陣。
3. **React 與狀態安全規範**：
   - 嚴禁在 `setState(prev => ...)` updater 函式內執行副作用（如 `soundEngine`、Supabase 廣播、`onBack()`）。
   - 所有遊戲讀取 `settings?.selectedUnits` 必須加空值防禦 `(settings?.selectedUnits || [])`。
4. **Git 推送規範**：
   - 正式生產環境為 Cloudflare Pages (`https://wutaivocab.pages.dev`，綁定 `origin/main`)。
   - 日常更新推送至 `origin`（`dev` 與 `main`）；除非 Mark 特別指示，避免日常頻繁推送 `vercel` 以免耗盡免費建置配額。
5. **高階繪圖 API 額度透明化與詢問機制（嚴禁擅自降級隱瞞）**：
   - 當呼叫高階繪圖生成工具（`image-generator` / `gemini-3.1-flash-image`）遇到配額上限（HTTP 429 `RESOURCE_EXHAUSTED`）時，**必須第一時間主動回報 Mark**。
   - 回報內容必須明確包含發生時間、預計重置時間，且**嚴禁在未獲授權前擅自退回使用低階/程序化 SVG 向量圖取代**。
6. **本機 ↔ 雲端無縫交接規範（`origin/main` 唯一交棒站）**：
   - **開工必拉**：無論在本機（Windows 桌面工作區）或雲端（Cloud Agent）啟動工作，一律依**第 〇 節強制開工 SOP**執行 `git pull origin main`（勿覆蓋本機 `SAA/` / `tmp/`），對齊最新 [`HANDOVER.md`](HANDOVER.md)。
   - **大檔留本機**：`SAA/`、`tmp/`、`textbook_docx/` 等原始大檔列於 `.gitignore` 僅留本機（或聊天附件上傳），只提交壓縮切好的 `public/assets/`、`public/audio/` 小檔與程式碼。
   - **收工必推**：完成驗證並更新 [`HANDOVER.md`](HANDOVER.md) 第五節進度表後再 `git push origin main`，確保跨環境切換零斷層。
7. **本機預覽主動啟動與一鍵網址規範**：
   - 當使用者詢問或需要本機預覽新功能時，**主動啟動背景預覽伺服器**（如 `npm run dev -- --host 127.0.0.1 --port 5173` Daemon 或開啟內建瀏覽器面板），並於回覆中直接提供**一鍵直達網址**（含對應 `?view=...` 與試卷參數），免去使用者手動切換目錄與下指令。
8. **UI 異動三同步強制規範（中英雙語／日夜版／手機極簡自適應）**：
   - 凡**新增、修改或刪除任何 UI 介面**（包含 2D 全站頁面與彈窗、**3D 霧臺小鎮 (`?view=town-3d`) HUD／場景標籤／商店背包**、**教師控台與派發任務／任務牆**等所有新增功能），一律強制同步落實以下三項檢視（純後端／純邏輯無 UI 異動者除外）：
     - **中英雙語（i18n）**：所有看板、按鈕、標題、下拉選項、任務文與提示 Toast，必須接入 `src/context/I18nContext.jsx`（`useI18n()` 的 `t` / `lang` 切換）提供繁中與英文雙語顯示與即時切換，嚴禁寫死單語文字。
     - **日夜版（Dark Mode）**：所有文字、底色、邊框與玻璃擬態需同時具備 `dark:`（或 3D 主題隨動）配色且維持對比度。
     - **手機極簡自適應（`< 640px`）**：精簡非必要標題／副標與輔助鈕，確保單排不溢出、不重疊。
9. **新遊戲定稿「五項收尾連動」強制檢核清單（免等使用者提醒）**：
   - 凡**新增或定稿任何遊戲模式**（含寫入交接與使用說明時），必須主動一次檢核並補齊以下五項（不適用者亦須於交接明確標註排除理由）：
     - **排行榜連動**：接入 `HonorSubmissionCard`、`LeaderboardView`（`CONSOLIDATED_GAME_MODES`／分榜歸類）與 `TeacherHub` 成績查詢，明確區分合格上榜範圍與純練習模式。
     - **金幣與探索積分發放**：確認正常完賽呼叫 `addCoins`／`addQuestPoints`（符合防刷／每日上限規範；2P 同機維持零金幣、零積分、不計連線勝場榜）。
     - **八冊秘典星級連動（10% 書本點亮）**：檢查 `src/utils/grimoireHelper.js` 之 `GRIMOIRE_GAME_MODES` 與 `mapModeToGrimoireId()`，確認是否納入單冊 3 星／10% 點亮計算、跨年級／純練習過濾邏輯與 `recordGrimoireStar` 實際可寫入（避免新遊戲定稿後長期回傳 `null` 卻無說明）。
     - **今日冒險與使用說明**：依定位決定是否納入 `dailyAdventureHelper.js`，並同步更新 [`HANDOVER.md`](HANDOVER.md) 第五節進度表與 [`docs/USER_MANUAL.md`](docs/USER_MANUAL.md)。
     - **自動化防回歸驗證**：推送前通過 `npm run lint`、`npm run build` 與 6 階段 `node scripts/smoke_test.mjs`。

---

## 二、 唯一交接文件與創作用劇本索引

- **唯一專案交接與開發規格總手冊**：[`HANDOVER.md`](HANDOVER.md)
  - 涵蓋：全站 7 大主館與 14 款遊戲現況、歷次錯誤嘗試與避坑清單（Postmortems）、題庫擴充／SAA 截取／找不同出圖 SOP、現況待辦進度與常用驗證指令。
- **非交接性質之微電影創作劇本（供影音創作參考）**：
  - [`docs/MIA_AND_BEN_HALLOWEEN_SCRIPT.md`](docs/MIA_AND_BEN_HALLOWEEN_SCRIPT.md)
  - [`docs/SNOWY_PEAK_BISTRO_SCRIPT_BIBLE.md`](docs/SNOWY_PEAK_BISTRO_SCRIPT_BIBLE.md)
