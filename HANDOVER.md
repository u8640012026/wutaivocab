# 霧臺國小英語自主學習宇宙 (WutaiVocab 2.0) — 單一現況交接總手冊

> **最後整理**：2026-12-31（《霧臺軟陶家園 / Wutai Clay Haven Lab》`?view=haven-lab` 魯凱文化環境細節大擴充：Blender 5.2 離線精雕 19 件軟陶 `.glb`（新增跨溪原木拱橋、傳統大鞦韆、高腳小米穀倉、神山愛玉棚架、高山咖啡、曬小米架、石板桌椅、百步蛇石碑、山泉竹管、山蘇苔石＋圓石踏步小徑）＋貓咪真實 BFS 尋路走門口與木橋絕不穿牆＋全螢幕毛玻璃 `<` 收合介面）  
> **正式環境**：[https://wutaivocab.pages.dev](https://wutaivocab.pages.dev)（Cloudflare Pages 綁定 `origin/main`）  
> **Supabase**：帳號 `liguyt@wutps.ptc.edu.tw`｜Project ID `fqkdkmcqjswufzbvkram`｜[後台](https://supabase.com/dashboard/project/fqkdkmcqjswufzbvkram)

---

> **PRIORI 題庫驗收交接（進行中）**：請先讀 [題庫驗收規範](docs/PRIORI_QA_SOP.md) 與 [驗收進度／疑點](docs/PRIORI_QA_PROGRESS.md)。112–114 曾通過部分自動測試與抽核，尚未依新規範逐卷完成內容驗收；不得宣稱全數驗收通過。

> **110 年裁圖修正**：五數 Q3 附圖補完整 A–E，五英 Q25 附圖補回 Kevin／May；兩圖使用 `_v2` 檔名避開快取，詳見 `docs/PRIORI_QA_PROGRESS.md`。使用者確認六數 Q8 按現有題目通過。

## 一、 全域不可妥協之工程鐵律

1. **學生雲端資料永久保護（嚴禁覆蓋金幣與積分）**：
   - [`src/services/supabase.js`](src/services/supabase.js) 同時讀寫 `student_profiles` 與 `leaderboard (mode = 'profile-sync')`，一律採 **Union Merge（`Math.max` 取最高金幣 `coins` 與探索積分 `quest_points`）**。
   - [`src/utils/semesterHelper.js`](src/utils/semesterHelper.js) 依學期（2/1～7/31 下學期、8/1～隔年1/31 上學期）整學期保留成績，跨學期自動封存至 `semester_history`。**任何更新嚴禁清空或覆蓋學生資料**。
2. **強制 6 階段自動化防回歸測試（每次程式碼變更後、推送前必跑）**：
   - Windows PowerShell：
     ```powershell
     npm run build ; if ($LASTEXITCODE -eq 0) { node scripts/smoke_test.mjs }
     ```
   - Linux / Bash：
     ```bash
     npm run build && node scripts/smoke_test.mjs
     ```
   - PowerShell **必須以 `$LASTEXITCODE` 判斷 build 成敗（勿用 `$?`）**；**嚴禁同時啟動兩個 `smoke_test.mjs`**（共用 port 4198 會互相干擾）。
   - 6 階段內容：`[0/6]` 靜態契約（`soundEngine.xxx()` 存在於 `src/services/audio.js`、禁 `if (queue.length === 0) return onBack()`、課本 1,989 題 & SAA 113–115 契約）→ `[1/6]` 排行榜 → `[2/6]` 大廳與教師台 → `[3/6]` 鷹眼神探 → `[4/6]` 口說評測 → `[5/6]` 核心遊戲互動與檢定館 E2E（含 SAA 113/114）→ `[6/6]` 14 款遊戲 × 4 身分（56 組）零崩潰。
3. **React 與音訊狀態安全規範**：
   - 嚴禁在 `setState(prev => ...)` updater 內執行副作用（如 `soundEngine`、Supabase 廣播、`onBack()`）。
   - 所有遊戲讀取 `settings?.selectedUnits` 必須加空值防禦 `(settings?.selectedUnits || [])`。
4. **Git 推送與生態系保護規範**：
   - 日常更新一律推送 `origin`（`dev` / `main`），**除非 Mark 特別指示，嚴禁日常執行 `git push vercel`**（會耗盡 Vercel 建置配額）。
   - **霧臺三大專案生態**：
     - `wutaivocab`：本專案（`https://wutaivocab.pages.dev`，Cloudflare Account ID `4cd48161aad48dd1884b350e37ba7c75`）。
     - `classqna`：課堂抽籤與問答系統（`https://classqna.pages.dev`）。
     - `wutpsdata`：校務管理系統（`https://wutpsdata.pages.dev`）；其 LINE LIFF Webhook 與日曆 API 運行於 Vercel Serverless（`api/line_webhook.js`, `api/calendar.js`），**絕不可更改或刪除該 Webhook 指向**。
5. **高階繪圖 API 429 額度透明化鐵律**：
   - 呼叫高階生圖工具遇 HTTP 429 `RESOURCE_EXHAUSTED` 時，必須第一時間回報發生時間與預計重置時間，**未獲 Mark 明確同意前嚴禁擅自退回低階／程序化 SVG 取代**。
6. **本機 ↔ 雲端無縫交接規範（`origin/main` 唯一交棒站）**：
   - **開工必拉**：無論於本機或雲端啟動作業，動手前必先執行 `git pull origin main`（保留本機 `SAA/` 與 `tmp/`），對齊最新狀態。
   - **大檔留本機**：`SAA/`、`tmp/`、`textbook_docx/` 等原始大檔列於 `.gitignore` 僅留本機，只提交裁切壓縮後之 `public/assets/`、`public/audio/` 與程式碼。
   - **收工必推**：通過 `build` + `smoke_test.mjs` 後更新第五節進度表並 `git push origin main`，確保下次換邊無縫接軌。
7. **新遊戲定稿「五項收尾連動」強制檢核清單（同步 [`AGENTS.md`](AGENTS.md)）**：
   - 凡**新增或定稿任何遊戲模式**，必須主動一次完成以下五項檢核並回報結果（不適用者亦須於第五節明確標註排除理由）：
     - **排行榜連動**：接入 `HonorSubmissionCard`、`LeaderboardView` 與 `TeacherHub` 模式查詢，區分合格上榜與純練習模式。
     - **金幣與探索積分發放**：確認完賽核發 `addCoins`／`addQuestPoints`（2P 同機維持零金幣／零積分／不計勝場榜）。
     - **八冊秘典星級連動（10% 書本點亮）**：檢查 `src/utils/grimoireHelper.js`（`GRIMOIRE_GAME_MODES`、`mapModeToGrimoireId`）與 `recordGrimoireStar()`，確認是否納入點亮 10% 書本進度及合格條件。
     - **交接與網站使用說明**：視需要納入 `dailyAdventureHelper.js`，並同步更新本檔第五節進度表與 [`docs/USER_MANUAL.md`](docs/USER_MANUAL.md)。
     - **驗證全綠**：通過 `npm run lint`、`npm run build` 與 6 階段 `node scripts/smoke_test.mjs`。

---

## 二、 歷次「錯誤嘗試與避坑清單」(Postmortems & Anti-Patterns)

> 本節完整保留開發過程中曾踩過的實戰地雷，供後續 AI 接手時直接避開：

1. **大 MP3 配 `clipStart/clipEnd` 超過 Cloudflare 25 MiB 上限**：早期將 SAA 113 三個完整 10～30 MB 音檔放進 `public/` 搭配瀏覽器跳轉，超出 Cloudflare Pages 單檔 25 MiB 上限導致整次部署靜默失敗且無法穩定跨瀏覽器尋軌。**解方**：用 FFmpeg 切為每題獨立 `96kbps Mono` 小檔（約 80～150 KB）＋ `0.1s` fade-in/out。
2. **SAA 114 統一 2×2 切圖錯切與選項卡劇透**：`ae71c68` 用統一十字 2×2 切全部 36 組圖片，導致不規則版型（G4 Q20 橫排、G4 Q35 上下雙行、G5 Q15 橫排）嚴重錯切並殘留題號與 `①②③④` 圈號，且文字選項把答案劇透印在卡片上。**解方**：全部 36 組改為獨立 `{ left, top, width, height }` 四座標裁切、選項文字改純 `['(A)', '(B)', '(C)', '(D)']`＋`optionAltTexts`，並加入 Sharp 防白/Entropy/防撞像素門禁與 Contact Sheet 視覺簽核。
3. **遊戲進入時 `if (queue.length === 0) return onBack()` 瞬間閃退**：從大廳點「開始遊戲」進入 `StandardQuiz` / `SpellingGame` 時，首個 render 週期 `queue` 尚未算完，`return onBack()` 會直接踢回大廳。**解方**：等待 `queue.length > 0 && !hasStarted` 再啟動，`smoke_test.mjs [0/6]` 會掃描阻擋。
4. **密室逃脫「0 秒／1 秒通關」異常**：過關呼叫 `addQuestPoints` 更新 `StudentContext.currentStudent`，曾誤將 `currentStudent` 放入 `initCampaign` 依賴陣列，導致通關當下重建關卡把 `timeElapsed` 歸零。**解方**：斷開 `currentStudent` 依賴、加入 `gameStateRef` / `finalTimeRef` 鎖定完賽時間，且資料庫與前端過濾 `<= 1` 秒髒資料。
5. **多人連線對戰 `subscribe()` 後重綁 `presence` 白屏崩潰**：`BattleGame` 選單頁有探測頻道，若未清除就直接重用同名 topic 綁定 `.on('presence')` 會觸發 Supabase SDK 致命例外。**解方**：開房/加入前必先呼叫 `syncEvictChannel(topicName)`；備戰室容器用 `relative min-h-[calc(100vh-64px)]` 不可蓋到全域 `<Header>` 或重複渲染頂列。
6. **貪食蛇吃掉轉向鍵、發光字母糊掉、百步蛇斷節感**：
   - `advanceOneStep()` 漏呼叫 `inputQueueRef.current.shift()` 會讓所有方向鍵與十字鍵失效；手機滑動須於 `touchmove` 跨過 12～18px 門檻即排入（單次滑動僅送一方向）。
   - 字母不可開 `ctx.shadowBlur > 0`（黃暈會糊成光團），須用 900 特粗黑描邊 + 純白/高純金填色，且不可將字母生成在蛇頭前進安全錐形區內。
   - 蛇身不可分開零散繪圖，須用同源母圖 + `buildDenseFilletSpine`（14px 圓弧過渡 + 5px 重採樣）與開局預設 5 節。
7. **打地鼠重開鎖死與計時停擺**：倒數計時 `useEffect` 必須依賴 `[gameState, isPreloading, triggerGameOver]`；重開務必重置 `isTransitioningRef`、`livesRef`、`timeLeftRef`；同題 10 秒未擊中正解扣 1 顆心、斷連擊、扣 10 分。
8. **極速滑卡連點誤扣與雙正解**：180ms 動畫期間必須以 `isSwipingRef` 防抖鎖定；干擾字必須過濾 `w.meaning.trim() !== targetWord.meaning.trim()` 避免中文字義撞車。
9. **手寫塗鴉彈窗遮擋與死板筆順誤殺**：評測結果彈窗必須脫離四線三格容器避免擋住「下一題」；筆畫僅供建議教學，判分須以幾何距離比對未完成部件（允許反向、連筆與合理替代筆順）；須尊重 `settings.alphaMode`（`upper`/`lower`/`mixed`）。
10. **鷹眼神探「缺字空白、DOM 重疊誤觸、重畫兩張全圖穿幫」**：
    - 低年級旋轉按鈕 DOM 矩形易互蓋誤觸，且缺字空白 (`missing`) 為無效熱區 → 已改為 `createNonOverlappingSpotterCircles` 歐氏距離圓形命中區 + SVG 等比縮放 + 4 維度差異 + 系統無襯線字型白名單（左右同位字型鎖死）。
    - 高年級不可分別生成兩張全圖，必以同一張 Base 底圖 +「8 取 5」局部透明羽化補丁 (`public/assets/spotter/patches/`) + Sharp Alpha 通道自動算單一座標真相 (`slot`)；嚴禁人工寫兩套座標，嚴禁在博物館場景放置食物。
11. **課本題庫複本膨脹、硬編碼總數與跨平台 CRLF 坑**：
    - 同冊跨單元複製曾造成 1,728 筆冗餘複本與 7～8 個 `scopes`；經方案 A Prune 後以 `src/data/hereWeGoMcqBank.js` 為唯一來源（舊產生器 `expand_mcq_bank_100_per_book.mjs` 已退役嚴禁再跑）。
    - 嚴禁寫死 `1589`、`1689` 等常數，一律讀取 `CANONICAL_STATS`。
    - 腳本動態載入檔案一律用 `pathToFileURL()`（避免 Windows `c:` 協議報錯），且 SHA-256 先將 `\r\n` 正規化為 `\n`（`.gitattributes` 鎖定 `eol=lf`）。
    - `rollback_canonical_migration.mjs` 僅適用於 1,589 題基準；含 Batch A~D（1,989 題）後禁止回滾覆蓋。
12. **檢定館 Runtime、背包與通行證地雷**：
    - 正式測驗須用 `deadlineAt` 防關分頁無限暫停，並於 `finalizeExam` 完成後才清除快照；僅 `scopeMode === 'curriculum'` 寫入課本排行榜；易錯題複習嚴禁以一般題補滿；Pre-A1 正式卷排除 `W-SCRAMBLE` 與 `S-READ`；`supabase.js` 錯題回報必檢 `{ error }`；精熟快照不得 fallback 至 `questions.length`。
    - 學生背包道具必經 `resolveItemMetadata()`（杜絕「無名快遞紙箱 📦」）；通行證禁止寫死遊戲名單與橫向捲動條（動態讀 `CONSOLIDATED_GAME_MODES` 與 `getInventorySummary`）。
13. **Cloudflare Pages CI 因 `eslint src` 全形空白阻塞部署 & Vercel GitHub Webhook 誤觸發**：
    - `.github/workflows/deploy-cloudflare.yml` 會在 `npm run build` 前先跑 `npm run lint`（`eslint src`），任何 `no-irregular-whitespace`（例如 JSX 文字中的全形空白 `　`）都會讓 Action 在建置前直接中止並跳過 `wrangler pages deploy`；又因 Cloudflare Pages SPA 會以 HTTP 200 回傳舊版 `index.html`，未上線的 `/assets/priori/...` 會靜默回傳 HTML 而非報 404。**解方**：列印預留空寬改用 CSS（如 `<span className="inline-block w-10" />`），且每次推送前必跑 `npm run lint && npm run build && node scripts/smoke_test.mjs`。
    - 同時 Vercel 若曾於 Vercel 後台綁定 GitHub `u8640012026/wutaivocab` 倉庫，即使本機沒有 `vercel` git remote，每次 `git push origin main` 仍會透過 GitHub App 自動觸發 Vercel 建置並消耗免費配額；欲徹底關閉日常自動消耗需於 Vercel Project Settings → Git / Ignored Build Step 設定忽略或中斷連動。
    - 雲端寫入約束與錯誤顯示：`supabase_schema.sql` 原 `chk_leaderboard_week` 寫作 `week >= 1`，但實測線網與 `exam-audit-note`／`priori-record` 皆寫入 `week = 0`；此外 Supabase JS 回傳 `{ error }` 不會自動 throw，必須明確檢查 `error` 並於前端顯示同步失敗提示。

---

## 三、 全站現行架構與各館規格 (`src/App.jsx`)

### 入口首頁 (`src/components/Portal.jsx`) 七大主館 ＋ 今日冒險任務
依序為：**1. 霧臺小鎮 RPG** (`town`) → **2. 英語單字冒險館** (`lobby`) → **3. 雙語聽說探險館** (`langlab`) → **4. 霧臺英語檢定館** (`mcq-exam`) → **5. 自然發音探索館** (`phonics`) → **6. ClassQnA 互動教室** (`classqna.pages.dev`) → **7. 自編英語電子教科書** (`textbook`)。
- **今日冒險任務 (`src/utils/dailyAdventureHelper.js` / `DailyAdventureBanner.jsx` / `DailyAdventureModal.jsx` / `DailyAdventureFloatingPill.jsx` / `DailyAdventureGuideOverlay.jsx`)**：全站跨館導覽與金幣獎勵系統（與校長室小鎮探索委託徹底分流），依年級自動帶入範圍直達縮短體驗版，推廣期測驗題數集中控管於 `DAILY_QUICK_QUIZ_COUNT = 1`，教師 `980000`/`980001` 登入首頁可開全 18 項測試清單。

| 館別 / 模組 | 關鍵原始碼 | 現行核心規範與設計要點 |
| :--- | :--- | :--- |
| **1. 霧臺家園 RPG**<br>& **背包／通行證** | `src/games/town/WutaiTownGame.jsx`<br>`CinemaTheaterModal.jsx`<br>`CurioBackpackModal.jsx`<br>`StudentProfileModal.jsx`<br>`src/utils/inventoryHelper.js` | • **地圖互動**：9 大建築探索、NPC 對話樹 (`DialogueEngine`)、任務板 (`QuestBoardModal`)、商店 (`ShopModal`)、文化典籍 (`WisdomCardModal`, `GrimoireSanctuaryModal`)。頂部 HUD 容器保持 `pointer-events-none`（按鈕設 `pointer-events-auto`）防擋地圖建築點擊。<br>• **山豬影城**：16:9 `youtube-nocookie.com` 無伺服器流量串流，開啟時自動暫停場景 BGM。<br>• **24 格多寶格與通行證**：`resolveItemMetadata` 自動解析 30+ 原民／生活物品並折疊堆疊 (`x10`)，點擊「把玩」觸發音效、英音與文化典故；通行證嚴格維持 768:1024 單頁石板並動態查詢 `CONSOLIDATED_GAME_MODES`。 |
| **2. 英語單字冒險館**<br>(`Lobby` ＋ **14 款遊戲**) | `src/components/Lobby.jsx`<br>`src/games/{spotter,escape,maze,memory,mole,swipe,meteor,snake,sentence,quiz,spelling,handwriting,battle}/` | • **5×2 一頁式整備室與榮譽榜門檻 (`qualifyingBook`)**：一二年級採 `abc` 字母（可切換 `upper`/`lower`/`mixed` 膠囊）；三～六年級需**同冊且（$\ge 20$ 字 或 $\ge 2$ 單元）**方具上榜資格。<br>• **探索解謎**：**密室逃脫**（四大秘境進度即開、複合詞膠囊、秒數鎖定）、**鷹眼神探**（低年級 6 取 3 圓形托盤；中高年級 8 取 5 補丁；放大鏡連按 5 下或 `?view=spotter-test` 進測試工作台）、**字母巡航迷宮**（方向鍵/觸控收集字母）、**星際記憶翻牌**（9 組單字＋2 張神卡共 20 張、全場 8 秒同步流光、`PowerUpCodexModal` 3D 轉盤圖鑑、依全站 `isDark` 自動切換日之章/夜之章卡背）。<br>• **反應競技**：**打地鼠**（60 秒倒數、10 秒未答扣 1 心連擊歸零、3 心歸零結算）、**極速滑卡**（180ms 防抖）、**3D 隕石防衛戰**（`IcosahedronGeometry`＋GLSL 熔岩/大氣著色器、攝影機 `z: 27`、每 50 分得 1 層單一呼吸光罩最多顯示 5 層＋`soundEngine.powerUp()`）、**貪食蛇**（日/夜雙景、330/235/205ms、樣條骨骼 + `inputQueueRef`）。<br>• **詞句試煉與對戰**：**句型積木工坊** (`SentenceBuilderGame`，Batch 1 試玩開放 `abc`＋第 1 冊 `Lv.1`/`Lv.2`、`practiceOnly`)、**單字積木拼裝** (`SpellingGame` 星空寶石積木升級)、**英語聽力試煉** (`StandardQuiz` 4 選 1 聲波搶答＋`0.78x` 慢速＋`onEnd` 啟動 12 秒獎勵條；舊 `?view=quiz-choice` 保留相容並採純練習隔離)、**神筆筆順書寫** (`HandwritingGame` 支援一筆連寫與必要點／橫防漏幾何檢查)、**多人連線對戰** (`BattleGame` 三間固定擂台 PIN `1001~1003`、每房最多 4 人、`EmergencyRaidMeteor` 突襲限 1 顆飛行 + 1 顆排隊＋1.5 秒冷卻＋落點左翼 18%～30%)。 |
| **3. 雙語聽說探險館** | `src/features/langlab/LanguageLabHub.jsx`<br>`MediaBookshelfModal.jsx`<br>`YouTubeClipPlayer.jsx` | • 三大入口：**聽力特訓**（15 題三選一、3 秒自動倒數、`listening_lab` 榜；所有英文選項經 `isValidEnglishSentence` 過濾零漢字）、**口說跟讀**（Web Speech API 雙擊錄音評分回饋卡、`speaking_lab` 榜）、**影音微電影**（`UNIT_VIDEO_LIBRARY` 微秒區間播放暫停選答＋老師原創／歌謠分類，支援現場自訂測試，並含第 3 張直通 `mcq-exam` 卡片）。 |
| **4. 霧臺英語檢定館**<br>& **四大天王排行榜** | `src/games/exam/PureMcqExamView.jsx`<br>`examBlueprint.js`<br>`mistakeReview.js`<br>`src/utils/masteryHelper.js`<br>`src/components/exam/*`<br>`LeaderboardView.jsx` | • **全頁無干擾介面 (`h-[100dvh]`)**：隱藏全域 `<Header />`、零遊戲音效與彩帶，設「第 0 頁測驗說明」按開始作答才計時。<br>• **四軌統一響應式設定骨架與主色**：課本題庫（藍色；手機同頁四列手風琴、iPad 橫向/桌機四欄並排）、SAA 學力檢測（翡翠綠；3 步零捲動 Wizard）、Pre-A1 模擬（紫色；單頁 4 膠囊：正式 30 題限時 35 分 / 綜合 15+15 / 聽 20 / 閱 20）、個人易錯題（玫紅；`全部`/`課本`/`SAA`/`Pre-A1` 篩選與 `10/20/30/全部清空`，嚴禁以一般題補滿，錯題歸零沉底、連對 2 次出庫、清空即提前結算）。琥珀色保留給金幣與提示。<br>• **滾動精熟引擎**：四狀態 `unattempted` → `remedial` → `probation`（錯後連對 1 次）→ `mastered`（累計連對 2 次解鎖，猜對率僅 6.25%）。三大軌道分母：`CURRICULUM_TOTAL_ITEMS = CANONICAL_STATS.canonicalItems`（現 **1,989** 題）、`PRE_A1_TOTAL_ITEMS = 300`、`SAA_TOTAL_ITEMS = 315`。<br>• **金幣核發與四大天王**：課本本年級（或易錯題）且正確率 $\ge 60\%$ 核發 `Math.min(20, Math.round(題數 * 答對率 * 0.4))` 金幣；`LeaderboardView` 呈現「測驗之王 / 金幣之王 / 積分之谷 / 遊戲之王」大武山四聯手風琴與課本檢定三累計榜（`mcq-king`, `mcq-diligent`, `mcq-accurate`）。 |
| **5. 自然發音探索館** | `src/features/phonics/PhonicsBoard.tsx` | • 互動式磁性拼讀板（Blending Board）、音標庫 (`SoundBankModal`)、兩種發音模式（`phoneme` 純音素 vs `word` 錨定單字）、自訂音標卡 (`phonics_custom_cards`)、測驗模式 (`QuizView`)，語系與日夜主題與主站雙向即時同步。 |
| **6. 自編英語電子教科書** | `src/components/TextbookViewer.jsx` | • 嵌入 Heyzine 48 頁翻頁書並提供章節目錄快捷跳轉（Cover / Alphabet / U1–U5 / Review / Audio Hub），右側/底部抽屜內建 0.85x 初學者語速 Web Speech 朗讀清單與自訂英句即時發音。 |
| **7. 全域載入條／教師後台／閒置保護** | `src/components/ui/GamePreloader.jsx`<br>`PreloaderShowcase.jsx`<br>`TeacherHub.jsx`<br>`InactivityGuard.jsx` | • **GamePreloader**：最短展示 1.2 秒＋300ms 淡出，`Image.decode()` 實測進度＋中英格言 (`forestQuotes.js`)；4 常態守護神獸（雲豹、黑熊、野豬、水鹿）＋12 月份節慶限定角色（當月 32% 優先登場），禁 Emoji 降級；展示台路由 `?view=preloader-showcase`。<br>• **TeacherHub**（密碼 `wt7902230`，快捷鍵 `Ctrl+Shift+A` / `Ctrl+Alt+T` 或 ErrorBoundary ⚠️ 連點 5 下）：含 7 大分頁（題庫管理、成績異常管理、精熟熱力圖 `TeacherMasteryAnalytics`、試題檢核區 `ExamAuditZone`、對戰擂台監控、系統體檢、全校公告廣播），並可直達 `PreloaderShowcase` 與 `?view=zoom-showcase`。<br>• **InactivityGuard**：單人互動模組 45 分鐘無操作預警 60 秒後自動返回大廳。 |

---

## 四、 資料建置與擴充標準 SOP

1. **課本題庫擴充（`src/data/hereWeGoMcqBank.js`）七大命題鐵律與配比**：
   - **架構契約**：唯一 Canonical（`isCanonical: true`）、`scopes.length <= 2`、7 選項（`options.length === 7`）、正解固定 `answer: 0`（施測動態 $C^6_3$ 抽樣洗牌）、空格統一 6 底線 `______`、禁 `..` 雙句點；**UI 嚴禁寫死總題數**，一律讀取 `CANONICAL_STATS`。
   - **內容紅線**：禁用六大萬用樣板句（`See you later.` / `Have a nice day!` / `You're welcome.` / `It is over there.` / `Go straight.` / `Turn left.`）；無性別線索禁同現 `He/She`、`His/Her`；`V-MEAN` 必須為英文語境填空（禁「X 的中文意思是什麼」翻譯題）；`R-COMP` 短文嚴格 30～50 字；`L-WORD` / `L-RESP` 使用固定中文題幹、英語逐字稿僅存 `media.audioText`。
   - **每冊 +50 題黃金配比**：`L-WORD: 8` / `L-RESP: 8` / `V-MEAN: 10` / `G-MC: 10` / `G-CTX: 6` / `R-COMP: 8`。
2. **Pre-A1 審題與題庫（`src/data/exam/tmePreA1Bank.js`, 300 題）**：
   - `W-SCRAMBLE`（60 題，對應十大基礎句型積木架）與 `S-READ`（36 題）只供專題特訓，正式 30 題卷（35 分鐘、及格 70%）嚴格配置 15 聽力 + 15 閱讀/字彙；超綱字需降級為國小核心詞或於文末加註 `*` 中文；6 個誘答必須語意互斥（如 `playground` 不可配 `park` / `school`）。
3. **教育部 SAA 官方考古題標準截取 SOP（`src/data/exam/saa/`）**：
   - **不變規則**：`track: 'ministry-assessment'`, `sourceType: 'official'`, `sourceStatus: 'published'`, `preserveOptionOrder: true`, `reviewed: true`；每卷 35 題（Q1–15 聽力、Q16–35 閱讀）；同 `groupId` 每題必須持有 100% 相同 `passage` 物件 (SSOT)；四選一答案精確對照官方答案表；圖片型選項拆為獨立 4 張 WebP `_a.._d.webp` 並配 `options: ['(A)','(B)','(C)','(D)']` 與 `optionAltTexts`。
   - **圖片與 Pixel Gate**：Poppler (`pdftoppm -jpeg -r 110`) 依真實頁面尺寸動態縮放座標 → Sharp 裁切 WebP q92（不規則版型採獨立四座標、產出 Contact Sheet 目視驗收）；契約門禁檢查 `width/height >= 80`、非白像素 `>= 2%`、Entropy `>= 0.8`、SHA-256 唯一且全局成對差異維持 `>= 1%`（若遇極相似電子數字選項如 `saa-115-g4-24` 之 `11:14` vs `11:40` 差異 `0.76%`，應於腳本採**明確例外清單**控管，嚴禁全局降門檻）。
   - **音訊切檔與人工抽聽**：FFmpeg 加入 `0.1s` 淡入淡出與 `96k` Mono 輸出，並保留至少一次人工抽聽紀錄確認語意切點正確（自動化測試僅驗證存在性與解碼可播性）：
     ```bash
     ffmpeg -y -ss {start} -to {end} -i full.mp3 \
       -af "afade=t=in:ss=0:d=0.1,afade=t=out:st={dur-0.1}:d=0.1" \
       -vn -map_metadata -1 -c:a libmp3lame -b:a 96k -ar 44100 -ac 1 out.mp3
     ```
4. **鷹眼神探出圖與 AI 微電影規範**：
   - **找不同**：依五級單字金字塔選詞（Unit 1～4 主字 > Starter/Festival > Phonics 具象名詞 > 國小 300 字 > GEPT Kids 685 字）；先討論再出圖；變異采 Base + 8 取 5 透明補丁 + Sharp Alpha 自動標定 `slot`。
   - **微電影 & 歌謠**：YouTube 不公開＋允許嵌入＋`unitVideoQuestionData.js` 寫入影片 ID 與起訖秒數（劇本草稿保留於 `docs/MIA_AND_BEN_HALLOWEEN_SCRIPT.md` 與 `docs/SNOWY_PEAK_BISTRO_SCRIPT_BIBLE.md`）。

---

## 四之二、 新遊戲全站串接完整檢核清單 (New Game Integration Checklist)

> **強制規則**：每次新增任何遊戲（無論由哪一位 AI 或開發者製作，包含獨立 3D/Canvas/Iframe/Shadow DOM 遊戲），**定稿推送前必須逐條勾核下列 10 大項目**；凡刻意排除不接者（例如純課堂投影或 2P 同機對戰），必須於第五節明確寫出排除理由，嚴禁遺漏。

| # | 串接項目 | 必改／必查檔案 | 關鍵規範與常見地雷 |
| :---: | :--- | :--- | :--- |
| **1** | **站內路由與載入防呆** | `src/App.jsx` | 加入 `VALID_VIEWS`、`lazy` 載入、`hideGlobalHeader` 條件，並傳遞 `words`、`settings`、`qualifyingBook`、`isWordsLoading`、`onBack`。直連網址時若 `words` 尚未載入完畢須顯示 loading 或備援 `FALLBACK_WORDS`，嚴禁閃現「無單字」錯誤頁或 `if (queue.length === 0) return onBack()`。 |
| **2** | **單字館整備室入口** | `src/components/Lobby.jsx` | 新增遊戲卡片、`GAME_SPOTLIGHT_ART` 封面圖、子模式／賽道切換（記憶於 `localStorage`）、`handleStartGame` 帶入 URL 參數，底部顯示真實英雄榜上榜資格（勿殘留「不上榜」假字樣）。 |
| **3** | **低中高年級分級題庫** | 遊戲題庫模組 / `src/utils/bridgeQuestionEngine.js` | 遵守空值防禦 `(settings?.selectedUnits || [])` 與 `FALLBACK_WORDS` 保底：<br>• **一、二年級 (`abc`)**：一年級大寫、二年級大小寫混合（依遊戲特性採字母認讀／大小寫配對／順序填空，避免無襯線 `I` vs `l` 互擾）。<br>• **三年級（Book 1–2）**：所選單元單字（英選中＋中選英／聽音辨字）。<br>• **四年級（Book 3–4）**：單字（中英雙向）＋辨拼字／找錯字＋輕量短答案克漏字。<br>• **五、六年級（Book 5–8）**：單字＋辨拼字／找錯字＋較高比例句子克漏字（小選項牌遊戲如賽車須過濾短選項 $\le 10$ 字元、中文 $\le 6$ 字）。 |
| **4** | **成績結算與防作弊** | `src/components/HonorSubmissionCard.jsx` | • 若遊戲使用 **Shadow DOM** 或 **iframe**，`HonorSubmissionCard` 必須掛載在 **外層正常 React DOM**（否則 Tailwind、`dark:` 與 `StudentContext` 會失效）。<br>• **嚴格區分 `score`（排行分數）與 `correctCount`/`totalCount`（真實答對率與八星書評星）**；答對 0 題時 `score` 須為 `0` 防 0 分混上榜。<br>• 短局／長局或不同題數模式（如 10 題 vs 20 題）須分開 `mode` 字串避免混榜；跨冊／教師帳號／每日快跑短局須設 `practiceOnly={true}` 隔離。 |
| **5** | **金幣與探索積分** | `HonorSubmissionCard.jsx` / `studentIdHelper.js` | 確認字母模式 `mode` 以 `-abc` 結尾（或傳 `book="abc"`），使 `isAlphabetGameMode()` 自動認可一、二年級金幣資格；跨年級自動為純練習不發幣；2P 同機維持零金幣、零積分。 |
| **6** | **排行榜、教師台與通行證** | `LeaderboardView.jsx`<br>`TeacherHub.jsx`<br>`StudentProfileModal.jsx` | • `LeaderboardView`：於對應館別加入新榜與 `modeKeys`，並加入 `arcadeTrackIds` 計入「遊戲之王」。<br>• `TeacherHub`：於 `GAME_MODES` 補齊所有單字與 `-abc` 模式代碼供教師查核／清理異常成績。<br>• `StudentProfileModal`：補齊戰績圖示對照。 |
| **7** | **八冊秘典 10% 點亮** | `src/utils/grimoireHelper.js` | 於 `GRIMOIRE_GAME_MODES` 註冊該遊戲，並於 `mapModeToGrimoireId()` 映射其所有子模式前綴（同遊戲之短／長子模式可共用同一個秘典項目，任一達 3 星即點亮 +10%）。 |
| **8** | **今日冒險與 20–40 秒簡易短局** | `src/utils/dailyAdventureHelper.js` | 於 `DAILY_ADVENTURE_POOL` 新增任務並於 `DAILY_TASK_MODE_PREFIXES` 補齊所有 `mode` 前綴防漏判；遊戲須偵測 `settings?.dailyAdventureQuick` 自動啟動 20–40 秒短局體驗（`practiceOnly={true}` 不汙染正式榜），完賽經 `HonorSubmissionCard` 自動核銷領 +5 金幣（且正常遊玩時若命中當日任務亦自動認列）。 |
| **9** | **熱門活動 Top 5 權重** | `src/utils/popularActivitiesHelper.js` | 依**單局平均耗時**於 `POPULAR_ACTIVITY_CATALOG` 註冊並補齊 `mapModeToActivityId()`（**並非單人一律為 1**）：<br>• **短局類（30–60 秒）→ 權重 `×1`**（打地鼠、滑牌、隕石、貪蛇、投籃、城堡、射箭等）。<br>• **中局類（約 1.5–3 分鐘）→ 權重 `×3`**（足球、3D 賽車、翻牌、迷宮、找不同、拼字、聽力、手寫等）。<br>• **長局深度類（3–5 分鐘以上）→ 權重 `×5`**（密室逃脫、戰棋、小鎮任務、正式檢定）。 |
| **10** | **UI 三同步、裝置與防回歸** | `scripts/smoke_test.mjs`<br>`HANDOVER.md`<br>`docs/USER_MANUAL.md` | • 檢查中英雙語 (`I18nContext`)、日夜版 (`ThemeContext`)、手機 `<640px` 與 iPad 橫直向排版、WebAudio 釋放與音量靜音、單檔 `< 25 MiB`。<br>• 加入 `smoke_test.mjs` 的 `ALL_GAME_IDS`（`[6/6]` 4 身分矩陣）與 `[5/6]` E2E 實測，推送前跑過 `npm run lint` → `npm run build` → `node scripts/smoke_test.mjs`，並更新交接與使用手冊。 |

---

## 五、 專案現況進度與待辦清單 (Current Status & Next)

- **2026-12-31 《霧臺軟陶家園 / Wutai Clay Haven Lab》獨立直連本機試玩版上線（`https://wutaivocab.pages.dev/?view=haven-lab`，未列入首頁／大廳）**：
  - **定位與免登入本機存檔**：純前端獨立試玩沙盒（[`havenEngine.js`](src/games/haven/havenEngine.js)、[`havenClay3D.js`](src/games/haven/havenClay3D.js)、[`WutaiHavenLab.jsx`](src/games/haven/WutaiHavenLab.jsx)，lazy 掛載於 [`App.jsx`](src/App.jsx) `?view=haven-lab`）；每人開啟直連網址即於各自手機／iPad／電腦本機 `localStorage` 獨立建造（藍圖 JSON 僅約 `2.3 KB`），支援「示範家園／清空重蓋／複製純參觀分享連結（免 Supabase 直接將 2.3 KB 藍圖壓入 `?world=` 網址快照，對方點開自動進入唯讀欣賞模式：可旋轉 90°、縮放、掀屋頂、切日夜、不可改建且絕不覆蓋參觀者自己的本機存檔）」。依獨立預覽沙盒定位，**刻意不接 Supabase 寫入、排行榜、金幣、探索積分、八冊秘典、今日冒險或熱門活動**，待實機手感定稿後再評估正式綁定學號雲端家園。
  - **核心規則與反機械化 3D 軟陶技術（0 Banana 額度）**：
    - **Blender 5.2 離線精雕 19 件魯凱軟陶 `.glb`（[`scripts/haven_clay_models.py`](scripts/haven_clay_models.py) → `public/assets/haven3d/*.glb`，0 Banana 額度）**：霧臺櫻花樹、層疊圓瓣山林樹、立體心形凹脈水芋、三色紅藜果穗、金黃垂穗小米、六瓣野百合、雙層石板火塘、四柱暖光石板燈籠、原木墩座魯凱陶壺，以及新增之**傳統四柱大鞦韆、高腳防鼠小米穀倉、前庭石板桌椅組、百步蛇紋石板碑、神山愛玉棚架、霧臺高山咖啡叢、曬小米竹架、山蘇苔石叢、跨溪原木小拱橋（自動依兩岸方向架於溪水）、山泉引水竹管**，另補齊**圓石踏步小徑**（室內家具則留待未來開放擴建地塊再登場）。
    - **自然非機械地貌與滴膠溪流**：`14×14` 統一 `±1` 平滑軟陶斜坡（上面有建築／柵欄／作物／木橋／踏石時嚴格鎖定禁止改地貌、須先拆除）；採連續細分曲面＋空間曲折變形（Organic Domain Warping）打造自然彎曲 S 形透明滴膠溪岸、水底與岸邊鵝卵石、前崖滴膠瀑布與白浪泡，空草地自動隨機長出深綠三葉小草與小花，高台石板前自動長出雙層小石階。
    - **建築、農田、無穿牆 BFS 小貓與全螢幕毛玻璃介面**：學生只管石地板、自動連牆補轉角石板牆（含深灰縫核心、自動補原木直柱與橫樑）、門口、木百葉窗戶、跨溪木橋、踏石小徑與一鍵整座微歪瓦片屋頂（`👁️ 掀開屋頂` 浮起暖金半透明透視室內隔間）；矮木柵欄圍成封閉區自動翻耕成肥沃農地才可種作物；依環境自動衍生軟陶生態（皆不可選取、點擊即跳動移動到下一個點）——**草地達 12 格出現白天彩蝶／夜晚螢火蟲、水域有游動小魚、白天高空盤旋小鳥（夜晚歸巢消失）、房屋前庭出現多數時間打盹休息且循真實 BFS 尋路走門口與木橋、絕不穿牆的軟陶橘白小貓**；頂部改採全螢幕毛玻璃 `<` 收合抽屜＋獨立家屋返回鍵（零 Emoji），支援手機直橫放與 iPad 自適應。
  - **驗證**：[`scripts/test_haven_engine.mjs`](scripts/test_haven_engine.mjs) 通過、`npm run lint`（0 errors）、`npm run build`（獨立分塊 `25.32 KB` gzip）與 6 階段 `smoke_test.mjs` 全綠。

- **2026-12-31 雙爪夾娃娃機 & 極地草原推句大賽：教師機統一驗證、推磚連線房補齊、兩遊戲題單增刪改移全面修復**：
  - **教師機密碼統一與 Bug 修復（[`teacherAuthService.js`](src/services/teacherAuthService.js) / [`ClawActivity.jsx`](src/features/teaching/claw/ClawActivity.jsx) / [`PushActivity.jsx`](src/features/teaching/push/PushActivity.jsx)）**：
    - 兩款遊戲雲端開房／教師機接手統一採用**與全站「教師工作台／980000 最高管理」相同的密碼**（經 `verifyClassroomTeacherPasscode()` 呼叫 Supabase `wutai_teacher_auth_login` 簽發 `rpcToken` 送 `wutai-claw-do` 驗證，非獨立數字 PIN）。
    - 修復 `ClawActivity` 誤判 `auth?.ok`（實際為 `auth?.success`）、`PinForm` 硬限 `maxLength={8}`/`numeric` 截斷密碼且 `/claw-api/claim` 前未驗證簽發 `rpcToken`；修復 `PushActivity` 誤把 `{ success, error }` 物件當布林值放行。已登入教師身分者可直接一鍵開房與接手，學生加入頁亦支援「我是老師（接手教師機）」。
  - **極地草原推句大賽連線房接通（[`PushActivity.jsx`](src/features/teaching/push/PushActivity.jsx)）**：
    - 補齊 `lobby`/`ready` **多人候場大廳**（房號、連線狀態、紅藍雙 QR、即時加入名單、人數不足提示、結束連線房）、`sessionStorage` 重整斷線續接、遠端教師機（`remote`）全螢幕控場台與大屏「接回教師控制」鈕，並修正結算畫面誤顯示 `demoDeck` 解答問題及「開連線房」未驗證時自動彈出輸入視窗。
  - **兩款遊戲題單「增、刪、改、移」全面檢修（[`claw-options.mjs`](scripts/claw-options.mjs) / [`TeacherDesk.jsx`](src/features/teaching/claw/TeacherDesk.jsx) / [`push-room.mjs`](scripts/push-room.mjs) / [`PushTeacherDesk.jsx`](src/features/teaching/push/PushTeacherDesk.jsx)）**：
    - **推磚**：修復 `handleMoveDeck` 誤送 `op: 'bank'` 導致已出題重複累加（改送 `op: 'order'`）；新增單題**行內編輯（`replace`）**、**插到下一題／加到最後（`insert`）**、明確標記已出／本題鎖定；Demo 編輯不再重置 `demoIndex`；`op: 'bank'` 自動夾限至 60 題上限。
    - **雙爪**：題數下限由 `10` 放寬至 `1`（解決預設 10 題房完全不能刪除題目）、允許尾端 `insert`（`index === deck.length`）、每列補齊直接 `▲ / ▼ / 編輯 / 刪除` 與頂部 `＋ 新增題目`（不再鎖死於勾選公開顯示）、拖放防呆禁止移入已鎖定題、上移／下移選取高亮跟隨、任一待出階段皆可載入本機題單。
  - **驗證**：`node --test scripts/push-room.test.mjs scripts/claw-room.test.mjs scripts/claw-classroom.test.mjs` **35/35**、`npm run lint` 0 errors、`npm run build`、`smoke_test.mjs` **6/6** 通過，並重新部署 `wutai-claw-do` Worker 上線。

- **2027-01-01 《ArciVilla · 陶境》Phase 1 體驗升級 ＋ 獨立交接區建立（`?view=haven-lab`）**：
  - 獨立專案代號 **`ArcV` / `arcivilla`**（暫定英文名 `ArciVilla`、中文名 `陶境`，正簡同形，未來預計拆分至獨立 GitHub／Cloudflare／Supabase 商轉）；所有規格與可商用授權清冊統一維護於獨立交接區 [`docs/arcivilla/HANDOVER.md`](docs/arcivilla/HANDOVER.md) 與 [`docs/arcivilla/ASSETS_LICENSE.md`](docs/arcivilla/ASSETS_LICENSE.md)。
  - **Phase 1 已完成**：純觀賞／建造模式分離（30 步 Undo／移動視角／收合抽屜）、5 時段光影（`dawn/day/golden/evening/deep_night`＋`rimLight`＋`AdditiveBlending` 柔光暈）、彩蛋生態微調面板（存 `localStorage`）、純前端明信片工坊（4 構圖縮圖、SIL OFL 字型留字、5 色粉彩塗鴉、唯讀 QR Code、PNG 下載／原生分享）。通過 `npm run lint`（0 errors）、`npm run build` 與 6 階段 `smoke_test.mjs`。

- **2026-12-31 《3D 極速賽車》全站正式串接定稿 ＋ 視覺／音效升級 ＋ 獨立「新遊戲全站串接檢核清單」上線（`sunset-city`）**：
  - **三賽道站內整合（`SunsetArena.jsx` / `Lobby.jsx` / `App.jsx` / `solarRace.jsx` / `flightRace.jsx`）**：於單字館 → 競技殿堂「3D 極速賽車」整備室直接提供三組賽道切換：**🌅 夕陽之城（10 題・102s）**、**🪐 太陽系之旅（10 題・102s）**、**🚀 追日飛行（20 題・206s 夕陽→飛躍斷橋→太陽系）**，皆於站內完整掛載 `StudentContext`、`words`、`settings` 與 `qualifyingBook`（原 `/flight/`、`/solar/`、`/skyline/` 獨立頁同步保留供書籤相容）；修復直連網址於 `words` 尚未載入完成時閃現無單字頁問題。
  - **低中高分級小路牌題庫（`src/games/skyline/vocabulary.js`）**：針對高速小答案牌特化（英文選項 $\le 10$ 字元、中文 $\le 6$ 字）：一年級純大寫字母順序填空（`A ___ C`）、二年級大小寫混合字母順序填空（避開 `I`/`l` 互擾）；三年級採中英／英中雙向短單字；四年級採中英雙向單字＋辨拼字／辨錯字＋短答案句子克漏字；五、六年級提高短答案句子克漏字比例（自 `HERE_WE_GO_MCQ_BANK` 各冊 43–90 題短答案克漏字依所選單元／同冊動態抽題）。
  - **視覺對比與特色音效升級（`skyline/Game.jsx` / `flight/Game.jsx` / `cockpit.js` / `car.js` / `style.css` / `mixer.css` / `sound.css`）**：
    - 全三條賽道全面接入 `cockpit()` 引擎聲／風切聲／換道立體聲／碰撞碎裂／`Mixer` 獨立音樂與音效混音器（夕陽 10 題播前半段 Afterglow、太陽系 10 題從 104s 切入後半段 Solar Flight、追日 20 題無縫全曲），並新增**連擊漸升五聲音階＋雙層渦輪音**與**抵達終點慶祝號角**。
    - 視覺新增**當前對準車道答案牌霓虹鎖定框（`.sign.targeted` 微放大＋跳動箭頭）**、高對比深色描邊字體、發光虛線填空槽、題型膠囊標籤（`.badgeTag`）、`🔥 Nx 連擊` 徽章、答對翡翠金光氮氣邊緣特效／答錯撞擊紅框微震動，以及跑車四出排氣管雙色氮氣噴焰強化。
  - **十項新遊戲串接全綠**：
    - **結算與防同分公式**：於 Shadow DOM 外層掛載 `HonorSubmissionCard`（保留覆盤與獎盃膠囊自由切換），計分公式採 **`答對題數 × 100 + 終點速度`**（答對 0 題不計分），真實答對率 `correctCount / totalCount` 與排行分數分離。
    - **雙榜單＋教師台＋通行證**：`LeaderboardView` 新增「`3D 賽車 (10題)`」（`sunset-city` / `sunset-city-abc`，夕陽與太陽系 10 題共用）與「`追日飛行 (20題)`」（`sunset-flight` / `sunset-flight-abc`）並計入遊戲之王；同步補齊 `TeacherHub`（4 模式代碼）與 `StudentProfileModal`。
    - **金幣、八冊秘典與熱門活動**：完賽自動核發宇宙金幣（含低年級 `-abc` 與本年級防刷）；`grimoireHelper.js` 納入第 20 款單人遊戲（`sunset-city`，10/20 題任一三星即點亮 +10%）；`popularActivitiesHelper.js` 以中局權重 `×3` 註冊。
    - **每日冒險 3 題快跑**：`dailyAdventureHelper.js` 新增 `adv_game_sunset_city`；`dailyAdventureQuick` 自動啟動 3 題（約 32 秒）快跑體驗（`practiceOnly` 防汙染正式榜，完賽自動核銷領 +5 金幣），且 `skyline/world.js` 與 `solar/world.js` 同步修正終點前門架隱藏時機。
    - **回歸驗證與交接**：更新 `scripts/skyline_arena_test.mjs`、`scripts/smoke_test.mjs`（`ALL_GAME_IDS` ＋ `5D-sunset-city` 三賽道 E2E）、`AGENTS.md`（指向獨立第四之二節檢核清單）與 `docs/USER_MANUAL.md`。

- **2026-12-31 追日飛行單人試玩**。單字館 → 競技殿堂 → 夕陽之城 → [追日飛行・20 題](/flight/)。獨立 Vite 入口，免登入，保留兩條 10 題賽道。src/games/flight 使用共用渲染器和各自的隨機路線，98 秒後飛躍，104 秒進入太陽系，206 秒結算。Sound 原創 Afterglow 與 Solar Flight 已混成一軌，音效獨立。依單人試玩定位不寫入後端、排行榜、教師成績、金幣、探索積分、秘典或今日冒險。實體 iPad 傾斜及效能待驗。

- **2026-12-30 太陽系之旅 Solar Run（本機獨立試玩）**。入口 `/solar/`，執行 `node scripts/solar_offline.mjs` 在專案上一層產出 `Solar-System-Run.html`。使用 `src/games/skyline/Game.jsx` 共用控制、Here We Go 英文填空、三選一判分與 102 秒時鐘。夕陽之城經 `cityRace.js` 注入原場景，太空則使用 `src/games/solar/`，無跨關轉場、後端或正式站入口。單人試玩不納入排行榜、教師成績、金幣、探索積分、秘典、今日冒險。兩條賽道各自試玩通過後再考慮銜接。Blender 5.2 使用 `scripts/solar_rocks.py` 產生模型。貼圖來源與測試方法見 [素材與測試紀錄](src/games/solar/README.md)。實機 iPad 效能及體感待驗。

- **2026-12-30 夕陽之城競技殿堂整合**。單字館 → 競技殿堂 → 夕陽之城・單字賽車。主站 `/sunset-city?units=1-1` 使用所選單元，低年級支援 `units=abc&alphaMode=lower`，`?mode=classic` 與獨立 `/skyline/` 使用第三版 Here We Go 填空。沿用全站 React 語系與主題，獨立 CSS、延遲載入，返回 `/vocab?section=speed`。10 題 102 秒，起跑 100、答對 +15、答錯 −20、撞擊 −10、上限 250，前段場景速度較第三版快約 34%。路障為 Blender 生成的十片模型，執行 `scripts/skyline_barrier.py` 可重建。此版限單人練習，不接後端，故不登錄排行榜、教師成績、金幣、探索積分、秘典或今日冒險。回歸測試執行 `node scripts/skyline_drive_test.mjs` 及 `node scripts/skyline_arena_test.mjs`。平板實機傾斜與幀率待驗。

- **2026-12-29 《極地草原推句大賽 / Word Push》課堂投影活動實作上線（`?view=word-push` / 英語教學館 → 本課活動；A2 大操場版 ＋ 拋物線退磚冰滑）**：
  - **版面與核心規則（A2 開放大操場）**：為徹底打破「上中下三排」擁擠感，改採 **紅隊作答槽靠上（`y: 15..61`）、藍隊作答槽靠下（`y: 295..341`）鏡像對稱** ＋ 精巧比例（字磚高 `38px`、小人 `44px`、外緣 `SAFE_MARGIN_X=48 / Y=26`），每隊釋放完整 **`256px × 1184px`** 開放大操場（可容納 3 條平行犀牛／大象衝鋒橫道）。常駐比分／倒數／暫停／QR／齒輪／音量／全螢幕浮鈕全面移至**中央分隔中線兩側**，紅藍兩隊整條作答槽、`紅隊`/`藍隊` 徽章與 `送出` 區 100% 零遮蔽。
  - **拋物線退磚（不輾人）＋ 冰原落地慣性滑行**：手動退磚（右手「推」鍵）或送出答錯彈開時，字磚以 **`280ms` 拋物線飛越人物頭頂**並挑選安全空位落地（空中零碰撞不壓人）；**北極冰原（特效開啟時）落地後再帶動慣性滑行一小段距離**才停下，落地瞬間若遇其他磚／人則自動柔和排斥不疊加。
  - **架構與檔案**：依 [`docs/PUSH_WORD_CLASSROOM_GAME_SPEC.md`](docs/PUSH_WORD_CLASSROOM_GAME_SPEC.md) 完成共用規則 [`pushRules.js`](src/features/teaching/push/pushRules.js)、純 ES 權威 2D 物理 [`scripts/push-physics.mjs`](scripts/push-physics.mjs)（併推＋串推、字長重量、冰原滑行＋持續右→左極地風、草原開放獸徑與上下對稱犀牛／大象 3 橫道衝鋒、`0.6s` 推出防回吸、`0.4s` 全員送出確認、答錯綠鎖彈錯、純淨教學模式）、房服 [`scripts/push-room.mjs`](scripts/push-room.mjs)、區網預覽 `npm run push:preview`（[`scripts/push-preview.mjs`](scripts/push-preview.mjs)，port `4188`），並於 [`workers/wutai-claw-do/src/index.js`](workers/wutai-claw-do/src/index.js) 新增 `/push-api/*`（與 `/claw-api/*` 共用 `MAX_ROOMS = 2` 上限，原 `/claw-api/*` 未更動）。
  - **前端介面**：[`PushActivity.jsx`](src/features/teaching/push/PushActivity.jsx)、[`PushCanvas.jsx`](src/features/teaching/push/PushCanvas.jsx)、[`PushTeacherDesk.jsx`](src/features/teaching/push/PushTeacherDesk.jsx)、[`pushQuestions.js`](src/features/teaching/push/pushQuestions.js)、[`pushAudio.js`](src/features/teaching/push/pushAudio.js)、[`push.css`](src/features/teaching/push/push.css)；已接入 [`TeachingToolsStudio.jsx`](src/features/teaching/TeachingToolsStudio.jsx) 與 [`App.jsx`](src/App.jsx)（含開局自動收合頂部 HUD、中線智慧透明題目條、右上角常駐 QR／齒輪／音量／全螢幕浮鈕、本機單機即時試玩模式與手機教師機 `?pushTeacher=` 驗證接手）。
  - **素材狀態（Banana 3 正式全套 4 張總表已 100% 切圖換裝完畢）**：
    - 正式 AI 美術資產全數上線於 [`public/assets/teaching/word-push/`](public/assets/teaching/word-push/) 與活動卡 [`word_push.png`](public/assets/teaching/word_push.png)：
      - **獨立高細節 A2 底圖**：[`bg_arctic.webp`](public/assets/teaching/word-push/bg_arctic.webp)（紅隊靠上微陷粉紅魔冰槽＋水晶送出基座＋小雪人雪緣，藍隊上下鏡像複用）與 [`bg_savanna.webp`](public/assets/teaching/word-push/bg_savanna.webp)（無橫向獸徑開闊草地＋微陷淡黃石框槽＋石頭送出基座＋僅底緣木樁繩索圍籬），皆精準裁切對齊 `answerY = 38`。
      - **短／中／長 3D 字磚貼圖（無字）**：`ice_short/med/long.webp`、`stone_short/med/long.webp`（依字磚寬度自動匹配，鎖定時疊加綠光框）。
      - **角色 6 色個人辨識套組（同源 HSL 精準換色，0 額外生圖）**：愛斯基摩 `eskimo_red_0..2.webp`／`eskimo_blue_0..2.webp`、非洲小勇士 `savanna_red_0..2.webp`／`savanna_blue_0..2.webp`（暖 3 色正紅／橘紅／紫紅 vs 冷 3 色寶藍／青藍／靛藍，連動大屏光環／暱稱牌／手機手把個人色）。
      - **野生動物奔跑與漫畫預告頭像**：`rhino_run.webp`／`rhino_portrait.webp`、`elephant_run.webp`（已更新為大幅前後跨步雙格奔跑）／`elephant_portrait.webp`。
  - **2026-12-29 補充升級（開闊草原連續衝鋒＋撞入即吸＋待機智囊團支援＋冰原去倒雪人＋每日任務漏判修復）**：
    - **草原去獸徑與連續隨機 Y 衝鋒**：移除 3 條橫向土路；犀牛／大象改於草地安全範圍內以連續 `yRatio` 鏡像對稱衝鋒（預告期結束正式進場瞬間移除紅光警戒帶），並修復 `launchedUntil` 舊邊界夾限——**被大象／犀牛撞進空作答槽的石磚會立即吸附**（排錯則由隊員頂出重排）。
    - **北極冰原去倒立雪人**：由 `bg_arctic_raw` 移除左右角落兩隻具方向性的小雪人（備援亦同步移除 `drawTinySnowman`），藍隊上下鏡射後整體對稱且自然零倒立破綻。
    - **待機智囊團支援（[`PushWaitingPad.jsx`](src/features/teaching/push/PushWaitingPad.jsx) / `waitingAssistEnabled` 開關）**：待機 iPad 與當局同景（冰原配冰磚／草原配石磚），學生用手指拖曳（或快點）排句並本機即時判分（零拖曳封包）；送出時傳 1 筆 `wait_submit` 給伺服器，答對鎖綠、答錯交替彈往上方或下方開闊區重拖；全對即噴發 **confetti 煙火彩帶並鎖定螢幕**。當該隊 **≥ 50% 在線待機生**送出後，僅在**該隊**大屏凹槽內以半透明字影顯示「所有已送出者都答對的字槽」，教師齒輪 `⚙️` 可隨時開關（預覽參數：`?view=word-push&waitPreview=1`、`&waitPreview=savanna`、`&demoHints=1`）。
    - **每日冒險兩項任務漏判修復**：
      1. **字母巡航迷宮（`adv_game_maze` / [`AlphabetMazeGame.jsx`](src/games/maze/AlphabetMazeGame.jsx)）**：原僅在 `challenge` 10×10 完美通關時透過 `HonorSubmissionCard` 順帶核銷；現改為**全難度（beginner / standard / challenge）抵達結算皆自動核銷**並顯示獎勵橫幅，從每日冒險進場自動切回 6×6 快速 `standard` 局，且從單字館大廳進入過關亦會自動認列今日未完成之迷宮任務。
      2. **自然發音小測驗（`adv_phonics_quiz` / [`EnglishTeachingStudio.jsx`](src/features/teaching/EnglishTeachingStudio.jsx)、[`PhonicsStudio.jsx`](src/features/teaching/PhonicsStudio.jsx)、[`PhonicsListeningQuiz.jsx`](src/features/teaching/PhonicsListeningQuiz.jsx)、[`DailyAdventureGuideOverlay.jsx`](src/components/DailyAdventureGuideOverlay.jsx)）**：原僅舊版 `QuizView.tsx` 有核銷；現點入每日冒險會**自動切至「拼音 → 隨堂聽音小測」並縮短為 `DAILY_QUICK_QUIZ_COUNT`（1 題）**，答對即刻核銷領幣並顯示慶祝獎勵橫幅（手動從教學館作答亦同步認列）。
  - **驗證與後續**：`node --test scripts/push-room.test.mjs scripts/claw-room.test.mjs scripts/claw-classroom.test.mjs` **33/33** 通過，並完成無頭 Chrome 冰原／草原／待機拖曳／彈出重試／煙火鎖屏／大屏半透明提示／教師開關實景截圖與 `lint`／`build`／6 階段 `smoke_test.mjs` 驗證。**部署提醒**：正式環境 Cloudflare Worker `workers/wutai-claw-do` 需另行執行 `wrangler deploy` 才會上線 `/push-api/*` 雲端連線開房；本機即時試玩與 `npm run push:preview` 區網預覽立即可用。

- **2026-12-27 3D 倫敦西敏街＋跨西敏橋＋泰晤士河南岸實景上線 ＋「去旅遊」世界旅途入口 ＋ 每日任務／八冊秘典／教師台全站檢修**：
  1. **3D 倫敦三大地標貫通微縮實景（Blender 5.2 ＋ 0 Banana 額度；[`public/assets/world3d/london-bridge-street-v2.glb`](public/assets/world3d/london-bridge-street-v2.glb) / [`londonBuilders3D.js`](src/games/world3d/londonBuilders3D.js) / [`londonWestminsterWorld.js`](src/games/world3d/worlds/londonWestminsterWorld.js)）**：
     - 全程以 Blender 5.2 手工建模搭配本機 `1024×1024` 細緻水彩貼圖、10 組 `512×512` 切線空間法線凹凸圖（Normal Map）與雨後微濕柏油粗糙度貼圖（WebP 82 壓縮、`8.99 MB`、68 draw calls、GPU VRAM 瘦身約 75% 利於筆電與 iPad 順跑）；採 **0 顆即時 PointLight**（改以雙方向光＋半球光＋材質自發光呈現黃金夕陽／皇家藍調雙版）、選擇性大建築投射陰影、`1.5x`（桌機）／`1.25x`（平板）DPR 上限與全區防穿牆碰撞邊界。
     - **完整三區真實地理動線**：
       - **西區（國會廣場・西敏寺・白廳皇家衛兵）**：綠草如茵的國會廣場與青銅政治家雕像、南側聳立雙白石哥德尖塔與彩繪玫瑰花窗之**西敏寺（Westminster Abbey）**、北側白廳古典門樓與兩座英式墨綠木哨亭前立正站崗的**紅衣黑熊皮帽英國皇家衛兵（King's Guards）**。
       - **中區（西敏站・Bridge Street・大笨鐘）**：西敏地下鐵站（返回霧臺傳送門）、維多利亞紅磚與喬治亞商街、K6 紅電話亭、11 號雙層紅巴士、倫敦黑計程車、大笨鐘與國會大廈。
       - **東區（跨西敏橋・泰晤士河南岸）**：全段綠色鑄鐵西敏橋（橋下停泊泰晤士觀光遊船）、32 艙即時緩轉之倫敦眼正下方、英式炸魚薯條小亭、銀禧花園草坪長椅、巴洛克石柱圓頂郡政廳與夜間暖金串燈；全程精準碰撞牆防落水並支援 1P/3P 切換；同步修正 `World3DCanvas.jsx` 觸控裝置判定（避免 Windows 觸控筆電誤降畫質）。
  2. **「✈️ 去旅遊 / Travel」世界旅遊選單 ＋ 霧臺車站站長對話接通（`WutaiTown3DGame.jsx` / `Town3DDialogueHud.jsx` / `wutaiStationIndoor.js` / `WutaiTownGame.jsx` / `DialogueEngine.jsx`）**：
     - 3D 與 2D 霧臺小鎮左上角統一升級為雙語／日夜／手機自適應之 **`✈️ 去旅遊 / Travel`** 入口，可選擇飛往 **🇬🇧 倫敦西敏街・倫敦眼南岸** 或 **🇦🇺 雪梨歌劇院**；3D／2D 霧臺車站「雄鷹站長」對話及 3D 客運站室內觀光專車／旅遊出發機同步接入同一旅遊選單。
  3. **每日冒險任務、八冊秘典 10% 點亮與教師台全站漏洞修復**：
     - **每日冒險匹配與快速簡易模式（`dailyAdventureHelper.js` / `HonorSubmissionCard.jsx` / `CastleWarGame` / `ArcheryRankingGame` / `SoccerGame` / `ArcadeHoopsGame` / `WordArenaGame`）**：補入 `adv_game_srpg`（19 款單人遊戲全覆蓋）；新增 `doesDailyTaskMatchMode()` 徹底修復 `castle-war`（`castle-vocab`/`castle-abc`）與 `archery-ranking`（`archery-vocab`/`archery-abc`）解不掉任務之 Bug；`dailyAdventureQuick` 進入城堡戰爭（30s／1 HP 易碎堡／免山障礙）、射箭（10m 3 箭單回快賽）、足球（1P 單波 3 題快攻）、投籃（20s）自動帶入簡易短局並於完賽直接核銷任務（一般自由遊玩規則零異動）。
     - **八冊秘典 10% 書本點亮（`grimoireHelper.js`）**：補齊遺漏之 5 款單人遊戲（`hoops`、`castle-war`、`word-arena`、`srpg`、`wutai-quest`），共 19 款任選 10 款達 3 星即 100% 點亮單冊秘典。
     - **教師後台成績查詢（`TeacherHub.jsx`）**：補齊全部新舊遊戲模式至 `GAME_MODES`。

- **2026-12-27 「足球小王子」青年男聲配音上線（`public/games/soccer/assets/voice_guide_1..7.mp3`）**：
  - 使用 Microsoft Neural 青年男聲 `zh-CN-YunxiNeural` 預錄 7 句導覽語音（24kHz 48kbps Mono MP3，合計 ~297 KB），確保跨 iPad Safari／Android／桌機音色一致，並搭配 BGM ducking、`±15°` 講話擺動精準對時與男聲優先 Web Speech 備援（`pickZhMaleVoice()`）。

- **2026-12-27 射箭奪冠合照手機／iPad 構圖優化（`public/games/archery-ranking/index.html`）**：
  - 手機直向 `#photoPanel #photoScene` 改採海報比例（`height: min(56dvh, 24.5rem)`）並將男／女生 `#photoArcher` 放大居中貼齊底緣（避免懸空斷腰），`#photoTrophy` 縮至胸下（手機 `34%`／iPad `38%`，`bottom: 0`），臉部與服飾完全清晰；經男生手機、女生手機與 iPad 橫向三組模擬截圖確認。

- **2026-12-27 射箭＋足球「背景靜默結算＋極簡純圖標金膠囊」分段升級（`IframeGameShell.jsx` / `SoccerGame.jsx` / `ArcheryRankingGame.jsx`）**：
  - `IframeGameShell.jsx` 新增 `deferSettlementOverlay`、`settlementPillClassName` 選項與 `WUTAI_MATCH_START` 重置事件：完賽時立即於背景掛載 `HonorSubmissionCard`（金幣、八冊秘典 10%、熱門統計零漏帳），**預設不再強制彈出系統 Modal 蓋住頒獎畫面**；僅於各遊戲零干擾留白處浮出**純向量 `Trophy` 圖標金膠囊**（足球右上夜空、射箭標題列右側空白處；零 Emoji、零文字，支援雙語 `aria-label`/`title` 與日夜版），點擊展開／按 `X` 收合隨時重開，開新局自動隱藏。
  - 順手修正足球 `champion` / `defeat` 畫面原 `.chBar` 與 `.chBtns` 重疊及 `@keyframes chWordIn` 覆蓋 `translateX(-50%)` 導致右側偏移問題（改為 `left:0; right:0; width:fit-content; margin:0 auto;` 兩列置中堆疊），經 iPad `1024×768` 與手機 `390×844` 模擬實景截圖確認零重疊。
  - 套用範圍：`SoccerGame`（世界盃＋1P）與 `ArcheryRankingGame`（單人＋單人團賽）；連線射箭 3v3/3P（已 `hideSettlementOverlay`）、城堡戰爭與小鎮任務維持原狀。

- **2026-12-27 《霧臺足球世界盃》勝利頒獎音樂定案 ＋「足球小王子」導覽確認 ＋ 手機大廳重排版（`public/games/soccer/`）**：
  - 下載並以 FFmpeg 自 **`8.0s`（第 9 秒）** 起剪接 Otomusu *Victory Parade Fanfare*（`凱旋パレードのファンファーレ`）為 [`bgm-victory.mp3`](public/games/soccer/assets/bgm-victory.mp3)（`150.07s`、160 kbps、-16 LUFS、2.86 MB，0.15s 淡入／0.5s 淡出）；接上世界盃奪冠（`showChampionAward`）與 1P 進攻大成功（`g >= 2`）。
  - 新手導覽主角定名「**足球小王子**」，採 `soccerboy.webp` 沿中心左右 `±15°` 講話擺動上線（待機 `±6°`）；開閉口影格待後續有空再補（無眨眼需求）。
  - 修復原 CSS `@media (max-width:600px) and (max-height:760px)` 漏關大括號問題，並重排手機直向／橫向大廳改採 `justify-content: center` 平衡置中、模式卡全寬舒展、操作按鈕重整為「`開始` 滿寬主鈕＋`新手導覽`／`回大廳` 雙鈕並列」。

- **2026-12-26 《霧臺足球世界盃》新增「足球小王子」新手導覽（`public/games/soccer/assets/soccerboy.webp` / `public/games/soccer/index.html`）**：
  - 由 `muse/socderboy.jpg` 去背（移除洋紅底與右下浮水印、feather despill）產出透明 `256×256` [`soccerboy.webp`](public/games/soccer/assets/soccerboy.webp)（16.8 KB）。
  - 比照射箭「小波」導覽實作 **6 步互動新手導覽**（大廳歡迎 → 選模式 → 整備室題目範圍 → 無倒數練習答題 → `SHOT`/`ADVANCE` 決策 → 點球門射門 → 教學完成）；頭像支援沿中心左右 `±15°` 講話擺動動畫（待機輕晃 `±6°`）、首次自動顯示（`localStorage: wutai-soccer:tutorial-seen:v1`）、大廳 **`新手導覽`** 重播鈕、隨時跳過與語音朗讀 (`zh-TW`)；教學場完全隔離，**絕不送出 `WUTAI_GAME_COMPLETE` 或影響排行榜**，直接按「開始」會自動關閉導覽進正式賽。

- **2026-12-26 熱門活動 Top 5 連線模式雙計（`BattleGame.jsx`）**：
  - 新增 `countHumanPlayersFromRoster` 與 `recordBattleDualStats(rawMode, humanCount)`：所有連線模式（`meteor`／`memory` 房主與收包全員、`archery-pvp`／`archery-coop`、`word-arena` 非作廢場）完賽時，**每位順利完賽玩家**各自累加對應玩法原權重（`meteor +1`、`memory +3`、`archery-ranking +1`、`word-arena +1`）；並依開局鎖定名單檢查 **`humanCount >= 2`** 才額外累加 **`'battle'`（`+3`）**（排除連線館內 1P 遊戲與 1 真人＋2 AI 之 `archery-coop`）。維持同裝置 10 分鐘冷卻防刷，僅影響熱門活動統計、不動戰績排行榜。

- **2026-12-26 《霧臺足球世界盃 / Wutai Soccer World Cup》正式整合上線 ＋ 射箭與足球納入八冊秘典 10% 點亮（`?view=soccer`）**：
  - **資產與文件**：由 `muse/soccer-antigravity-clean-2026-12-26.zip` 解壓部署 [`public/games/soccer/`](public/games/soccer/index.html)（589 檔：`index.html` + 588 資產、最大單檔 `bgm-lobby.mp3` 3.26 MB）；交接規格收錄於 [`docs/ai-handoff/soccer/`](docs/ai-handoff/soccer/README-ANTIGRAVITY.md)。決賽電腦進攻 BGM `bgm-final-cpu.mp3`（重金屬）照原樣部署。
  - **Bridge v1.0 適配與大廳修簡（`public/games/soccer/index.html` / `src/games/soccer/SoccerGame.jsx` / `src/components/common/IframeGameShell.jsx`）**：
    - 修復 `payload` 層級相容（`WUTAI_INIT` / `WUTAI_QUESTIONS` / `WUTAI_GAME_COMPLETE` / `WUTAI_NICKNAME_CHANGE`）、`wrongItems` 正規化（相容物件型 `vocabWord`）與同源 `postMessage` 目標 origin。
    - 足球大廳移除年級／冊次按鈕改由 `Lobby` 整備室統一帶入唯讀 `#scopePill`，並暫時隱藏 `1 vs 1`（同平板對抗玩法待後續重新設計），大廳僅留 **`1P 進攻挑戰`** 與 **`世界盃`** 兩張模式卡及「回大廳」鈕。
    - 題庫沿用共用 [`src/utils/bridgeQuestionEngine.js`](src/utils/bridgeQuestionEngine.js)（一二年級 `abc` 純字母、三年級第 1–2 冊聽音選義／認字、四年級單字＋辨錯字、五六年級單字＋辨錯字＋填空）；並於「聽音選意思」題型自動清空破梗 `hintText`、啟用慢速 TTS 與 `qTtsText()` 防物件轉字串。
    - `IframeGameShell` 新增選用 `resolveHonorMode` 與 `settlementDelayMs`（足球 `1800ms` 利於先看捧盃／落敗畫面），結算精準分流 `soccer-1p-vocab`/`soccer-1p-abc` 與 `soccer-cup-vocab`/`soccer-cup-abc`。
  - **五項收尾連動全完成**：
    1. **排行榜分榜**（方案 2）：`LeaderboardView` 競技殿堂新增 **`足球 1P 進攻挑戰`** 與 **`足球世界盃`** 兩張獨立榜單（皆採預設 `score DESC, time ASC` 同分秒數少排前），同步加入 `StudentProfileModal` 圖示。
    2. **金幣與探索積分**：透過 `IframeGameShell` → `HonorSubmissionCard` 正常核發，教師與非合格冊次維持純練習隔離。
    3. **八冊秘典 10% 點亮**：`src/utils/grimoireHelper.js` 新增 `archery-ranking` 與 `soccer`（`GRIMOIRE_GAME_MODES` 擴至 **14 款任選 10 款三星＝100% 點亮**，不影響既有進度）；`GrimoireSanctuaryModal.jsx` 改為動態顯示總款數。
    4. **熱門活動／今日冒險／使用說明**：已接入 `popularActivitiesHelper.js`（`soccer` 權重 ×3）、`dailyAdventureHelper.js`（`adv_game_soccer`）、本手冊與 [`docs/USER_MANUAL.md`](docs/USER_MANUAL.md)。
    5. **驗證全綠**：`npm run lint`（0 errors）、`npm run build`（31.14s）與 6 階段 `node scripts/smoke_test.mjs`（含新增 `5D-soccer` 雙模式大廳＋G1/G4/G6 題型注入）全數通過。
  - **後續待辦**：未來整體重新規劃「遊戲之王」各榜分類收納方式；`1 vs 1` 玩法（如改為合作或異機對戰）定案後再行開放；實體 iPad 橫屏觸控與 Safari 音訊／傾斜授權待校內實測。

- **2026-12-24 雙爪夾娃娃機搖桿手感與瞄準升級 ＋ 下次待辦清單**：
  - **已完成**：搖桿加入 `12%` 死區與二次方微調曲線（`ClawActivity.jsx`）、爪速 `0.0047 → 0.0033`、放手滑行尾巴 `300ms → 140ms`（`scripts/claw-room.mjs`）、抓取覆蓋率門檻 `0.55 → 0.45`（`clawRules.js`）。
  - **下次接續待辦（Mark 已拍板方向）**：
    1. **立即結算＋正向不重疊 MVP 頒獎台**（控場新增「立即結算頒獎」，獎項：神手王／閃電手／神準王命中率／驚喜王）。
    2. **候場學生 0 封包猜題應援卡**（排隊手機本地點選答案預測、計本地連對，不增加任何伺服器封包）。
    3. **聽音辨字題型（Listen & Grab）**（每 10 題出現 2 題，接 `speakEnglish()` 0.8x 慢速＋重聽鈕）。
    4. **神秘發光球（50% 出現率，戳破消失＋夾具復位，不毀掉對手努力）**：優先候選「下一題升級狂歡 / 排雷提示 / 大爪加持 10s / 雙方 +5s」。

- **2026-12-23 教學館投票／搶答教師驗證鎖 ＋ 夾娃娃機雲端 DO 房服骨架（`workers/wutai-claw-do/`）**：
  1. **教學館投票／搶答教師驗證門檻（`LiveClassroomPanel.jsx`）**：開啟連線室改需通過 `isTeacherSessionVerified()` 或即時輸入教師密碼（`verifyTeacherPasscode()`，零前端硬編碼密碼），防止外網訪客誤開投票／搶答房間（中英雙語與日夜版已同步）。
  2. **雙爪夾娃娃機雲端房服（`workers/wutai-claw-do/`，已上線）**：已部署至 **`https://wutai-claw-do.u8640012026.workers.dev`**（`ClawHub extends DurableObject`，實測 `/claw-api/info` 回傳 `200 OK`；全域最多 **2 台**、無房間即停止計時器利於休眠、對接 Supabase `wutai_teacher_check_session` 驗證已登入之 `9800xx` 教師並支援 Worker Secret `CLAW_TEACHER_PIN`）。
  3. **前端無縫切換（`ClawActivity.jsx`）**：預設連線 `DEFAULT_CLAW_WORKER_URL`（免設 Cloudflare Pages 環境變數；`claw-preview` 本機模式維持同源 `/claw-api/...`），開房／接管時自動附帶 `getTeacherRpcToken()`。

- **2026-12-23 即時連線減流與防呆保護（`LiveClassroomPanel` / `LiveStudentRoom` / `useTownMultiplayer` / `TeacherHub`）**：
  1. **教學館即時投票／搶答雙軌分離＋逾時自動關閉**：將原共用廣播頻道拆為 `_in`（僅教師訂閱接收 `student_join` / `student_vote` / `student_buzz`，學生端不訂閱）與 `_out`（學生訂閱接收 `teacher_state` / `room_closed`），消除 N×N 扇出（30 人同秒投票由理論 930 則降至約 30 則）；並加入學生投票 `800ms` 防連點冷卻及教師端 **45 分鐘無操作自動關閉頻道**提示。
  2. **3D 小鎮鬼抓人減流**：常規鬼抓人移動間隔由 `110ms` 放寬至 **`200ms`（5 Hz）**（保留 `forceFlush: 60ms` 近距即時性），預估單節 30 人常規上行請求量降約 **45%**，並採「先觀察真實用量、不急著硬熔斷避免誤封」。
  3. **教師後台擂台探測降頻**：`TeacherHub` 對戰擂台輪詢由 `5s` 調整為 **`10s`**，且僅在分頁可見（`document.visibilityState === 'visible'`）時執行。

- **2026-12-23 雙爪音效版＋正式接入英語教學館活動（`main`）**　已將雙爪夾娃娃機（含 Frenzy、背景音樂與機械/按鍵音效）正式合入 `main` 並開啟「英語教學館 → 活動」卡片入口（`TeachingToolsStudio.jsx` / `App.jsx`，採 `lazy` 動態分塊載入）與統一風格簡筆線稿圖示（`public/assets/teaching/claw_machine.png`）。機台可開聲音及靜音，學生機有獨立搖桿與按鍵回饋。普通題顯示時降低 Homely Arcade（CC0，1.62 MB）音量；Frenzy 使用 Empacotatron（CC0，421 KB）30 秒剪輯，最後十秒切入加速段並亮紅色呼吸光。音樂授權及剪輯方式見[音樂素材說明](src/features/teaching/claw/audio/README.md)。教室現場音量仍待校正；外網手機掃碼對戰需另外啟動 WebSocket 房間伺服器（`npm run claw:preview`）。

- **2026-12-23 雙爪第三版，僅區網教學預覽**　見[最新規格第 10～11 節](docs/DUAL_CLAW_CLASSROOM_GAME_SPEC.md)及[同時使用量與故障範圍](docs/CLAW_CAPACITY.md)。從英語教學館「活動 → 本課活動」帶入當課單字和句型。機台下方顯示隊伍、題號、輪值和比分。齒輪或手機掃碼「我是老師」驗證後調整題單、玩法、隊列及控場。支援雙倍、Frenzy、手動題、課堂回顧及未得分題重練。預覽教師碼只在啟動時產生。單一服務限 2 台，閒置 4 分鐘提醒，5 分鐘即使有人在線也清房。候場裝置不送遊戲操作。未更動正式站、資料庫、雲端房間或其他遊戲的流量規則。
  - 驗證通過 21 項雙爪測試、教學館本課混合題、手機教師機接手與收回、投影隱私、候場觸控、1P、Frenzy 及正常結束。兩台共 64 條區網 WebSocket、第三台拒絕、30 人仍在線實測 5 分鐘自動清除均通過。lint 0 錯誤、54 警告，一般和教學預覽建置、全站 14 款遊戲 × 4 種身分測試均通過。一般建置無夾娃娃機模組。
  - 待實體教室 Wi-Fi、iPad 與大屏校正。容量報告為本機測試與公開額度試算，尚未取得各帳戶實際用量。開放外網前需要正式教師驗證、HTTPS、共用開房席位及額度保護，並與遠端最新版本重新核對。

- **2026-12-23 雙爪夾娃娃機彈性球版**　僅供區網教學預覽。依 [雙爪規格](docs/DUAL_CLAW_CLASSROOM_GAME_SPEC.md) 第 9 節啟動，使用終端顯示的區網網址和教師碼。大螢幕採 ABCD／CADB 概念圖的機台內透視構圖，雙爪分層橫桿、落點圈和文字提示。低年級使用配重回正字卡扭蛋，中高年級混搭糖果球、扭蛋和毛絨球，片語至多兩行。每題 8 顆答案球及 14 顆可抓無字球，由 `scripts/claw-physics.mjs` 計算球形碰撞、堆疊、滾動及彈回。iPad 用單搖桿與「抓／放」鍵，顯示順位、候場人數及下題提醒，啟用時亮隊色呼吸燈。
  - `node --test scripts/claw-room.test.mjs` 14 項通過。瀏覽器模擬觸控已走完 1P 入場、加秒、搶答、操桿、抓放、進洞得分及下一題，並檢視易混淆字母底線及長片語。lint 無錯誤、一般及教學預覽建置成功，全站 smoke test 通過 14 款遊戲 × 4 種身分。
  - 待教室大螢幕及實體 iPad 驗收投影可讀性、55% 覆蓋門檻、雙人操作延遲及裝置重連。房間與比分只在本機記憶體保存，未接雲端房間、未發布正式站。

- **雙爪夾娃娃機 1P 試玩**　區網教學預覽支援任一隊單人開局及連續作答。空隊的爪停駐並隱藏光環，兩隊到齊後下一題恢復雙人對戰。執行 `node --test scripts/claw-room.test.mjs` 可驗證單人、雙人和中途加入。

- **2026-12-22 雙爪夾娃娃機教學預覽**：首版包含英語教學館活動入口、單機台雙爪 3D 投影、兩隊掃碼、iPad 搖桿及伺服器判分。使用 `npm run claw:build` 與 `npm run claw:preview` 啟動區網試教，依終端教師碼建立房間。完整規格與實機驗收見 [雙爪夾娃娃機課堂遊戲規格](docs/DUAL_CLAW_CLASSROOM_GAME_SPEC.md)。一般生產建置不含遊戲入口與實作，正式站發布未啟動。

- **2026-12-22 2D/3D 黑熊影城＆影音館新增兩部 YouTube 特映 ＋ 檢定館聽力 TTS 防唸 `dot dot dot` 修復**：
  1. **新增兩部 A 廳（黑熊巨幕廳）YouTube 特映（`src/data/unitVideoQuestionData.js` / `src/features/langlab/LanguageLabHub.jsx`）**：
     - 置頂新增 **《Mary Chris-tmas》**（`mary_christmas_yt`、`fZdVluqDRnI`、47 秒、Book 5 聖誕節特映、`16:30`）與 **《A SNOWY DAY》**（`a_snowy_day_yt`、`j7WE8e3YV7E`、209 秒、冬日特輯、`16:00`），同步加入 `CINEMA_HALL_SCHEDULES` A 廳 `movieIds`，連動 2D `CinemaTheaterModal`、3D `WutaiTown3DGame` 領票片單與 `LanguageLabHub` 影音放映廳。
     - `LanguageLabHub.jsx` 原創微電影篩選改為動態 `v.hall === 'A' && !v.isLocalPlayer`（不再寫死舊影片 ID）；若影片尚無 `clips` 題庫，將挑戰鈕改顯示「`純欣賞特映場（測驗題庫籌備中）`」，防止點進 0 題空測驗。
  2. **檢定館聽力 TTS 清理修正（`src/games/exam/PureMcqExamView.jsx` / `src/services/dialogueSpeaker.js`）**：
     - 新增 `extractListeningPromptFromDlg()`：僅將「完整 A 問句 + B 整句挖空」轉為聽力回應題，其餘（A 挖空／句中挖空）不硬轉聽力，並避免將 `______` 置換為 `...`。
     - 新增 `sanitizeSpeechText()`，朗讀前統一清除 `______`、`...`、`…`、`⋯` 等佔位符並略過清理後為空字串的句子，避免瀏覽器 TTS 唸出 `dot dot dot`。
  3. **驗證結果**：通過 `npm run lint`（0 errors）、`npm run build` 與 6 階段 `node scripts/smoke_test.mjs`。

- **2026-12-21 《霧臺反曲弓射箭賽》2026-12-19 公開版修正項目同步上線（`public/games/archery-ranking/index.html`）**：
  1. **玩法與平衡同步（保留正式站 `MP` 連線引擎、三色靶洞、暱稱同步與去重出題）**：
     - **部落加油團每場救援一次**：`startTeamMatch` 重置 `cheerUsed`／`cheerNextSet`；`endTeamSet` 新增落後對手 6 分以上（`tot.opp - tot.me >= 6`）下一局觸發救援，與答錯救援（連對延續）、最後一局保底三者先到先用，同步更新道具與玩法說明。
     - **團賽山谷效應校準與單人越對越準**：`itemEffects().mateBoost` 基底由 `0.125` 降為 `0.10`，隊友波動 `vol` 夾在 `0.75–0.85`（含連線合作 AI）；單人賽 `focusSigmaFactor = max(0.40, 1 - 0.12 * circleStreak)`，團賽維持 `max(0.72, 1 - 0.07 * circleStreak)`。
     - **靶位隨機 `2–7` 號與八強隨機籤表**：每場隨機抽取 `S.playerLane`（`2–7`，存續玩檔，舊檔預設 `4`）並連動鄰靶號、手機底列與著靶聲左右定位；`makeBracketOrder()` 每屆洗牌 8 隊（黑熊固定對面半區、雲豹約 50% 同半區）。
  2. **介面與操作同步**：
     - `#genderSeg` 移至選單標題列右側（手機直立於標題下方），縮圖改採臉／胸上近照裁切，單人結算畫面 `#endArcherImg` 同步切換女生射手並存入續玩檔。
     - `#shootBtn`／`#aimBtns` 固定 `margin-left: auto` 靠右；手機選隊友提示單行不折行、`.start-row` 固定底部可見；`showBracket()` 依實際節點邊界無下限縮放並依輪次聚焦／淡出，維持敗場三行正向結算。

- **2026-12-20 SRPG 1P 手控席位與隨機 AI 助陣對齊 ＋ 聽力記星 +10% Bug 修復 ＋ Lobby 手機直橫屏捲動修復**：
  1. **SRPG 1P 手控席位與隨機 AI 助陣對齊（`grimoireHelper.js` / `srpgRoster.js` / `srpgEngine.js` / `SrpgPrepCamp.jsx` / `WutaiSrpgGame.jsx`）**：
     - 新增 `computeLifetimeMasteredBooks`／`getLifetimeGrimoireStars`（當年度 `_grimoire`＋歷屆 `_grimoire_history` 不重複冊別聯集，升年級不倒扣）；手控席位固定為 **`2 + 生涯已點亮書數`**（上限 `5`），0 本書預設僅能手控男勇士與青年吟唱者，已攻克首領（如水鹿）受手控席位上限約束。
     - `frog`／`rabbit` 改標 `aiAllyOnly: true`（`defaultUnlocked: false`），移出可選英雄池改列為唯讀「隨機 AI 助陣池」，並於 `createBattleState` 依剩餘欄位自動補入 `stage.spawns` 之隨機 AI 助陣單位（`controller: 'ai'`、`isAiAlly: true`）。
     - 備戰營地桌機與手機版同步清楚標示「手控席位 `X/Y` · 生涯 `Z` 本書」、`隨機 AI 助陣` 石座與 `需 N 本書` 鎖定石座（中英雙語／日夜版／手機版）。
  2. **三～六年級「英語聽力試煉 (`quiz-listening`)」無法點亮八冊秘典 +10% Bug 修復（`StandardQuiz.jsx` / `HonorSubmissionCard.jsx`）**：
     - 修正 `quiz-listening` 的 `word`（被設為 `practiceOnly`）與 `sentence`/`qa`（`book={null}`）導致三～六年級永遠無法呼叫 `recordGrimoireStar` 的問題；改透過選用 prop `grimoireBook`＋`allowGrimoireWhenPractice` 維持排行榜隔離與教師帳號排除，同時讓合格單冊聽力挑戰正常記錄 10% 秘典星數。
  3. **單字館 `Lobby.jsx` 手機直立／橫向版面修復**：
     - 展開區子遊戲按鈕清單移除 `shrink-0` 並改為獨立可捲動容器（`min-h-0 overflow-y-auto overscroll-contain`），解決子館超過 4 款遊戲時被外層 `overflow-hidden` 裁切點不到的問題；手機直立時未選欄收窄為單行細條把高度留給遊戲清單；手機橫向矮螢幕（`max-height: 520px`）強制橫排展開與緊湊 `grid-cols-2` 網格。

- **2026-12-18 《霧臺小鎮任務 / Wutai Quest》Muse Bridge v1.0 整合上線（`src/games/wutai-quest/WutaiQuestGame.jsx`）**：
  - **資產與交接包**：由 `muse/wutai-quest-handoff.zip` 解壓部署 [`public/games/wutai-quest/`](public/games/wutai-quest/index.html)（29.51 MB，最大單檔 `index.html` 7.2 MB）、[`public/assets/covers/cover-wutai-quest.webp`](public/assets/covers/cover-wutai-quest.webp) 與 [`docs/ai-handoff/wutai-quest/2026-12-18-muse-wutai-quest-handoff.md`](docs/ai-handoff/wutai-quest/2026-12-18-muse-wutai-quest-handoff.md)；`.gitignore` 新增 `muse/` 避免誤推大型 `.zip` 壓縮包。
  - **全站串接與榮譽榜／個人資料卡／熱門活動對齊**：透過 `IframeGameShell` 實作 Bridge v1.0（傳遞 `book`/`unit`/`units`/`grade` `'01'`–`'06'`/`gradeBand` `'g12'|'g34'|'g56'`/`questions: []`），並註冊進 `App.jsx`（`?view=wutai-quest`）、`Lobby.jsx`（探索解謎第 6 款）、`LeaderboardView.jsx`（`CONSOLIDATED_GAME_MODES` 與 `arcadeTrackIds`）、`StudentProfileModal.jsx`（`iconMap`）、`popularActivitiesHelper.js`（權重 `×5` 與 `mapModeToActivityId`，同步納入教師台 Promo 熱門活動清單）、`dailyAdventureHelper.js`（權重 `5`）及 `scripts/smoke_test.mjs`。

- **2026-12-17 校園留言板 ＋ 本週熱門活動 Top 5 ＋ 隱藏 Promo 導流系統（`supabase_community_promo.sql` / `Portal.jsx` / `LeaderboardView.jsx` / `TeacherHub.jsx`）**：
  - **校園留言板（`CommunityBoardModal.jsx` + `Portal.jsx`）**：於首頁底部與 QR Code 卡片等大並列置中（向量圖標無 Emoji），支援「公開互動牆（單層回覆）」與「給管理者的話（公佈欄式，RLS＋RPC 隔離僅本人與教師可見，無收信匣）」；強制純文字 100 字上限、禁連結/圖片、前後端雙層不雅字詞過濾、非即時讀取、登入學生每小時 2 則／每日 5 則、訪客每日 1 則（可由教師台開關）。
  - **本週熱門活動 Top 5（`PopularActivitiesModal.jsx` + `popularActivitiesHelper.js`）**：按鈕置於 `LeaderboardView.jsx` 頂部年級選擇器後方（手機版自動精簡為火焰圖標）；僅於各活動正常完賽時觸發輕量 `+1` 累加（10 分鐘同裝置冷卻防刷），依時長採 `×1`（短局競速＋3D 鬼抓人）／`×3`（中局詞句、聽說、發音、電子書、連線）／`×5`（長局檢定測驗、密室逃脫、戰棋、小鎮任務）三段式加權；學生端隱藏真實次數與分數，僅顯示排名、火焰熱度標籤與直達按鈕。
  - **教師台管理與隱藏 Promo（`TeacherCommunityPromoPanel.jsx`）**：於 `TeacherHub`「名冊與系統」新增「Promo 熱門活動」與「留言板管理」分頁，支援勾選固定卡位 Top 4 / Top 5 的隱藏導流活動（不影響真實 Top 3，且學生端無廣告標記）、教師專用真實統計檢視、訪客留言開關與留言回覆／隱藏／刪除。
  - **上線前提醒**：需於 Supabase 後台 SQL Editor 執行一次 `supabase_community_promo.sql` 建表與建立 RPC。

- **2026-12-17 3D 小鎮鬼抓人 NPC 趣味隨機名稱 ＋ 優先抓玩家（防互抓）（待部署 DO Worker）**：
  - **已驗證提交檔案**：[`workers/wutai-town-do/src/index.js`](workers/wutai-town-do/src/index.js)（18 組隨機趣味名稱 `TAG_NPC_FUNNY_NAMES`、`_pickDistinctNpcNames(2)`、`_checkTagCatch` 場上有真人逃跑者時 NPC 鬼不互抓）、[`src/games/world3d/tagNpcEngine.js`](src/games/world3d/tagNpcEngine.js)（NPC 當鬼優先鎖定真人玩家並側身避讓其他 NPC，保留逃跑者多人閃避與動態加速）、[`src/games/world3d/remotePlayers3D.js`](src/games/world3d/remotePlayers3D.js)（名牌加寬至 `400×72` 與動態字級縮放）、[`scripts/test_town_3d_contract.mjs`](scripts/test_town_3d_contract.mjs) & [`scripts/test_tag_game_e2e.mjs`](scripts/test_tag_game_e2e.mjs)（修正離場重連測試座標距離與 `tag_toggle_npc` 訊息名稱後全數通過）。
  - **待辦動作**：正式站 `workers/wutai-town-do` 需另行執行 `wrangler deploy` 上線；`wutai-quest` 尚待回傳正式站 10 位小鎮 NPC 聲音參數表給 Muse 同步。

- **2026-12-17 《競技對戰館 / Word Arena》高階魔王「遇強則強」動態升壓 ＋ 對戰館 1P vs 電腦恢復階級強弱感（`src/games/wordArena/WordArenaGame.jsx`）**：
  - **高階魔王動態迎戰（`bossPressure` `0.0 → 1.0`）**：1P 模式對戰 `tier === 'hard'`（`leopard_god`、`bear_titan`）時，追蹤玩家單題作答耗時；連擊 `< 1.1s`（`+0.30`）或 `< 1.6s`（`+0.15`）即升壓，答對率由 `76% / 78%` 平滑拉向 `90%`、反應秒數由 `1.95s / 2.1s` 收緊至 `1.5s`（下限放寬至 `1350 ms` 確保含浮動平均為 `1.5s`），並於血條旁顯示雙語 `⚡ 認真` / `⚡ Focused` 標籤；若玩家放慢（`> 2.2s`）或答錯則 `-0.18` 緩慢退回。
  - **單字館 vs 對戰館 1P 雙軌保留**：單字館 1P 討伐維持魔王大尺寸與強體質；對戰館 1P vs 電腦（`balancedArena`）玩家自選角色與電腦雙方維持 `pvp` 平衡血量／傷害，同時移除原本統一覆寫 `2350 ms` 的寫法並修正首回合抽選傳入 `effectiveRightFighter`，恢復水鹿簡單（`4.2s / 60%`）→ 雲豹、黑熊較難的階級體感。通過 `npm run lint`（0 errors）、`npm run build` 與 6 階段 `node scripts/smoke_test.mjs`。

- **2026-12-17 《霧臺反曲弓射箭賽》決賽對手動態微調與線上補位黑熊級 AI 實作（`public/games/archery-ranking/index.html` / `BattleGame.jsx`）**：
  - **決賽對手動態微調**：於 `endTeamSet()` 累計八強＋四強玩家本人實際每箭總分與箭數；進入決賽時於 `decideFinalOpponent()` 計算 `playerAvg`，若高於該物種決賽基礎能力（`oppMean(animal, 2)`），即微調為 `Math.min(物種上限, playerAvg + 物種加成)`（蛙 `+0.05`～熊 `+0.19` 遞增、蛙上限 `9.25`～熊上限 `9.60`）；玩家平均低於對手則不調整，且所有微調數值全程隱藏不露出；同步支援 `restoreProgress()` 續玩還原。
  - **線上補位與斷線接手 AI**：`archery-pvp` 與 `archery-coop` 缺額補位改以隨機種子抽選動物名，並統一賦予黑熊級數值（`mean: 9.05, vol: 0.55`）；斷線接手（`player-left`）改由隨機動物名補位並以 `MP.leftMap` 跨局／跨輪延續至後續回合；正常出賽對手 AI 與 1P 單人團賽自選隊友維持原物種數值不變。

- **2026-12-17 全站暱稱同步與連線房免重填修正（`ArcheryRankingGame` / `BattleGame` / `IframeGameShell`）**：
  - 修正 `ArcheryRankingGame.jsx` 阻擋 `999999` 訪客暱稱問題（改為有登入身分暱稱即直接帶入如 `[訪客] 大武山歌者`，僅未登入/空白時退回「雲豹小勇士」），並於 `IframeGameShell.jsx` 與 `public/games/archery-ranking/index.html` 新增 `WUTAI_NICKNAME_CHANGE` 即時同步防止非同步載入時間差。
  - 修正 `BattleGame.jsx` 誤讀不存在欄位 `currentStudent?.name` 之歷史 Bug，改為自動追蹤 `currentStudent?.nickname`（學生帶外層全站暱稱、未登入訪客預設帶入「訪客」並於切換帳號時同步更新），無須進連線房再重複輸入暱稱。

- **2026-12-17 《霧臺反曲弓射箭賽》`archery-ranking-bridge-package3` 美術／物理／對話升級整合 + 連線三色靶洞啟用**：
  - 匯入 `archer-girl.webp`、`player-celebrate-girl.webp` 魯凱服飾馬尾女生版射手，選關頁支援男／女切換並存於 `wutai-archery-ranking:gender:v1`（站立射箭、決賽 intro、奪冠團照同步切換）。
  - 遠端靶列以支架腳錨定草地陰影（不漂浮／不雙排）、瞄準靶後改為樹線草地、70 公尺飛行時長調整為 `1.8s`；靶面改留淡淡小洞，並將連線館 `MP` 遠端真人 `landing` 座標接進 `sharedTargetHoles()` 與 `ownHoles()`，三人共用靶位即時顯示紅／綠／藍三色靶洞（`HOLE_COLORS`）。
  - 選關頁清理長段說明（玩過一局後框內小字自動隱藏），動物隊友對話改日式漫畫大頭貼邊、輕晃 `1.5°`、依分數講話並於 `2.6s` 後收起（進入瞄準立即隱藏）；保留 `MP` 連線 3v3 PvP / 3P Co-op 同步引擎、8 字暱稱與去重出題。

- **2026-12-17 英語教學館（`?view=teaching`）新版試用記錄（GPT 基於 `5c5ac61` 開發，目前為本機 `127.0.0.1:5175` 試用版、尚未合併至 `main`）**：
  - **課程與老師工具**：頂列顯示冊別、學期與單元主題；選單收斂為「課本 / 老師專區 / 自由練習」三大入口；老師工具補齊名冊、文法表與快速教案入口。
  - **上課往返保留狀態**：單字、句型送到板書後可直接返回，並保留原本內容與模式（已補齊前版 `4c0b780` 切板書返回會重設之待辦）；單字館、句型積木與神筆書寫統一收進「去練習」，支援原頁或新分頁開啟。
  - **拼音與句型整理**：字母卡合併為單列，本課目標音置前放大並提供左右移動提示；「重組英文」與「看中文說英文」集中至「排句子」，詞性圖例預設收合，代換詞池沿用既有語法與詞性篩選。
  - **視覺對比調整**：保留紅色母音標示，閃卡與句型遮罩改採柔和灰藍色，句型積木字卡底色加深以提升白字對比度。
  - **驗證與待辦**：已於 `1024×768` 橫向視窗檢查五大主頁並實測板書、遊戲返回與老師工具（`lint` / `build` / 全站回歸通過）；尚未以實體 iPad 實機操作，部分長清單仍保留捲動。

- **2026-12-17 英語教學館試用版調整（準備發布）**：教具改為本課活動卡，課堂工具移至頂列並提供抽學生入口，聽音左右跳及節拍唸單字支援同頁滿版與返回。活動卡與單字視覺使用既有 Pre-A1 線稿，補充無尾熊與烏龜線稿；未匹配插圖的單字顯示文字提示。節拍預設使用自製 175 BPM 鼓點，本機選取音檔沿用 183 BPM 原曲對拍及微調，音檔保存在瀏覽器本機。單字及句型切到板書後返回仍會重設目前項目，待後續改善。
- 驗證記錄：整合 `d71fb79` 後，lint 0 errors、build 與 smoke test 全數通過；已在本機檢查活動滿版返回、離線抽學生、手機介面、音檔選取與本機記憶。

- **2026-12-17 正式站複驗必修修正 ＋《霧臺城堡戰爭》2.0–2.5× 視窗距離與鏡頭回防修正**：
  1. **城堡戰爭距離與鏡頭重構 (`public/games/castle-war/index.html`)**：
     - 兩城間距改採實際可視視窗寬 `viewW(reqVisH)` 隨機抽取 `2.0–2.5×`（取代舊 `REF_SCREEN_W = 640`），桌機寬螢幕 (`1280x720` / `1440x800`) 與超寬螢幕 (`1920x700`) 開局均只見我方城堡、敵城完全在畫面右側之外；簡介鏡頭自動掃至敵城再回我方城堡。
     - `ARROW_V` 改依 `viewW` 等比縮放（不依單局 `distFactor` 固定角度）並同步縮放 `kamikaze` 飛行速率，使長距離皆可命中、飛行時間隨距離拉長，且最佳仰角依距離／地形／高山保持分散。
     - 新增 `defendUntil` 與 `enemyThreat` 優先級：`enemyArrows` 越線來襲或命中我方（含防護罩／弓手／城牆／神風）時，即使我方箭仍在空中飛向敵城，鏡頭立刻切為 `defend` 火速回防我方城堡；修正 `75s` 誤判勝利、`G.slotPending`/`phase==='slot'` 防跳過金光池拉霸、`homeCam()` 左界安全距離、天空鏡像與前景地塊延伸消除橫條紋，以及年級預覽連動刷新。
  2. **題庫引擎與射箭競技館對接修正 (`src/utils/bridgeQuestionEngine.js` / `src/games/battle/BattleGame.jsx` / `public/games/archery-ranking/index.html`)**：
     - 修正訪客 `999999` (`grade=99`) 被誤當高年級、自 `abc` 切換中高年級仍卡字母題、3 字母短字產生錯字干擾與辨錯題中文劇透問題，並加入單局字彙與填空題去重，低年級 100% 鎖定聽音辨意題型。
     - `BattleGame` 1P 進入 `ArcheryRankingGame` 時透過 `playerNameOverride` 同步帶入競技館暱稱；射箭賽程表保留 8 字暱稱、標註同分依 X／10 環排序、顯示 `剛射 X(10)` 並即時重算無風氣泡定位。
     - 無頭 Chrome 跨 5 解析度（`1440x800` / `1280x720` / `1920x700` / `1024x768` / `375x667` × 10 局）實測確認兩城距離倍率全數落於 `2.00–2.50`、敵城 0 同框、跟箭／敵箭回防切換與 12 題無重複抽題通過。

- **2026-12-17 《霧臺反曲弓射箭賽 / Wutai Archery Ranking》Bridge v1.0 全站對接與多人連線雙子模式上線（`?view=archery-ranking`）**：
  1. **遊戲與懶載入資產置入 (`public/games/archery-ranking/`)**：
     - 完整置入 Muse Bridge v1.0 `index.html` 與 20 檔資產（14 張 WebP 水彩圖＋6 首 160kbps 延遲載入 BGM），並擴充 `MP` 連線同步引擎支援 `archery-pvp`（3v3 PvP 搶 3 分、90s/45s 局時限、斷線自動補熊級 AI）與 `archery-coop`（1–3P 合作八強淘汰賽，種子鎖定賽程／AI／道具抽籤同步）。
  2. **共用題庫引擎抽取與外殼對接 (`src/utils/bridgeQuestionEngine.js` / `src/games/archery-ranking/ArcheryRankingGame.jsx` / `IframeGameShell.jsx`)**：
     - 抽取 `bridgeQuestionEngine.js` 供城堡戰爭與反曲弓射箭共用 10 題題袋洗牌（`lower` 100% 選單字、`middle` 7:3 選單字/辨拼錯字、`upper` 5:3:2 選單字/辨錯字/句子填空）。
     - 擴充 `IframeGameShell.jsx` 支援雙向 `WUTAI_NET_SEND` / `WUTAI_NET_RECV` 轉發、`bridgeRef` 與自訂結算標題；單人結算接軌 `HonorSubmissionCard`（金幣、排行榜、八星秘典、今日冒險任務、訪客 `999999` 隔離）。
  3. **全站入口與多人連線 6 格座位擴充 (`App.jsx` / `Lobby.jsx` / `LeaderboardView.jsx` / `dailyAdventureHelper.js` / `BattleGame.jsx` / `smoke_test.mjs`)**：
     - 接入「競技殿堂（9 款挑戰）」、四大天王「遊戲之王」榜單、今日冒險任務池、`BattleGame` 1P 練兵入口與房間 `1001`–`1003` 擴充至 **6 格座位**（支援紅藍分隊與 10/30/70m 距離切換，連線僅計勝場不發金幣）。
     - 通過 `npm run lint`（0 errors）、`npm run build`（28.98s）、6 階段 `smoke_test.mjs`（含 `archery-ranking` G1/G4/G6 題型注入）與無頭 Chrome `archery-pvp` / `archery-coop` 連線協定實測。

- **2026-12-17 大廳「競技殿堂」更名與《霧臺反曲弓射箭賽 / Archery Ranking》交接定案（已完成對接）**：
  1. **館別更名 (`Lobby.jsx` / `LeaderboardView.jsx`)**：依專案規劃將原「極速反應」更名為 **「競技殿堂 (`COMPETITIVE ARENA`)」**（內部 `id: 'speed'` 維持相容），準備容納競技攻防與射箭等高品質競技遊戲。
  2. **反曲弓射箭賽交接定案 (`docs/ai-handoff/archery-ranking/`)**：
     - 收錄 Muse `archery-ranking-bridge-package.zip` Bridge v1.0 規格書（[`2026-12-17-claude-bridge-v1-archery-ranking.md`](docs/ai-handoff/archery-ranking/2026-12-17-claude-bridge-v1-archery-ranking.md)）與架構決策備忘（[`2026-12-17-design-decisions.md`](docs/ai-handoff/archery-ranking/2026-12-17-design-decisions.md)）。
     - **已拍板規格**：競技殿堂（1P 個人排名賽 1v7 AI ＋ 單人團賽八強戰）＋ 多人連線館（房間 `1001–1003` 擴充至 6 格座位，區分「3v3 玩家對戰 PvP」與「3P 合作八強戰 vs AI」，無 2P 同機）；題庫沿用城堡戰爭「10 題題袋洗牌」詞彙／拼字／句型填空（不新增口說／手寫）。下一輪新對話即可直接開始整合實作。

- **2026-12-17 《霧臺城堡戰爭 / Wutai Castle War》r2 覆蓋升級（木牌前景圖層＋神風逐箭分流鎖定）**：
  - 套用 `castle-war-bridge-package-r2.zip` 之 `public/games/castle-war/index.html`（木牌繪製於城堡／弓手／箭矢之後確保暱稱不遮擋、神風逐箭分散鎖定存活弓手與城垛掩體再牆塊、越山俯衝不卡建築），並完整保留 Bridge v1.0 雙語／日夜／年級連動修復與 `10 題題袋洗牌`（`7:3`／`5:3:2`）。

- **2026-12-16 《霧臺城堡戰爭 / Wutai Castle War》改採 `IframeGameShell` + Bridge v1.0 原型直嵌上線（`?view=castle-war`）**：
  1. **零誤差原型直嵌 (`public/games/castle-war/index.html` + `src/components/common/IframeGameShell.jsx`)**：
     - 直接嵌入 Muse `castle-war-bridge-package.zip` 原版單檔（100% 保留水彩山谷、三種城堡、中央高山、烏鴉、三輪拉霸、煙火與 19 種 Web Audio 音效），透過 `postMessage` 實作 **Bridge v1.0**（`WUTAI_GAME_READY` / `WUTAI_INIT` / `WUTAI_QUESTIONS` / `WUTAI_THEME_CHANGE` / `WUTAI_LANG_CHANGE` / `WUTAI_GAME_COMPLETE` / `WUTAI_EXIT_GAME`）。
     - 外殼由 [CastleWarGame.jsx](src/games/castle-war/CastleWarGame.jsx) 與 [castleQuestionEngine.js](src/games/castle-war/castleQuestionEngine.js) 依年級分流生成 50 題題包（低年級選單字、中年級選單字＋辨拼錯字、高年級選單字＋辨錯字＋句子填空），並統一由 `HonorSubmissionCard` 處理金幣、排行榜、八星秘典、今日冒險任務與訪客 `999999` 隔離。
  2. **AI 共同交接留言板 (`docs/ai-handoff/`)**：建立 `README.md`、`HANDOFF-PRINCIPLE.md` 與 `castle-war/` 交接紀錄。

- **2026-12-15 《霧臺城堡戰爭 / Wutai Castle War》單人版（1P vs AI）進站上線（`?view=castle-war`，極速反應館 & 連線館練兵入口）**：
  1. **核心物理與城堡系統 (`src/games/castle-war/core/{rng,castleConfig,physics,bonusPool,state,ai}.js`)**：
     - 實作三種隨機城堡（矮厚型 7×4 護城河木橋、標準型 6×5 石板台地、高塔型 5×7 岩石基座）、隨機距離 `1.5–2.5` 畫面寬、約 `30%` 局中央可破壞高山（普通箭剝石、火箭燒洞熄火、炸彈掏空垮塌不浮空）、8–80° 張弓拖曳仰角（起始 12–30°）、防護罩（10s / 30 點）、單一事件導演（陣雨熄火 / 山嵐濃霧干擾 / 烏鴉彩蛋）與 60s 加時倍率，並於日夜切換同步星月點燈與 BGM 音量。
  2. **年級分流「隨機亂入」題庫引擎 (`src/games/castle-war/castleQuestionEngine.js`)**：
     - 完整對齊課本單字庫 (`hereWeGoTextbookData` / `words`)、`alphabetEngine` 與 `sentenceBooks2to4` / `sentenceBooks5to8`：低年級（選單字）、中年級（選單字＋辨拼錯字）、高年級（選單字＋辨錯字＋句子填空），搭配 `< 1s` 三階拉霸（普通/銀光/金光與神風必中）與 Web Audio 合成音效＋Pixabay BGM (`public/audio/bgm/castle_war_medieval.mp3`)。
  3. **全站整合與 6 階段驗證**：接入 `Lobby`（極速反應第 8 款）、`BattleGame`（1P 練兵）、`LeaderboardView`、`dailyAdventureHelper` 與 `HonorSubmissionCard`，通過 `npm run lint`（0 errors）、`npm run build`（36.55s）與 6 階段 `smoke_test.mjs`（含 G1/G4/G6 題型與射擊 E2E）。

- **2026-12-14 《霧臺守護戰棋 / Wutai Tactics》備戰營地、第 0 關中文語音互動教學與 Boss 登場橫幅上線（`c043245`）**：
  1. **備戰營地 (`SrpgPrepCamp.jsx` / `public/assets/srpg/prep-camp-background.webp`)**：
     - 整合 16:9 水彩繪本備戰底圖（壓縮至 `1600×900` / ~245 KB），上方 5 座原民圖騰石座精準疊加出戰角色立繪、陰影與標籤，下方苧麻蓆顯示英雄池（`SPD / MOV / RNG`、技能與朝向反擊詳情、未解鎖鎖頭提示與敵軍預覽）；支援 `localStorage` 陣容記憶、少派人（≤ 2 人）高手挑戰通關 `+20%` 金幣、中英雙語／日夜版與手機直立自適應。
  2. **第 0 關「神山訓練營」＋ `zh-TW` 語音引導 (`SrpgTutorialCoach.jsx` / `srpgRoster.js` / `audio.js`)**：
     - 備戰營地右上角常駐「📖 新手教學」按鈕（首次進入以不擋版面之浮動歡迎條提示，完成或略過後收進按鈕內供反覆練習）；包含備戰選角 2 步、戰場 3 大區域聚光燈（順序條／移動藍格／作答區），以及演練 A（打正/側面會被近戰反擊）、演練 B（吟唱者補血）、演練 C（繞背 `+50%` 免反擊必殺）。
     - `src/services/audio.js` 新增 `speakChinese()` 支援繁體中文瀏覽器 TTS 引導與重聽按鈕（英文作答 `quiz` 階段自動讓道不搶英文單字發音）。
  3. **Boss 登場過場橫幅 (`SrpgBossIntroBanner.jsx` / `WutaiSrpgGame.jsx`)**：
     - 第一關開戰自動播放 3.2 秒「水鹿靈使」登場台詞與十字群補戰術提示（點擊可略過），通過 `lint`（0 errors）、`build` 與 `smoke_test.mjs` 6 階段全量驗證。

- **2026-12-14 《籃球神射手 / Hoop Master》節拍對齊 BGM 與 3D 賽場氛圍升級（`eec807b`、`676d467`）**：
  - 新增 45s 經典與 60s 狂熱雙節拍對齊 Pixabay BGM 曲目；優化擦板投籃容錯 (`hoopsPhysics.js`)，並於 `HoopsCanvas3D.jsx` 加入夜間霓虹柱脈動、日間應援氣球彈跳、末 10 秒鏡頭微震與進球／結束彩帶粒子爆發 (`confettiBurstSeq`)。

- **2026-12-14 《霧臺守護戰棋 / Wutai Tactics》第一關「湖畔草原」上線（`?view=srpg`，單字館「探索解謎」）**：
  1. **純邏輯戰棋引擎與 Phase 2 戰鬥數值 (`src/games/srpg/{isoMath,srpgRoster,srpgEngine,srpgAi,srpgQuestionEngine}.js`)**：
     - 實作 2:1 等角投影與 `screenToTile` 數學反算、`6×6` BFS 移動與 `findMovePath` 逐格步行路徑、Fire Emblem 藍/淡紅預覽/紅/綠範圍、8 格 CT 輪動條、正面 100% / 側面 +20% / 背面 +50% 傷害與反擊規則（背擊／魔法不反擊）、評分制敵方 AI（集火收頭、側背走位、水鹿範圍補血），並支援單角 `controller: 'ai'` 自動派駐隨機 AI 助戰小兵（山兔或樹蛙）。
     - 實裝三位數平衡數值：男勇士（`380 HP / 118 ATK / 25 DEF / 格檔 10% / 閃避 10% / 雙連斬 0.58x+0.58x`）、青年吟唱者（`330 HP / 90 魔攻 / 回合初自補 10% / 單體補血 損血 50%+60`）、水鹿 Boss（`Boss 加成 ×1.35 HP / ×1.15 ATK`、無 CD 十字補血 `+100`）；預留 `team` 與 `controllers` 支援未來 1P/2P 對戰擴充，並附獨立平衡模擬器 `scripts/simulate_srpg_balance.mjs`。
  2. **2D 繪本等角表現、GPT 四向動作精靈與雙欄零跳動 UI (`SrpgCanvas.jsx` / `WutaiSrpgGame.jsx` / `scripts/process_srpg_assets.mjs`)**：
     - 透過 Sharp 管線將 `SRPG/` 與 GPT 動作精靈圖裁邊、歸一化腳底 `pivot`／`bladeTip`／`orb` 錨點並轉壓縮為 52 檔精靈＋5 檔頭像＋背景 WebP (`public/assets/srpg/`)，原始 `SRPG/` 列入 `.gitignore` 僅留本機；實作男勇短衝二連斬兩段跳字、女吟螺旋繞身光粒、水鹿杖頭發光、三角色 `hit` 受擊、格檔音效/閃避左右閃身、`1.16×` 微縮＋前景半透明讓路（`alpha=0.38`）與點擊敵我角色顯示移動範圍。
     - 桌機／橫向 iPad 採「左戰場＋右固定指揮作答欄」、手機直立採「上戰場＋下固定面板」，全程零跳動零捲動；**走位不限時、3 選 1 英語答題才啟動 20 秒倒數**（答錯/超時顯示正解＋`0.78x` 慢速發音並原地休息），支援滑鼠、觸控（確定 OK / 取消 Cancel）與鍵盤（WASD/方向鍵/Enter/Esc/1-3），以及雙語／日夜版。
  3. **系統整合與驗證 (`Lobby.jsx` / `App.jsx` / `StudentContext.jsx` / `LeaderboardView.jsx` / `smoke_test.mjs`)**：
     - 註冊於單字館「探索解謎」與 `?view=srpg` 直達，通關第一關寫入 `daily_quest._srpg_progress` 收錄已解鎖水鹿並於備戰營地解鎖派遣（訪客 `999999` 本機隔離），並通過 `lint`、`build` 與 `smoke_test.mjs` 6 階段全量驗證。（後續待辦：連動 8 星寶典、第 2–6 關與 1P/2P 對戰）。

- **2026-12-13 《籃球神射手 / Hoop Master》v2.0 電子立式 2×2／2+1 商用街機全面改版（`?view=hoops`）**：
  1. **部件化商用機台與節拍連動 LED (`src/games/hoops/{ArcadeHoopsGame,HoopsCanvas3D}.jsx` / `hoopsAudioEngine.js` / `public/assets/hoops/*.webp`)**：
     - 依真實街機比例重構立式機台：頭頂七段 LED 看板（`BONUS | TIME | SCORE`＋10 格連擊能量條）、36 顆跑馬燈泡即時對應背景音重低音與連擊追逐波、電動機械式攔球門（待機升起／投幣開局放下）、斜坡回球道與前槽 5 顆實體籃球；搭配 Nano Banana 3 生成 4 張純淨無字部件貼圖 (`cabinet_lcd_bg.webp`, `cabinet_chassis_decal.webp`, `cabinet_ramp_deck.webp`, `arcade_hall_night.webp`)，兼顧夜間電玩城與日間大武山賽場。
     - `hoopsAudioEngine.js` 優先讀取 `/audio/bgm/hoops_arcade.mp3`（含 Cloudflare SPA `Content-Type` 防呆），若未放置則平滑退回 `/audio/beats/beat.mp3`＋128/138 BPM 脈衝，並透過 Web Audio `AnalyserNode` 驅動 36 顆燈泡與末 10 秒全機紅閃警戒；`src/services/audio.js` 新增投幣開機 (`hoopCoinStart`)、攔球器開閉 (`hoopGateClack`)、連擊獎鈴 (`hoopBonusChime`) 等街機音效。
  2. **零鍵盤偏心純滑甩多球與防盲刷計分 (`hoopsPhysics.js` / `hoopsQuestionEngine.js`)**：
     - **純手勢公平競技**：移除所有鍵盤快速投籃按鍵，桌機滑鼠與平板／手機觸控完全統一為「向上滑甩軌跡連投（`0.13s` 冷卻、最多 8 球同飛）」，輕甩投下排、高甩投上排；一二年級為 `2+1` 倒三角 3 框（含聽音／順序／大小寫），三～六年級為 `2×2` 四框雙排。
     - **雙節奏與黃金彩框機制**：**經典 45 秒 (`classic`)**（前 30 秒靜止、末 15 秒輕幅左右晃動＋2× 彩球）；**狂熱 60 秒 (`frenzy`)**（前 30 秒靜止、中 15 秒反向小晃、末 15 秒加快晃動＋框體呼吸縮放＋40% 機率於正解框開啟 `★ +120` 黃金獎框＋BGM `1.08×` 衝刺）。
     - **防盲刷急升連擊階梯**：答錯或誤中他框不扣分、不強制跳題，但立即將連擊歸零；連對獎勵為 `20 → 40 → 80 → 120 → 180 → 250+` 階梯加空心 `+50`，且智慧處理換題時仍在空中的前題正解補球（進球僅加 `+10` 且不破連擊），鼓勵先聽讀再連投。
  3. **手機直屏滿版取景與雙語／日夜版全站驗證**：
     - `HoopsCanvas3D.jsx` 依長寬比自動切換雙視角攝影機：直屏手機（`< 0.85`）將機台雙柱推至螢幕兩側滿版呈現（約佔螢幕 85%～90%）並完整露出 5 顆球槽；桌機寬屏（`>= 0.85`）保留題目懸浮膠囊與頭頂跑馬燈安全間距；同步完成中英雙語、日夜版、`Lobby.jsx`、`HonorSubmissionCard`（`hoops-vocab` / `hoops-abc`）、`dailyAdventureHelper.js` 與 `smoke_test.mjs` 6 階段全自動 E2E（後續待辦：2P 並列雙機台與 2v2 火焰連線合作）。

- **2026-12-12 階段 1 零成本對外開放（校外自訂前綴 `3 中＝6 英` ＋ 學習年級 ＋ 跨裝置存檔繼承碼 ＋ Worker AI 伺服端 IP 限流）**：
  1. **校外自訂前綴與學習年級 (`studentIdHelper.js` / `StudentContext.jsx` / `StudentProfileModal.jsx` / `LeaderboardView.jsx` / `Lobby.jsx` / `dailyAdventureHelper.js` / `supabase.js` / `I18nContext.jsx`)**：保留 `999999` 純本機隔離與全部防過載護欄（3D 10 席／5 分鐘、對戰限 `#1` 房、AI 跳過 Gemini），開放自訂 `[前綴]`（嚴限 `6` 顯示單位＝3 中文字或 6 英數字，預設 `[旅人]`/`[Scout]`，擋下 `教師`/`霧臺`/`4甲`/`G4A` 等本校師生冒充前綴與不雅詞）並可自選學習年級（`全冊`或`1~6 年級`）；排行榜維持可上榜且以 `[自訂前綴] 暱稱` 明確區隔本校生（`uploadScore` 強制 `<= 20` 字保護 DB 約束）。
  2. **跨裝置存檔繼承碼 (`guestSaveCodeHelper.js` / `StudentContext.jsx` / `StudentProfileModal.jsx`)**：純前端 `WT1-<base64url>.<fnv1a8>` 匯出／匯入，零 Supabase 負擔即可攜帶前綴、暱稱、學習年級、頭像／外框、金幣、積分、背包與八冊秘典星星，含校驗碼與竄改／超額防禦；於校外通行證工具列與登入表單皆可直接匯入。
  3. **Worker `/api/ai-npc` 伺服端 IP＋身分雙軌限流 (`workers/wutai-town-do/src/index.js` / `npcAiCatalog.js` / `NpcAiChatModal.jsx`)**：DO SQLite 新增 `ai_npc_rate_limit` 表並於伺服端重驗正式生 6 碼；校外訪客限每 IP `5 次/分`、`15 次/日`＋每裝置 `3 次/日`，本校生限每座號 `20 次/日`＋每 IP `30 次/分`、`250 次/日`（兼顧校園 NAT 共用 IP），回傳 HTTP `429` 並由前端友善雙語提示。*(註：Worker 端限流須於本機執行 `npx wrangler deploy` 部署 `workers/wutai-town-do` 後正式生效)*。
  4. **驗證通過**：`node --check workers/wutai-town-do/src/index.js`、`node scripts/test_guest_stage1.mjs`、`npm run lint`（0 errors）、`npm run build` 與 6 階段 `node scripts/smoke_test.mjs`（14 款遊戲 × 4 身分 100% 通過）。

- **2026-12-12 Word Arena iPad 選項按鈕狀態殘留修正（`805f367`）**：
  - 修正 `src/games/wordArena/WordArenaGame.jsx` 與 `WordArena2v2View.jsx` 換題後 iPad 觸控殘留 hover／pressed 樣式問題。

- **2026-12-11 英語教學館教具區三大工具擴充（`9213bc5`、`03d65b9`、`9f3ef1a`、`35574b9`、`0d3ac74`、`ce58ee0`）**：
  1. **單元單字與句型轉盤**（`UnitSpinnerTool.jsx` / `TeachingToolsStudio.jsx` / `EnglishTeachingStudio.jsx`）：支援於開放式教具區自動萃取選定單元單字與句型進行抽題。
  2. **`Phonics Jump!` 節拍 TPR 遊戲**（`PhonicsJumpGame.jsx` / `phonicsJumpBank.js` / `?view=phonics-jump`）：支援自訂音素題池、暫停與錄音室音素音檔；鎖定偶數 4/6/8 拍小節、補償 TTS 延遲與收斂連續 `b->b` 脈衝；依 BPM 動態調整語速、優先選單音節字並於多音節題組自動限制最高 BPM。
  3. **`Say The Word On Beat` 課堂節奏工具**（`SayTheWordOnBeatGame.jsx` / `sayOnBeatVocabVisuals.js` / `public/audio/beats/beat.mp3` / `?view=say-on-beat`）：內建節拍音檔與單字視覺卡片，並支援本機 MP3 節拍透過 IndexedDB 跨重整持久保存。

- **2026-12-10 手機介面、鷹眼神探計時與 3D 書局視角修正（`d8bfc53`）**：
  - `DailyAdventureFloatingPill.jsx` 移至右上角避免遮擋、`Lobby.jsx` 修正標題截斷、`VocabSpotterGame.jsx` 延後至預載完成才開始計時、`wutaiBookstoreIndoor.js` 修正進場預設朝向書店內部。

- **2026-12-10 正式站六項實測問題修復（2v2 開戰／1v1 角色血量同步／訪客 `[教師]` 標籤／3D 訪客 5 分鐘保底）**：
  1. **Word Arena 2v2 開戰崩潰修復 (`WordArena2v2View.jsx`)**：修正 `ARENA_STAGES` 為物件而非陣列導致 `ARENA_STAGES[2]` 回傳 `undefined`、進而存取 `stage.bg` 拋出 `TypeError` 之錯誤，改為 `ARENA_STAGES.altar` 並支援日夜版 `bgDay`/`bgNight` 切換。
  2. **Word Arena 1v1 角色與最大血量同步 (`BattleGame.jsx`)**：將對手預設角色由 `leopard_god` 改為與本機一致的 `rukai_warrior`，並於房間 `presence` (`track` / `sync`) 與 `game-start` 廣播夾帶 `fighterId`、`fightersMap` 與單調遞增時間戳 (`arenaFighterTsRef` / `fighterUpdatedAt`)，確保快速選角時舊版 `presence sync` 不會覆蓋較新的 `arena-fighter` 廣播，雙端預覽與開局角色 `maxHp` 完全一致。
  3. **訪客 `999999` 誤標 `[教師]` 標籤修復 (`StudentContext.jsx`)**：修正 `isIsolatedLocalAccount` 分支硬編碼 `grade: '98'`、`seat: '01'` 之錯誤，改依 `getLocalTeacherProfileConfig(studentId)` 寫入 `grade: '99'`、`seat: '99'`，並於 `loadLocalTeacherProfile` 讀取舊快取時同步校正，徹底消除訪客右上角與通行證姓名顯示 `[教師]`。
  4. **3D 小鎮訪客 5 分鐘限時客戶端保底 (`WutaiTown3DGame.jsx`)**：當遠端 Worker 尚未回傳 `guestExpiresAt` 時，由客戶端為 `isGuestStudent` 啟用 5 分鐘倒數 (`⏱ 4:59`) 與到點強制退場 (`handleKickedOut`)，確保 HUD 倒數與體驗上限穩定生效。（註：伺服器端 10 席上限、強制踢出與 AI 分流須同步部署 `workers/wutai-town-do` Worker）。

- **2026-12-10 訪客保護機制（本機隔離／AI `0/3`／3D 10 席＋5 分鐘倒數／對戰限 #1 房）＋ 3D 任務橫幅一鍵接取 ＋ 3D 純視覺小跳 (`Jump!`)**：
  1. **訪客 `999999` 純本機隔離 (`src/context/StudentContext.jsx`)**：比照 `980001` 將 `999999` 納入 `isIsolatedLocalAccount`，存於 `localStorage` (`wutai_guest_profile_999999`)，不再讀寫 Supabase `student_profiles` 與 `profile-sync`。
  2. **訪客 AI 聊天 `0/3` ＋ 不搶學生 Gemini 額度 (`npcAiCatalog.js` / `NpcAiChatModal.jsx` / `workers/wutai-town-do/src/index.js`)**：訪客每日對話上限調降為 `3` 次（正式生維持 `20` 次），後端 `/api/ai-npc` 偵測 `isGuest` 自動跳過 Tier 1 Gemini，改由 Groq → Workers AI → 離線句庫接手。
  3. **3D 小鎮訪客 10 人內限 ＋ 5 分鐘強制登出 (`workers/wutai-town-do/src/index.js` / `useTownMultiplayer.js` / `WutaiTown3DGame.jsx`)**：DO 新增隱藏上限 `MAX_GUEST_STUDENTS = 10`（UI 維持顯示 `X/30` 不暴露身分比例），並於連線滿 5 分鐘時觸發 `guest_timeout` 強制退場（若當鬼則立即以 `isExplicitLeave: true` 場內換鬼且不計 `tag_ghost_quits` 懲罰），HUD 同步顯示 `⏱ 4:59` 倒數與最後 30 秒提示。
  4. **連線對戰館訪客僅限 `#1` 房 `1001` (`BattleGame.jsx`)**：`1002`、`1003` 鎖定為學生專屬房，訪客僅可開立或加入 `#1` 體驗房。
  5. **3D 任務橫幅一鍵接取 (`quest_accept`) (`workers/wutai-town-do/src/index.js` / `useTownMultiplayer.js` / `WutaiTown3DGame.jsx`)**：任務期間晚進場（或剛離開鬼抓人）玩家狀態維持 `none`（不擋玩鬼抓人），上方任務橫幅顯示雙語「**接取任務 / Accept Quest**」按鈕，點擊即切為 `accepted`（頭頂冒 `!` ＋ 領取臨時代金）。
  6. **3D 純視覺小跳 (`Jump!`) (`World3DCanvas.jsx` / `remotePlayers3D.js` / `useTownMultiplayer.js` / `WutaiTown3DGame.jsx` / `workers/wutai-town-do/src/index.js`)**：左下萬向搖桿＋右下圓形 `Jump!` 鈕（桌機同步支援 `Space` 空白鍵），採 `450ms`、高度 `0.82` 拋物線純視覺彈跳並透過 `player_jumped` 廣播給同鎮玩家；不改變移動速度與 X/Z 碰撞，不可跨越或躍上物體，維持鬼抓人公平性；綠色互動鈕固定於 `Jump!` 左側不重疊，且室內同步生成今日外師 3D 模型。
  7. **Word Arena 2v2 團體連線對戰上線 (`arenaRoster.js` / `WordArena2v2View.jsx` / `WordArenaGame.jsx` / `BattleGame.jsx`)**：
     - 連線對戰館選 `word-arena` 時，**2 人開戰自動走 1v1 (`pvp`)、3～4 人開戰自動走 2v2 (`pvp2v2`)**（3 人開戰第 4 席自動補標準 AI）。
     - `PVP2V2_STATS` 經 36 組 × 26,640 場模擬收斂至 `48.4%～55.4%` 平均勝率（飛鼠 `5.5s` 限時降落、野豬 `4.8s / 24%` 相乘減傷、雲豹 `<=50%` 狂暴 `1.5x`、黑熊疊傷 `x1.06`、男女勇補強續戰與突刺）。
     - 採雙人合體血條與百分比半血／殘血判定、左隊 1P 上後／2P 下前微疊（右隊鏡像）與能量波動畫、**房主權威結算 `arena-2v2-state`**，隊友中途斷線由 AI 即時接手（房主斷線由房主繼承接手）。

- **2026-12-10 《石板圍地盤》1P/2P ＋ 3 欄式對戰競技館 ＋ Word Arena 五五波平衡 ＋ 3D 小鎮覆核修復上線（三輪正式站黑箱覆核通過，`05d7bbe`）**：
  1. **《石板圍地盤 / Slate Dots & Boxes》（`src/games/dots/dotsEngine.js` / `DotsAndBoxesGame.jsx` / `public/assets/dots/{dots_courtyard_bg,dots_slate_slab}.webp`）**：
     - `4×4` 魯凱頁岩棋盤隨機註銷 1 格（剩 15 格奇數防平手）＋ 隨機 3 條不重疊且不成「ㄩ」字預設線；搭配朝陽大武山庭院背景、立體石鑿深坑錨點、凹槽石縫與 AI 最後一手 SVG `<animate>` 呼吸脈衝光暈。
     - **操作與版面**：全頁無干擾頂欄（隱藏全域 `<Header />`）；支援「單點石槽中央」、「拖曳連線」與「點 A 錨點 → 點 B 錨點」三種畫線方式；桌機維持 `320×320` 大石板、手機直向單欄作答、手機橫向（`max-md:landscape`）自動切換左 `215×215` 石板＋右作答區；進行中重開須二次確認。
     - **年級分流與防漏洞規則**：依 `book === 'abc'` 或 `selectedUnits.includes('abc')` 出字母題（一年級自動播音 3 選 1、二年級大小寫 3 選 1、三～六年級 `w.en`/`w.zh` 四選一）；答對成格必畫下一線（無放棄鈕，+5 秒上限 30 秒）；**禁止免費 Pass**（答錯／作答超時／畫線超時呼叫 `applyPenaltyEdge` 強制補畫 1 條線並換手，優先抽不成格邊，若必成格則分數歸對手）；**2P 同機零金幣／零積分／不計連線勝場榜**（僅 1P 對 AI 獲勝發獎）。
  2. **連線對戰館 3 欄式架構與單分頁席位辨識（`BattleGame.jsx`）**：
     - 原館海報虛化＋玻璃擬態入口（手機上／中／下極簡排列），自動帶入登入姓名＋暱稱修改彈窗；左欄（`1P vs 電腦`）與中欄（`2P 同機`）免開房且**不觸發 Supabase Realtime 探測**；右欄（`多人連線`）進入後才 1-Shot 探測 `1001～1003` 三房；修正 `myDeviceIdRef` 加上分頁隨機碼避免同瀏覽器雙分頁兩席皆標為「你」。
  3. **Word Arena 對戰館五五波平衡模式（`WordArenaGame.jsx` `balancedArena={true}`）**：
     - 由對戰館進入時 8 位角色全數解鎖（極速館仍維持漸進討伐解鎖），右側不顯示可挑魔王轉盤而改為「開戰時隨機盲抽對手」，雙方套用 `pvp` 平衡體質（預覽與實戰一致）且 AI 統一為 `2,350 ms` 競技標準速度。
  4. **神筆順每日任務結算修復（`HandwritingGame.jsx`）**：
     - 全數挑戰完成時呼叫 `completeDailyAdventureTask('adv_game_handwriting', { skipDurationCheck: true })`；全數任務達成後右下角懸浮膠囊自動隱藏。
  5. **3D 霧臺小鎮鬼抓人室外限制與傳送清按鈕（`World3DCanvas.jsx` / `WutaiTown3DGame.jsx`）**：
     - 快速傳送（`teleportRequest`）時立即清除 `nearestId`／`nearestSeat`／`nearestAction`，消除退出診所傳送到影城後右下仍殘留「走進貓頭鷹診所」按鈕；「我要玩鬼抓人」與「離開鬼抓人」按鈕僅於室外顯示（所有室內與雪梨隱藏），離開 3D 小鎮時同步呼叫 `leaveTagGame()` 觸發 Worker 計次。
  6. **Pre-A1 蘇格拉底 60 題批次生成腳本就緒（`scripts/generate_socratic_hints.mjs`）**：支援以 `gemini-4-hydrogen`（`thinkingLevel: 'low'`，15 題/批）生成閱讀與克漏字 60 題防劇透引導提示，待後續接線至檢定館易錯複習 💡 燈泡功能。

- **2026-12-08 全站「今日冒險任務 (`Daily Adventure`)」雙軌上線（與校長室小鎮探索委託徹底分流）**：
  1. **核心抽選引擎與雲端保護 (`src/utils/dailyAdventureHelper.js` / `accountTransferHelper.js` / `StudentContext.jsx`)**：
     - 依「日期＋座號」確定性隨機抽出 3 項任務（排除多人 `battle`，保底最少 2 款單人遊戲、最多 1 項檢定），並依學生年級與當學期自動帶入冊別／`abc` 免選範圍直達。
     - 雲端雙軌同步於 `daily_quest._daily_adventure`（採同日聯集融合，跨裝置不遺失）；**訪客採純體驗模式不寫入 `localStorage` 跨人紀錄**，確保公用平板不鎖死下一位訪客。
     - 獎勵機制：正常完賽（有效停留 `>= 8s` 且有互動，不論勝敗）每項 `+5` 金幣，3 項全達成額外 `+10` 金幣（每日共 `+25` 金幣）。
  2. **首頁引導、館內懸浮膠囊與慶祝條 (`DailyAdventureBanner.jsx` / `DailyAdventureModal.jsx` / `DailyAdventureFloatingPill.jsx` / `Portal.jsx`)**：
     - 進首頁無身分自動跳出一次登入框；登入後每日首次進首頁彈出開門任務視窗；首頁 7 大主館正上方呈現三張並排任務卡（手機極簡 3 格），全達成後顯示慶祝條並於 **5 分鐘後自動收掉回歸一般畫面**。
     - 館內右下角常駐呼吸懸浮膠囊（`🎯 0/3`），全達成後徹底消失本日不再出現；頂列 `<Header>` 維持 6 顆按鈕不塞爆。
  3. **全站 13 款遊戲結算串接 ＋ 推廣期 `1 題` 體驗 ＋ 浮動引導與目標發光 (`HonorSubmissionCard.jsx` / `DailyAdventureGuideOverlay.jsx` / `LanguageLabHub.jsx` / `DialogueEngine.jsx` / `NpcAiChatModal.jsx` / `Phonics` / `PureMcqExamView.jsx`)**：
     - 13 款單人遊戲於 `HonorSubmissionCard` 自動檢核完賽領獎；聽說館、NPC AI 聊天、自然發音與檢定館支援推廣期 `DAILY_QUICK_QUIZ_COUNT = 1` 題體驗，並搭配頂部可關閉之「浮動引導膠囊」與目標按鈕金色呼吸發光。
  4. **驗證完成**：通過 `npm run lint`（0 errors）、`npm run build`（29.47s）與 6 階段 `node scripts/smoke_test.mjs`（14 款遊戲 × 4 身分 100% 通過）。
  5. **Word Arena 魔王反應加速 ＋ 男勇士 1P/PvP 分流平衡（`arenaRoster.js` / `WordArenaGame.jsx`）**：
     - 高階魔王反應放寬門檻由 `3.0s～3.2s` 調整為動態節奏：`leopard_god` `reactionMs: 1950` / `minReactionMs: 1500`、`bear_titan` `reactionMs: 2100` / `minReactionMs: 1600`。
     - 男勇士（`rukai_warrior`）採 1P/PvP 分流：**1P 討伐魔王「疾風突刺」增強為 `+85` 傷害**（拉近與女勇勝率），**2P 與多人連線 PvP 透過 `getCombatStats` 覆寫維持 `+50`**，完整保留 8 角 PvP 平衡區間。

- **2026-12-08 3D 霧臺小鎮全 9 大地標室內／園區全數完工！新增「百步蛇集會所 (`wutai_plaza_indoor`)」＋「飛鼠公園 (`wutai_park_indoor`)」＋「貓頭鷹診所 (`wutai_clinic_indoor`)」＋「霧臺客運站 (`wutai_station_indoor`)」**：
  0. **百步蛇集會所 (`worlds/wutaiPlazaIndoor.js` / `plazaBuilders3D.js`)**：
     - 建置 `20m × 20m` 挑高 `6.8m` 魯凱族石板集會殿堂：使用天然石板牆／石板地磚／百步蛇菱形圖騰帶、6 根對稱雕刻石柱與閃爍火把、中央二階圓形聖火壇、8 張環形議席長椅、北側百步蛇與高山百合聖徽＋神聖陶甕、東側勇士禮刀工藝架、西側七彩琉璃珠牆與西北側百合設計師櫃台。設 `allowInTag: false`（鬼抓人期間閉館）。
  1. **飛鼠公園 (`worlds/wutaiParkIndoor.js` / `parkBuilders3D.js`)**：
     - 建置 `44m × 44m` 大型獨立生態園區，預設攝影機距離拉遠至 `15.5m`（俯角 `0.44`、滾輪最遠 `26m`）呈現全景一覽，並支援四季天色／粒子／日夜燈光聯動。
     - 含**中央生態湖（水波脈動＋睡蓮）、雙向木橋、湖心觀景涼亭、環湖木棧步道與 4 張可入座長椅**、**兒童遊樂區**（彩虹溜滑梯、擺動鞦韆、上下翹翹板與雙語單字互動牌）、**飛鼠長老生態運動小舖**、大武山生態看板與非阻塞飛舞彩蝶。設 `allowInTag: true`，可於公園環湖追逐鬼抓人。
  2. **貓頭鷹診所 (`worlds/wutaiClinicIndoor.js` / `clinicBuilders3D.js`)**：
     - 建置 `16m × 14m` 明亮診所空間：含掛號藥局櫃台（**貓頭鷹醫師 Dr. Owl**）、健康診療床與隔簾、Snellen 視力檢查表、身高體重計、薄荷潤喉糖保健櫃、溫開水飲水機與 3 張可入座候診椅，對齊 Book 6 健康單字互動。設 `allowInTag: false`，鬼抓人期間鎖門不可進入。
  2. **霧臺客運站 (`worlds/wutaiStationIndoor.js` / `stationBuilders3D.js`)**：
     - 建置 `18m × 14m` 開放式客運大廳：含售票亭（**雄鷹站長 Station Master Eagle**，保留前往雪梨歌劇院航班入口）、時刻表路線大看板、世界明信片與悠遊卡機、室內月台與綠色霧臺客運巴士、山林自行車架與 4 張可入座候車長椅。設 `allowInTag: true`，鬼抓人期間可自由跑進跑出追逐，且自動停用所有非鬼抓人互動。
     - 同步更新 `workers/wutai-town-do/src/index.js` 之 `TAG_ALLOWED_SCENES`（補入 `wutai_station_indoor` 與 `wutai_cinema_indoor`）與 `VALID_INDOOR_SCENES` 通用校驗。*(Worker 修改待部署 `wrangler deploy`)*
  3. **鬼抓人 NPC 智能防設計／防圍堵升級 (`tagNpcEngine.js`)**：
     - 新增 **12 方向逃跑評分 (`pickSmartEscapeDirection`)**：綜合計算「離鬼距離、世界邊界避讓 (`MAX_OUTDOOR_R - 4.5`)、建築碰撞圓避讓、防其他跑者夾擊、近距離 (`< 5.5m`) 側切假動作 (`lateral juke`) 與行進慣性」，徹底避免 NPC 自己衝進牆角或被學生直線逼死。
     - **依在線真人人數動態調整 NPC 逃跑速度**：`1–3` 人 `0.90–1.05x`、`4–5` 人 `1.00–1.10x`、`6+` 人 `1.00–1.30x`（依鬼逼近與群聚壓力平滑變動）；NPC 當鬼仍維持對齊學生 `1.08–1.50x`。
     - 偽裝靜止警覺距離由 `6.5m` 提升至 `10.5m`，且若任意玩家刻意貼身蹲守 `< 2.8m` 達 `1.2s` 立即解除偽裝轉移；`INDOOR_DOORS` 同步納入 `wutai_station_indoor` 與 `wutai_cinema_indoor`。
     - **飛鼠公園 / 診所 / 客運站 3D 渲染契約與視角修復**：補齊三個新場景 `principal` 之 `{ cfg, group, mesh, ring, stationary: true }`、`createStylizedCharacter({...})` 物件傳參、`customers` `{ group, baseY }` 結構、`seatId` 互動鍵、`updateAnimation` 命名、公園 `envRefs.foliageMats` 物件賦值及診所／車站／公園進場攝影機距離與面向（`spawnYaw: -Math.PI / 2` 東向全景俯瞰），並加上 `World3DCanvas.jsx` 渲染迴圈防禦檢查，徹底消除進場全黑畫面。
     - **課堂任務室內商店購買修復（`workers/wutai-town-do/src/index.js` / `ShopModal.jsx`）**：`SHOP_ZONES` 補上全 7 間商店對應 `indoorSceneId`（超市、書局、診所、客運站、影城、公園、集會所），學生走進對應 3D 室內或站於室外店旁皆可使用代金／金幣完成購買（限 3D 小鎮全域）；並於 `ShopModal` 直接顯示明確雙語失敗原因。
     - **驗證與正式上線完成**：通過 `node --check workers/wutai-town-do/src/index.js`、`npm run lint`（0 errors）、`npm run build`、6 階段 `node scripts/smoke_test.mjs`（14 款遊戲 × 4 身分 100% 通過）與無頭 Chrome 實機截圖檢核；Cloudflare Worker `wutai-town-do` 已於本機部署上線（Version ID：`2d5ceb91-ebf4-40f1-95b8-eab2759f5ec2`），並同步更新網站使用手冊 [`docs/USER_MANUAL.md`](docs/USER_MANUAL.md)。*(下階段：另開對話規劃「每日焦點任務」)*

- **2026-12-08 霧臺小鎮 2D／3D 共用「10 位 NPC 雙語 AI 聊天系統 ＋ 3 棒接力閘道（`/api/ai-npc`，Worker `635e95e3-73a4-45b1-9430-3db834d2b240`）」上線**：
  1. **Worker 端 3 棒級聯 AI 閘道（`workers/wutai-town-do/src/index.js` / `wrangler.toml`）**：
     - 依序接力 **`Google Gemini (gemini-3.8-flash / 3.5-flash-lite)` → `Groq (openai/gpt-oss-120b / 20b)` → `Cloudflare Workers AI (@cf/meta/llama-3.3-70b-instruct-fp8-fast / 3.1-8b-fast)` → 離線角色句庫保底**，遇 `429`／`5xx` 或逾時自動切換下一棒並啟動 **60 秒智慧跳號冷卻**；已於 Cloudflare 設定 `GEMINI_API_KEY`、`GROQ_API_KEY` Secrets 及 `[ai] binding = "AI"`，並處理 Workers AI 預解析物件格式。
     - 內建 10 位小鎮角色（校長、雲豹店長、黑熊店員、飛鼠長老、雄鷹站長、貓頭鷹醫師、百合設計師、影城售票員、外師 Mario／Ibu）專屬人設、主題回答護欄與 **WutaiVocab 7 大主館＋14 款遊戲網站導覽地圖**，支援繁中／英文／中英夾雜輸入並回傳 `{ replyEn, replyZh }`。
  2. **2D／3D 共用雙軌對話視窗（`npcAiCatalog.js` / `NpcAiChatModal.jsx` / `DialogueEngine.jsx` / `Town3DDialogueHud.jsx`）**：
     - 保留所有原本固定按鈕（購物、任務欄、影城時刻表），並於 2D 與 3D 對話框旁新增 **「AI 聊天」** 按鈕：預設顯示英文回覆並以 `speakEnglish()` 自動唸出、可點擊展開中文翻譯（或切換預設翻譯）、支援英語語音輸入與每日 20 次額度控管。
     - **3D 穿透防護（`164ba6b`）**：維持 `Town3DDialogueHud` 外層 `pointer-events-none` 不動，於 `NpcAiChatModal` 自身加上 `pointer-events-auto`、`z-[90]`、點擊背景關閉與 `Esc` 關閉。
  3. **驗證完成**：通過 `node --check workers/wutai-town-do/src/index.js`、`npm run lint`（0 errors）、`npm run build`（48.63s）、6 階段 `node scripts/smoke_test.mjs`（14 款遊戲 × 4 身分 100% 通過）及線上 `curl` 實測 Groq／Workers AI 真實回覆。

- **2026-12-07 霧臺單字快打擂台（Word Arena）「角色討伐解鎖制 ＋ 8 角專屬特殊技 ＋ 6 隻魔王 `special.webp` 新立繪」上線**：
  1. **角色解鎖與雲端雙軌同步（`accountTransferHelper.js` / `StudentContext.jsx` / `WordArenaGame.jsx`）**：
     - 學生預設僅開放 **男勇士 / 女勇士**；於 **1P 模式全程未按暫停且 KO 擊殺魔王**（`finishReason === 'ko' && !usedPauseInMatch`）即永久解鎖該魔王；**2P 同屏** 雙側均遵守 1P 登入玩家的解鎖進度（未解鎖顯示 🔒）；**多人連線開房（`BattleGame`）** 純對戰全 8 角直接開放且可觸發魔王特殊技。
     - 解鎖進度存於 `daily_quest._arena_unlocked`，經 `mergeDailyQuestPreservingMeta` 採聯集融合同步至雲端雙軌（`student_profiles` ＋ `leaderboard profile-sync`），跨裝置登入不遺失。
  2. **8 位角色差異化血量、專屬特殊功能與動態光效（`arenaRoster.js` / `WordArenaGame.jsx`）**：
     - **男勇士**（`1,950 HP` / 正攻 `160/340/620`）：非招式答對額外小突刺 **`+50`**。
     - **女勇士**（`1,750 HP`）：每秒回血 **`+10`**（暈眩暫停）＋ 每次答對回血 **`+35`** ＋ 非招式答對 **`20%`** 降對手 1 格氣（與百步蛇毒霧數值直接抵消為 `-90/s`）。
     - **水鹿行者**（`1,650 HP`）：受大招後進入靈泉專注加速，每次 8 連大招回復 **`+800 HP`**（不限次數）。
     - **飛鼠斥候**（`1,450 HP`）：受大招或首次開大後切換為「起飛狀態」（懸浮動畫），獲得 **`20%` 完全迴避 ＋ `50%` 減傷**。
     - **山林野豬**（`2,200 HP`）：5 連重斬或血量首降 60% 時舉盾 **`6 秒`**，期間全傷害減半 **`50%`**。
     - **百步蛇祭司**（`2,300 HP`）：5 連降對手 1 格氣；8 連大招（直傷 `360`）施放毒霧每秒扣 **`100`** 持續 **`5 秒`**。
     - **大武山雲豹戰神**（`2,750 HP`）：血量 `<= 45%` 燃燒紫金火焰進入狂暴，全攻擊 **`× 1.5`** 倍；高階 AI 反應放寬至 `3.0s` / `76%`。
     - **台灣黑熊霸主**（`3,050 HP`）：每次攻擊後下次傷害 **`× 1.05`** 無上限疊加（金光亮度第 5 層封頂）；高階 AI 反應 `3.2s` / `78%` 且移除錯題保留連擊。
  3. **2P / 連線純對戰「公平競技數值（`pvp` 覆寫）」＋ 6 隻魔王 `special.webp` ＋ 全套驗證通過**：
     - 1P 討伐維持原階級數值；**2P 同屏與多人連線對戰**透過 `getCombatStats(fighter, isPvP)` 自動套用公平競技數值（如飛鼠 `1,750 HP / 145-310-560`、黑熊 `2,450 HP`、女勇每秒 `+8`／答對 `+20`），經 8×8 蒙地卡羅實測全 8 角均勝率皆落在 **44%～58%** 平衡區間。
     - 透過 Nano Banana 圖生圖分兩批產出並去背為 `public/assets/word-arena/fighters/{deer_walker,squirrel_scout,boar_warrior,viper_priest,leopard_god,bear_titan}/special.webp`，搭配戰鬥中動態光環、狀態標籤與解鎖慶祝卡。
     - 通過 `npm run lint`（0 errors）、`npm run build`（26.22s）、6 階段 `node scripts/smoke_test.mjs`（14 款遊戲 × 4 身分 100% 通過）。

- **2026-12-06 3D 霧臺小鎮新增「山豬影城 (`wutai_cinema_indoor`) 室內場景」（`088a645`）**：
  1. **雙區影城與階梯放映廳（`worlds/wutaiCinemaIndoor.js` / `cinemaBuilders3D.js` / `World3DCanvas.jsx` / `WutaiTown3DGame.jsx`）**：
     - 建置 `20m × 22m` 山豬影城：南側大廳設紅毯、電影海報燈箱、金色紅絨柱與 **野豬售票／爆米花櫃台 (`[5.5, 6.2]`)**；中央驗票拱門（`z = 3.0`，需領取免費電影票入場）；北側放映廳採 **3 排向下階梯地面（`24` 席絲絨座位）＋ 巨型銀幕**，搭配 `smoothGroundY` 平滑上下階梯高度追蹤。
     - **鬼抓人區域分流**：鬼抓人期間允許進入影城南側大廳躲藏與活動，同時靜默封鎖北側放映廳入口。

- **2026-12-05 3D 霧臺小鎮新增「雲豹書局 (`wutai_bookstore_indoor`) 室內場景」＋ 通用 `interactiveProps` 抽取**：
  1. **真實書店空間與雙語互動（`worlds/wutaiBookstoreIndoor.js` / `bookstoreBuilders3D.js`）**：
     - 建置 `16m × 14m` 暖木質書店大廳：含 L 型結帳櫃台與收銀機、**雲豹店長 (`Manager Leopard`)** 駐守對話與購物（對齊現有 9 項文具／書籍商品與 5 套對話劇本）、中央新書展示台、西／北／東三面滿架彩色書背與雙語分區招牌（文具區／學科與探險裝備／雙語繪本區）、東南側靠窗閱讀角（2 張可入座木椅＋日夜燈光）。
     - 店內配置 **2 位靜態微動顧客**（零 `boxColliders`，完全不擋走路動線），並抽出 `World3DCanvas.jsx` 通用 `interactiveProps` 與動態門牌／NPC 標籤，供後續商店室內低耗費複用。
  2. **鬼抓人商業空間隔離（`allowInTag: false`）**：
     - 鬼抓人期間自動鎖定雲豹書局大門並隱藏進入提示（若誤觸則跳出雙語提示請往教室或家裡躲藏），維持 `TAG_ALLOWED_SCENES` 僅限室外廣場、教室與學生家（學生家邏輯維持不變）。
     - `workers/wutai-town-do/src/index.js` 同步於 `scene_change` / `seat_claim` 允許 `wutai_bookstore_indoor` 同步。
  3. **驗證完成**：
     - 通過 `node --check workers/wutai-town-do/src/index.js`、`npm run lint`（0 errors）、`npm run build`（45.25s）、6 階段 `node scripts/smoke_test.mjs`（14 款遊戲 × 4 身分 100% 通過）。

- **2026-12-05 3D 小鎮「三頻道隔離 ＋ 右側毛玻璃教室發言表 ＋ 教師金框／自由打字色分」（Worker `48616f1a-e5c7-4028-a723-07133cac5fa5`）**：
  1. **三頻道嚴格隔離（`workers/wutai-town-do/src/index.js` `_isInClassroomChannel` / `_broadcast`）**：
     - 頻道 1：**一般小鎮公頻**（`!inTag` 且不在教室頻道）；頻道 2：**鬼抓人頻道**（`inTag`）；頻道 3：**教室上課頻道**（`wutai_school_indoor` 且「已入座學生」或「已驗證教師」）。
     - 學生在教室坐下即自動切進上課頻道並**徹底遮蔽小鎮公頻**（不可開啟、不接收公頻）；已驗證教師進教室免坐下即可使用右側課堂發言表，並可將左側小鎮公頻向左收合。
  2. **右側毛玻璃頁籤與滑入式「課堂發言表」（`WutaiTown3DGame.jsx` / `useTownMultiplayer.js`）**：
     - 全介面採純淨 Lucide 向量圖示，無多餘表情圖標；收合狀態顯示 `< 課堂發言` 毛玻璃頁籤與未讀數字徽章（教師發言時閃金色邊框），展開由右側平滑滑入（自適應螢幕寬高）。
     - 中間歷史區於各裝置記憶體保留最新 **50 則**（零資料庫寫入、不觸及免費額度），支援上滑閱讀時不強制搶拉捲軸＋`↓ 最新發言` 快捷鈕；教師可切換 **「允許學生自由打字（60 字、3 秒冷卻）」** 或廣播 **「清空全班課堂紀錄」**。
  3. **色彩與 3 則／8 秒動態規則（`World3DCanvas.jsx` / `WutaiTown3DGame.jsx`）**：
     - **教師發言**：3D 頭頂氣泡、左下動態條與右側發言表一律採琥珀金色高亮＋教師盾牌圖示。
     - **快捷短句**：學生維持統一預設色不花俏；**僅學生自訂打字內容**依 ID 分配高對比個人臨時色。
     - 左下小鎮／鬼抓人動態條嚴格維持最多 **3 則**、第 4 則向上推擠淡出、每則 **8 秒** 自動消失，無發言時全透明乾淨呈現 3D 場景。
  4. **驗證與正式部署完成**：
     - 通過 `node --check workers/wutai-town-do/src/index.js`、`npm run lint`（0 errors）、`npm run build`（20.19s）、6 階段 `node scripts/smoke_test.mjs`（14 款遊戲 × 4 身分 100% 通過）。
     - Cloudflare Worker `wutai-town-do` 已部署上線（Version ID：`48616f1a-e5c7-4028-a723-07133cac5fa5`）。

- **2026-12-05 冬夜純雪景校正 ＋ iPad 首頁自動對齊版本 ＋ 3D 小鎮＆鬼抓人「快捷英語對話氣泡」（Worker `fccdb90f-7e9d-48a9-a4fd-07505706049a`）**：
  1. **冬夜全景圖前景對齊冬日純雪（`public/assets/town/town_map_panorama_winter_night.webp`）**：
     - 以 `town_winter_snow` 為前景參考經 Nano Banana 重繪並目視檢核，徹底移除前景百合花、粉花叢與蝴蝶，完全對齊冬日版常綠灌木積雪、枯枝與河岸雪堆，保留暖黃窗光與路燈雪反光。
  2. **首頁／大廳靜默自動對齊最新版（`vite.config.js` / `public/sw.js` / `src/App.jsx`）**：
     - 建置時於 `dist/version.json` 寫入唯一建置序號並透過 `define.__APP_BUILD_VERSION__` 注入前端；`public/sw.js` 對 `/version.json` 完全不快取（零 Worker／Supabase 額度消耗）。
     - 學生停留或返回 `portal`／`lobby`，以及於首頁喚醒休眠 iPad 時自動背景檢查一次（30 秒節流＋`sessionStorage` 防死循環），偵測到雲端新版立即無痛重載，遊戲與檢定期間絕不打斷。
  3. **3D 小鎮＆鬼抓人「快捷英語對話氣泡」（`quickChatCatalog.js` / `useTownMultiplayer.js` / `World3DCanvas.jsx` / `WutaiTown3DGame.jsx` / Worker）**：
     - 採全體公開零私訊設計、免跳 iPad 虛擬鍵盤，左下搖桿上方新增 `💬` 圓鈕，收錄一般小鎮 8 句（`Hello!`、`Follow me!`、`Let's play Tag!` 等）與鬼抓人專用 8 句（`Run!`、`Help!`、`Behind you!` 等），一般與鬼抓人訊息雙向隔離。
     - 發送後角色頭頂浮出 4 秒對話氣泡（2D 投影零 WebGL Draw Call 負擔），伺服器與前端雙重 3 秒防洗頻冷卻，且於教師「講授模式」自動靜音學生端對話。
  4. **驗證與正式部署完成**：
     - 通過 `node --check workers/wutai-town-do/src/index.js`、`npm run lint`（0 errors）、`npm run build`（25.09s）、6 階段 `node scripts/smoke_test.mjs`（14 款遊戲 × 4 身分 100% 通過）。
     - Cloudflare Worker `wutai-town-do` 已部署上線（Version ID：`fccdb90f-7e9d-48a9-a4fd-07505706049a`）。

- **2026-12-04 鬼抓人「NPC 條件進室內」＋ 2D／3D 霧臺小鎮四季原畫／粒子與 `980000` 超級主控台開關（Worker `2363c33e-b43d-4a5f-86e7-479e0458bcdf`）**：
  1. **鬼抓人 NPC 鬼「條件式破門追捕」（`tagNpcEngine.js` / `workers/wutai-town-do/src/index.js`）**：
     - 修復學生全體躲進教室／家裡時 2 名 NPC 在室外永遠互抓之漏洞：當場上「**室外真人逃跑者為 0**」或「**兩位 NPC 連續互當鬼滿 60 秒（`npcGhostStreakStartAt`）**」且有人躲於室內時，現任 NPC 鬼自動走向對應門口（遵守 4 秒進出門冷卻）進入 `wutai_school_indoor` 或 `wutai_home_indoor` 抓人；抓到人或該屋清空即退回廣場。NPC 當逃跑者時仍維持室外限定，不躲室內。
  2. **Nano Banana 精繪 6 張三季日夜全景圖 ＋ 24 款精細去背粒子貼圖（`public/assets/town/`）**：
     - 以 `town_map_panorama.webp`／`_night.webp` 圖生圖嚴格鎖定建築座標產出 `spring`（春櫻與落櫻）、`autumn`（秋楓金杏與各色枯葉堆）、`winter`（屋頂／樹梢／廣場積雪）共 6 張 `1672×940` `.webp` 原畫（夏沿用原圖）。
     - 同步產出春櫻花瓣 8 款、秋楓落葉 8 款、冬結晶雪花 8 款共 24 張透明 `.png`（`128×128`），供 **2D 與 3D 共用**：2D 版採 8 個樹冠／山坡定點「極克制局部微飄」（同時最多 6 片極小落點入堆淡出）；3D 版（`townBuilders3D.js` / `World3DCanvas.jsx`）搭配季節天色／霧效／山林樹冠變色／冬季屋頂白雪帽與 8 貼圖輕量粒子（觸控版自動減半 `120` 顆、進室內關閉）。
  3. **`980000` 超級管理員主控台四季開關（頂列 0 新增按鈕，`townSeasonService.js`）**：
     - 預設依台灣月份自動切換（3–5 春櫻、6–8 夏翠、9–11 秋楓、12–2 冬雪）。僅限 `980000` 登入後於大廳「帳號授權」頁（`TeacherHub.jsx`）與「超級管理者 3D 控台」（`WutaiTown3DGame.jsx`）同步切換「全校廣播（Worker DO `town_season`）」或「僅本機預覽（`sessionStorage`）」。
  4. **驗證與正式部署完成**：
     - 通過 `node --check workers/wutai-town-do/src/index.js`、`npm run lint`（0 errors）、`npm run build`（24.82s）、6 階段 `node scripts/smoke_test.mjs`（14 款遊戲 × 4 身分 100% 通過）。
     - Cloudflare Worker `wutai-town-do` 已部署上線（Version ID：`2363c33e-b43d-4a5f-86e7-479e0458bcdf`）。

- **2026-12-04 3D 霧臺小鎮鬼抓人新增「+2 NPC」單人自我驗收／AI 陪玩機制（Worker `b64e2d50-af94-4c90-97ca-183f7ab2bded`）**：
  1. **房客端主算（Owner-Computed）公平切換權**：
     - 任一進入鬼抓人的玩家皆可勾選頂列 `🤖 +2 NPC` 核選框（支援繁英雙語、日夜版配色、`< 640px` 手機精簡顯示為 `🤖 +2`），1 人進入鬼抓人即可自動湊滿 3 人開局自我驗收或陪玩。
     - 勾選者成為當場計算主人（`npcOwnerId`），其餘在場玩家頂列顯示已勾選並鎖定（`disabled`，寬螢幕顯示目前運算主人名稱）防止多人互搶運算與座標衝突。
     - 一旦主人取消勾選、退出鬼抓人或意外離線，2 名 NPC 立即消失退場且他端 `🤖 +2 NPC` 立刻解鎖可重新勾選；**若離場當下由 NPC 擔任鬼，不計主人任何離線罰次**，餘下真實玩家若 `>= 3` 人立即進入 3 秒倒數重抽新鬼（`< 3` 人則回到待機）。
  2. **學生對等規則＋醒目霓虹辨識＋室外巡邏 AI（`tagNpcEngine.js` / `avatarBuilder3D.js` / `remotePlayers3D.js`）**：
     - 2 名 NPC（`阿豹 NPC`／`小鹿 NPC`）僅於霧臺室外廣場活動（不進室內），身穿高對比霓虹螢光撞色運動服（`neon_lime`／`neon_pink`）＋頭頂發光頭帶環＋紫色 `🤖` 名牌徽章，極易從人群中辨識。
     - 速度曲線完全與學生規則相同（逃跑 `1.0x`、當鬼 60 秒內由 `1.08x` 線性升至 `1.50x`），可隨機輪用 4 款道具（飛毛腿 `×1.06` 或靜止 2 秒偽裝成樹／路燈／小狗且遇鬼逼近解除），被抓後同樣凍結 3 秒＋模擬 2.5–6.5 秒解題（解鎖即觸發上一任鬼 2 秒防回抓保護），且可抓／被所有室外參與者（含另一名 NPC）互抓。
  3. **驗證與正式部署完成**：
     - 通過 `node --check workers/wutai-town-do/src/index.js`、`npm run lint`（0 errors）、`npm run build`（21.23s）、6 階段 `node scripts/smoke_test.mjs`（14 款遊戲 × 4 身分 100% 通過）。
     - Cloudflare Worker `wutai-town-do` 已部署上線（Version ID：`b64e2d50-af94-4c90-97ca-183f7ab2bded`）。

- **2026-12-04 【正式封版定案】霧臺單字快打擂台 ＋ 3D 霧臺小鎮鬼抓人完整規格基準（供後續接手與使用說明書編寫用）**：
  1. **霧臺單字快打擂台（Word Arena — 正式封版）**：
     - **全 8 角 64 張立繪 ＋ 三階日夜戰場**：部落勇士 2 位（`rukai_warrior` / `rukai_maiden`）＋ 初階神獸 2 位（林間草地：`deer_walker` / `squirrel_scout`）＋ 中階神獸 2 位（大武古道：`boar_warrior` / `viper_priest`）＋ 高階魔王 2 位（神聖祭壇日／夜原畫：`leopard_god` / `bear_titan`）。
     - **戰鬥核心與 90 秒結算**：雙方各 `2000 HP`、90 秒倒數（`01:30 → 00:00`）；答題 2 連輕刺（`-160`）／5 連重斬（`-340`）／8 連全螢幕奧義（`-620`，觸發當下立刻歸零氣槽，第 9 題可於演出期間正常累計）；答錯 `800ms` 暈眩＋連擊歸零；時間到依剩餘 HP 判勝負、同血量判 `DRAW! 平手`。
     - **三模式規範（使用說明書基準）**：
       - **1P 挑戰神獸**：介面不顯示任何秒數與錯率數值；隱藏魔王自適應 AI（含失誤累升 `missBoost`、半血狂暴、韌性氣槽）；按過暫停雖可練完，但僅限練習不登錄競速榜（未暫停勝出採通關秒數昇冪、同秒數比殘血量）。
       - **2P 同屏對戰**：`onPointerDown` 多指觸控＋矮橫屏（`max-height: 460px`）自適應確保雙側 8 顆選項完整可視；結算卡並排顯示 P1／P2 戰績；純趣味同樂，不計排行榜與金幣。
       - **多人連線 1v1（PIN 1001～1003）**：移除本地暫停鈕改明確「退出棄權」；綁定唯一 `matchId`（修復 `startGame` 勿清號）並於開打／結算嚴格過濾非本場封包；時間到由房主端經 `700ms` 緩衝單一裁決並鎖定 `onOpponentLeft` 防雙贏；開場尚未答對任何一題前棄權判「提前結束（0 勝場 0 金幣）」；KO 結算立即銷毀連線頻道徹底釋出房間並與後組輪替隔離（勝 `+15` 幣＋勝場／敗・平 `+5` 幣）。
  2. **3D 霧臺小鎮鬼抓人（3D Town Tag — 正式封版，Worker `2cd3453b-ac4f-4f59-bfa4-e3f9fe3416eb`）**：
     - **定位與雙向隔離**：**純同樂零直接金幣、無排行榜**，滿 3 人自動倒數 `3, 2, 1` 隨機抽鬼；Tag 玩家與一般逛小鎮玩家彼此互不可見；停用 `Shift` 衝刺並統一鍵盤／搖桿／點地基速（室外 `7.0`／室內 `5.0`）。
     - **追逐與解鎖節奏**：距離 `<= 1.85m` 同景抓人；新鬼先 `3 秒` 凍結再跳出 `10 秒` 分級單字解鎖題（答錯縮選 `4→3→2`，滿 10 秒自動解鎖），解鎖後自動給予**上一任鬼 `2 秒` 防回抓保護**；進出室內門設 `4 秒` 冷卻；鬼追逐 60 秒線性加速（學生 `1.08x→1.50x`、老師 `1.50x→2.00x`），不額外加室內點名提示（維持 60 秒追逐張力與偽裝樂趣）。
     - **防斷線誤罰與懲處規則（選項 A）**：主動點擊退出且原場 `>= 4` 人當鬼立刻計次（單日滿 3 次禁玩至隔日，可由教師於教室公布欄重置）；**意外斷線／iPad 休眠享 `15 秒` 重連寬限期**（含舊連線尚存時先掛新線再判人數之無縫交接與 `finiteCoord` 保留 `z = 0` 座標），15 秒內重連免計次；若 4 人局鬼斷線寬限期間 1 位跑者離場、逾 15 秒原鬼未歸，維持計原鬼離線 1 次後回待機（選項 A）。
     - **道具屋與零重疊 HUD（`WutaiTown3DGame.jsx`）**：外師回校販售／任務隨機掉落 4 款 24 小時道具（各 20 金幣：飛毛腿 `×1.06`、偽裝樹／路燈／小狗靜止 2 秒變身且隱名牌、無無敵）；道具按鈕鎖定於**頂列右側下拉選單**（完全讓開右下角開門／互動鈕與左下搖桿），廣播跑馬燈固定於**頂列正下方且取消跳動效果**，通知／倒數自動往下堆疊零互撞。
  3. **封版驗證**：本輪定案修改通過 `npm run lint`（0 errors）、`npm run build`（17.68s）、`node scripts/smoke_test.mjs`（6 階段 14 款遊戲 × 4 身分 100% 通過）；Cloudflare Worker 無異動沿用已上線版本 `2cd3453b-ac4f-4f59-bfa4-e3f9fe3416eb`。

- **2026-12-04 單字快打擂台 ＋ 3D 鬼抓人「第 2 輪 GPT 複檢深度加固（房主裁決・新舊局隔離・3 人局換線）」**：
  1. **連線 1v1 單字擂台（`BattleGame.jsx` / `WordArenaGame.jsx`）**：
     - **90 秒時間到單一房主裁決**：`00:00` 到期時雙端立刻鎖題進入 `700ms` 同步緩衝收齊在途封包，統一由房主端裁定最終血量與勝負／平手並附帶 `syncSnapshot` 廣播給客端套用（僅房主斷線逾 3.5 秒才由客端接手保底），徹底消除雙邊同時勝出與各加 `+15` 問題。
     - **同 PIN 房新舊對局徹底隔離**：開局綁定唯一 `matchId` 與對手 `deviceId`，`game-start` 僅允許 `lobby` 階段本局成員接收；單局結算後立刻呼叫 `detachBattleChannelOnly()` 徹底銷毀舊連線頻道（保留本地結算畫面供檢視），消除後組同學開戰時把前組玩家拉回房內的問題。
     - **開場零作答棄權保護**：線上棄權時若勝方尚無任何答對紀錄（`correctCount < 1`），改判 `MATCH VOID / 對局提前結束`（0 勝場、0 金幣並立即釋房），防止開場秒退互刷。
  2. **3D 霧臺小鎮鬼抓人（`workers/wutai-town-do/src/index.js`）**：
     - **3 人局舊連線換線接手修補**：新連線 `acceptWebSocket` 與 `playerAtt` 交接改為先於 `_advanceTagTimers()` 執行，確保 3 人局 iPad 喚醒重連（舊 Socket 尚存時）不會短暫跌破 3 人被重設為 `idle` 無鬼狀態。
     - **零座標保留與選項 A 規則**：導入 `finiteCoord` 嚴格檢查（`Number.isFinite`），修復 `z = 0` 重連或斷線交接誤飄成出生點 `14` 之問題；維持 4 人局斷線 15 秒寬限期間縱有 1 名跑者離場、逾時 15 秒原鬼未歸仍記 1 次後回待機之選項 A 規則。
  3. **驗證與正式部署完成**：
     - 通過 `node --check workers/wutai-town-do/src/index.js`、`npm run lint`（0 errors）、`npm run build`、6 階段 `node scripts/smoke_test.mjs`。
     - Cloudflare Worker `wutai-town-do` 已重新部署上線（Version ID：`2cd3453b-ac4f-4f59-bfa4-e3f9fe3416eb`）。

- **2026-12-04 單字快打擂台 ＋ 3D 鬼抓人「全班實戰前體檢」全面修復加固**：
  1. **霧臺單字快打擂台（`arenaRoster.js` / `WordArenaGame.jsx` / `BattleGame.jsx`）**：
     - **90 秒倒數結算與平手機制**：中央時鐘改為 `01:30 → 00:00` 倒數，時間到依雙方殘血判定勝負（同血量判 `DRAW! 平手`），不再無限拉鋸。
     - **大招不再吃氣**：觸發第 8 連奧義當下立刻將氣槽歸 `0`，Cut-in 與光束演出期間答對的第 9 題正常計入下一輪（1 格起跳）。
     - **2P 同屏多指觸控＋矮橫屏自適應**：作答鈕改用 `onPointerDown`（搭配 `touchAction: 'none'` 與去重備援 `onClick`），避免雙指同時點按失效；`max-height: 460px`（`667×375`）自動壓縮舞台，確保雙側 8 顆選項完整落在畫面內；結算卡改為 P1／P2 並排對照。
     - **1P 暫停公平性 ＋ 連線 1v1 單次結算釋房**：1P 若按過暫停仍可完賽練習，但排除登錄競速英雄榜；連線 1v1 移除誤導的本地暫停鈕，改為明確「退出對局（棄權）」，並於 `BattleGame.jsx` 以 `arenaSettledRef` 防止敗方離場二次發 `+15` 金幣或跳出星際死鬥結算榜，KO 後立即 `untrack()` 釋出房間。
  2. **3D 霧臺小鎮鬼抓人（`workers/wutai-town-do/src/index.js` / `World3DCanvas.jsx` / `useTownMultiplayer.js` / `WutaiTown3DGame.jsx`）**：
     - **斷線 15 秒重連寬限期 ＋ 休眠無縫交接**：區分「主動按退出（4 人以上當鬼立刻計次）」與「意外斷線／iPad 休眠（保留原鬼位置、場次與狀態 `15 秒`，15 秒內重連免計次繼續當鬼，逾時才計次並重新倒數抽新鬼）」；前端補上醒來／恢復連線秒連與 `⏳ 等待鬼重連` HUD 提示。
     - **2 秒防回抓保護 ＋ 移動基速統一**：新鬼完成單字解鎖後，自動給予剛卸任的上一任鬼 `2 秒` 防護避免原地互抓死循環；點地尋路與鍵盤／搖桿基速統一為室外 `7.0`／室內 `5.0`；依指示維持 60 秒加速原設計，不額外增加室內位置提示。
  3. **驗證與正式部署完成**：
     - 已通過 `node --check workers/wutai-town-do/src/index.js`、`npm run lint`（0 errors）、`npm run build`、6 階段 `node scripts/smoke_test.mjs`，以及本機實機瀏覽器驗證（`1280×800` 1P 大招第 9 題蓄氣與暫停護欄、`667×375` 2P 雙欄全選項可視＋雙端同時點擊）。
     - Cloudflare Worker `wutai-town-do` 已於 2026-12-04 部署上線（Version ID：`bc632219-baf1-4637-9ef8-fa7ab9979396`），正式線上 3D 小鎮已生效 15 秒斷線重連與 2 秒防回抓機制。

- **2026-12-03 3D 霧臺小鎮「鬼抓人 (Tag) ＋ 外師回校道具小舖 ＋ 教室離線公布欄」上線**：
  1. **雙向分群鬼抓人（`workers/wutai-town-do/src/index.js` ＋ `useTownMultiplayer.js` ＋ `WutaiTown3DGame.jsx`）**：
     - 上方極簡三態 HUD（`inTagMode` 鬼抓人模式 / `isExecutingClassQuest` 課堂任務中 / 一般模式），加入或執行課堂任務時自動隱藏跨鎮、地點、金幣與商店輔助介面。
     - 雙向隔離 `tagFilter`：一般玩家與鬼抓人玩家彼此互不可見（路人與貓狗照常顯示）；未滿 3 人為等待狀態，滿 3 人時全員頭頂倒數 `3, 2, 1` 隨機選出首位鬼（鬼頭上顯示上下跳動鬼魂圖示）；新加入者享 3 秒半透明呼吸保護＋頭頂倒數 `3, 2, 1`。
     - 伺服器端權威抓人判定（距離 `<= 1.85m`）與跑馬燈播報（含年級班級座號）；新鬼強制 3 秒定身倒數 `3, 2, 1`，接續 10 秒限時單字選中文（依月份×年級抽取 Here We Go U1～U4，老師／訪客全冊隨機；答錯時逐題縮減選項 `4 → 3 → 2`，滿 10 秒自動解鎖開抓）；室內／室外切換設 4 秒門檻冷卻；4 人以上當鬼離線計入當日離線次數（累計 3 次當日禁玩，3 人以下或逃跑者離線不罰）。
     - 速度曲線：`src/games/world3d/tagPropsCatalog.js` 統一計算（學生 `1.0`／學生鬼 `1.08→1.50` 60 秒達上限；老師 `1.2`／老師鬼 `1.50→2.00` 60 秒達上限；飛毛腿藥水全狀態等比例 `×1.06`）。
  2. **外師回校商店街 ＋ 4 款鬼抓人道具（`tagPropsCatalog.js` / `townData.js` / `wutaiSchoolIndoor.js` / `tagVisuals3D.js`）**：
     - Mario／Ibu 完成每日戶外隨機招呼後回到學校教室與校長同行（2D 可由校長對話切換「找 Mario / Ibu」，3D 教室內可走近對話開啟外師商店）。
     - 上架 4 款道具（各 20 金幣、啟用後 24 小時有效、同時限 1 個覆蓋提醒）：飛毛腿藥水（`tag_speed_potion`）、偽裝樹披風（`tag_disguise_tree`，粗矮破綻）、偽裝路燈圍巾（`tag_disguise_lamp`，矮燈暖色破綻）、偽裝小狗項圈（`tag_disguise_dog`，胖身紅領巾破綻）。逃跑者靜止 2 秒進入偽裝、移動即解除、被碰仍會被抓；鬼不可使用偽裝。
     - 付費每日任務（`cost > 0`、`buy_item`、`buy_and_visit`）與課堂 5 分鐘任務完成後皆可隨機掉落 1 件鬼抓人道具。
  3. **教室公布欄與教師重製（`ClassroomBulletinModal` / `wutai-town-do`）**：
     - 教室公布欄新增「鬼抓人當鬼離線次數」分頁，依 `quitCount DESC, studentId DESC` 排序，認證教師可直接重製單一學生當日離線次數。
  4. **自動化驗證與 Worker DO 部署**：
     - 通過 `npm run lint`（0 errors）、`npm run build`、`node scripts/test_town_3d_contract.mjs`、`node scripts/smoke_test.mjs`（6 階段 14 款遊戲×4 身分全數通過）及 4 人 Worker DO E2E 腳本 `node scripts/test_tag_game_e2e.mjs`。
     - Cloudflare Worker `wutai-town-do` 已部署上線（Version ID：`27b30ee7-2571-4c56-b735-5fe558d777a6`）。

- **2026-12-03 霧臺單字快打擂台（Word Arena — 日系街機 2D 格鬥 ＋ 1P/2P/跨機連線）上線**：
  1. **雙入口實裝**：
     - **單字冒險館「極速反應」第 5 款（`src/components/Lobby.jsx`）**：可選 **1P 挑戰三階神獸** 或 **2P 同屏快打對戰**，直接繼承大廳所選冊別／單元（含低年級 `abc` 字母支援）。
     - **多人連線館（`src/games/battle/BattleGame.jsx`）**：三大固定擂台（PIN `1001~1003`）新增 **⚔️ 單字快打擂台 (1v1 跨機連線)**，備戰室支援 4 角即時切換同步，透過既有 Supabase Broadcast 傳遞招式與 KO 事件。
  2. **Diablo / WoW 雙旋轉台選角 ＋ 2/5/8 Combo 快打引擎（`src/games/wordArena/`）**：
     - 選角舞台直接鋪設霧臺石板祭壇原背景與雙 3D 透視旋轉符文台座，支援 `◀/▶` 循環切換與 `A/D`、`J/L` 鍵盤旋轉；實戰角色與 8 連 Cut-in 大招同步放大 1.5 倍（`deer_walker 0.96x`、`rukai_warrior 1.0x`、`boar_warrior 1.15x`、`leopard_god 1.32x`），搭配腳底定錨呼吸（`.animate-arena-breathe`）與衝刺雙層殘影。
     - 規則：雙方獨立作答，**2 連輕刺（-160）→ 5 連衝刺斬（-340）→ 8 連全屏大招突刺（-620）**，結算觸發 2.5D 旋轉光束特寫 `YOU WIN!`。
  3. **積分與金幣分流**：
     - **1P 挑戰神獸**：採**最快通關秒數昇冪（`time ASC`、`> 1s`）、同秒數比剩餘血量降冪（`score DESC` 存 HP）**排名，僅勝出（`winnerSide === 'left'`）接通 `HonorSubmissionCard` 上榜（`LeaderboardView.jsx` 註冊 `word-arena` 顯示秒數與 `❤️ HP`）並依年級門檻核發宇宙金幣。
     - **2P 同屏對戰**：定位為純同樂友誼賽（無雙重登入，不計排行榜／不發金幣）。
     - **多人連線 1v1**：勝方寫入 `recordBattleWin` 並獲 `+15` 宇宙金幣（敗方 `+5` 鼓勵金幣）。
  4. **全 8 角（64 張透明立繪）＋ 三階日夜戰場全數完工上線（✅ 2026-12-04 00:09 齊聚）**：
     - 全 8 位可動角色（皆備齊 8 動作透明 `.webp`，選角台統一 `1.0x` 等高、1P 實戰依階級安全放大不超屏）：
       - 部落勇士：`rukai_warrior`（魯凱青年勇士）、`rukai_maiden`（魯凱女青年勇士）。
       - 初階神獸（戰場 **霧臺林間草地** `stage_forest.webp`）：`deer_walker`（水鹿行者）、`squirrel_scout`（飛鼠斥候）。
       - 中階神獸（戰場 **大武巨岩古道** `stage_canyon.webp`）：`boar_warrior`（山林野豬勇士）、`viper_priest`（百步蛇祭司）。
       - 高階魔王（戰場 **霧臺神聖祭壇日夜雙版** `wutai_altar_bg.webp` & 原生星月無日出版 `wutai_altar_bg_night.webp`，2P／連線亦用祭壇）：`leopard_god`（大武山雲豹戰神）、`bear_titan`（台灣黑熊霸主）。
     - 1P 隱藏魔王自適應 AI 曲線：介面隱藏所有秒數與錯率數值（僅顯示階級稱號），依各神獸特性設定獨立答題節奏、失誤後保底加權（`missBoost`）、半血狂暴與蓄氣不歸零機制（`missGaugePenalty`），高階硬鎖 `1.5s+` 挑戰區間；維持純淨打擊特效（無遮蔽薄霧與向量粒子）。

**📌 2026-12-01 第三批定案待辦規格（已拆分 Batch 3A / 3B / 3C，供分別開全新空白對話接力施工）**
> 以下為 Mark 已定案之第三批規格。為節省每週額度，請分別於**全新空白對話**指定執行 `Batch 3A`、`Batch 3B` 或 `Batch 3C`（3A／3B 可用一般或中階模型，僅 3C 涉及資料庫與防作弊時建議切高階模型）；每批完成皆須通過 `npm run lint`、`npm run build`、`test_town_3d_contract.mjs` 與 `smoke_test.mjs` 後推送 `origin/main`。未來國際新城市（巴黎／雪梨／巴塞隆納）留待第四批之後再導入 `.glb`。

- **Batch 3A：霧臺 9 棟建築視覺改造 ＋ 純前端漫遊路人與動物 NPC（✅ 已完成上線 `d9675b4`：`slateTextures3D.js` / `townBuilders3D.js` / `wutaiWorld.js` / `World3DCanvas.jsx`）**
  1. **非格線手感魯凱石板紋理（`src/games/world3d/townBuilders3D.js`）**：淘汰死板直線格子，用程序化 `CanvasTexture`（多邊形/不規則拼石塊＋自然明暗色差＋傳統菱紋腰帶飾條）與日夜材質連動。
  2. **9 棟地標鮮明外型區隔（`townBuilders3D.js` / `wutaiWorld.js`）**：依各建築用途強化招牌造型與配色（如 `supermarket` 條紋雨棚＋立體櫥窗、`cinema` 階梯霓虹招牌框＋海報箱、`clinic` 屋頂發光綠十字燈箱、`station` 候車雨庇＋站牌、`plaza` 高挑人字屋脊＋百步蛇菱紋立柱、`bookstore` 書本造型看板與暖木窗格、`park` 涼亭木架與風車/籃球框、`school` 校舍鐘塔意象、`home` 暖黃斜瓦庭院石板門廊），維持低多邊形輕量 `BufferGeometry` 共用與順暢 FPS。
  3. **純前端漫遊 NPC 與動物（`townBuilders3D.js` + `World3DCanvas.jsx`）**：於小鎮道路巡迴加入 4～6 位漫步村民與 3～4 隻小貓／小狗（走路擺動動畫、遇玩家靠邊或輕停），**不掛頭頂名牌、不設對話觸發、零 Worker DO 連線封包**。

- **Batch 3B：紙娃娃 Avatar 引擎與 CanvasTexture 造型表（✅ 已完成上線：`avatarCatalog.js` / `avatarBuilder3D.js` / `remotePlayers3D.js` / `World3DCanvas.jsx` / `AvatarShowcaseView.jsx` `?view=avatar-preview`）**
  1. **抽取共用造型模組（建議新增 `src/games/world3d/avatarBuilder3D.js` ＋ `avatarCatalog.js`）**：供 `townBuilders3D.js`（本地主角）與 `remotePlayers3D.js`（遠端多人，維持 `SHARED_GEO`/快取紋理極致效能）及未來更衣室 3D 鏡子共用。
  2. **銳利幾何塊狀 `CanvasTexture`＋立體配件（絕不糊牆風格，依外觀 ID 快取貼圖）**：
     - **免費基礎混搭（各部位 4 選 1）**：身形 `body`（標準均衡 / 修長高挑 / 圓潤可愛 / 壯碩活力）、膚色 `skin`（4 色）、髮型 `hair`（俐落短髮 / 旁分學生頭 / 雙馬尾 / 柔順長髮 ＋ 4 基礎髮色）、上衣 `top`（森林綠 / 海洋藍 / 暖陽黃 / 珊瑚橘純棉 T）、下身 `bottom`（單寧牛仔褲 / 卡其五分短褲 / 深藍百褶裙 / 灰黑運動束口褲）。
     - **待解鎖單品（9 件，對應 `townData.js` 真實道具 ID）**：
       - `hair_punk`（搖滾龐克刺蝟頭）：`apple_item`×10
       - `hair_buns`（甜心雙丸子頭）：`banana_item`×8 + `milk_item`×2
       - `hair_scholar_curl`（學院捲髮黑框眼鏡）：`pencil_item`×5 + `workbook_item`×3
       - `top_brunch_tee`（活力早午餐像素 T）：`sandwich_item`×4 + `milk_item`×4
       - `top_graffiti_hoodie`（彩繪塗鴉連帽衣）：`marker_item`×6 + `eraser_item`×6
       - `top_jersey_24`（熱血 24 號籃球衣）：`basketball_item`×3 + `water_bottle_item`×3
       - `bot_polkadot_pants`（奇幻波卡圓點長褲）：`bus_ticket`×4 + `train_ticket`×2
       - `bot_plaid_skirt`（英倫格紋百褶裙）：`storybook_item`×3 + `ruler_item`×4
       - `bot_cargo_pants`（山林迷彩工裝褲）：`science_kit`×2 + `salad_item`×4
     - **跨館主題套裝（4 套，含頭飾/上衣/下身可單穿或整套配對）**：
       - `set_cinema_star`（🎬 黑熊影城星光套裝）：`movie_ticket`×2 + `popcorn_item`×3 + `cinema_3d_glasses`×2 + `bus_ticket`×4 + `banana_item`×5
       - `set_clinic_doctor`（🏥 貓頭鷹小小醫師套裝）：`thermometer_item`×2 + `bandaid_item`×4 + `herbal_tea_item`×3 + `math_book`×2 + `salad_item`×4
       - `set_wutai_explorer`（⛰️ 大武山探險小隊長套裝）：`backpack_item`×2 + `baseball_cap`×2 + `umbrella_item`×2 + `train_ticket`×2 + `bread_item`×3
       - `set_rukai_festival`（🦅 魯凱百步蛇慶典盛裝）：`totem_tshirt`×1 + `woven_skirt`×1 + `glass_bead`×1 + `eagle_feather`×1 + `season_pin`×3 + `train_ticket`×2

- **Batch 3C：2D+3D 共用背包梳理 ＋ 家中互動更衣室 ＋ 每日 1 次「確定今日穿搭」同步鎖定（✅ 已完成上線：`WardrobeModal.jsx` / `avatarCatalog.js` / `ShopModal.jsx` / `StudentContext.jsx` / `HomeScene.jsx` / `WutaiTown3DGame.jsx` / `useTownMultiplayer.js` / `remotePlayers3D.js` / `workers/wutai-town-do/` / `supabase_teacher_accounts.sql`）**
  1. **2D+3D 背包／商店扣款統一（`ShopModal.jsx` / `StudentContext.jsx` / `BackpackModal.jsx` / `WutaiTown3DGame.jsx` / `supabase.js`）**：
     - 修正現有「3D 官方錢包下購買**非課堂任務**商品時誤顯示 `town_coins` 卻扣 `currentStudent.coins`」的不一致：`ShopModal` 明確區分「課堂任務臨時代金（0 幣且不寫背包）」、「3D 官方課堂錢包任務購入（扣 `town_coins`）」與「日常自由採購（2D＋3D 統一顯示與扣除個人 `currentStudent.coins`，寫入共用 `student_profiles.inventory`）」；並修正 `fetchStudentProfile` 在消耗完背包後不會從 `profile-sync` 復活舊道具。
  2. **家中更衣室介面（`HomeScene.jsx` / `homeRoomsData.js` / `wutaiHomeIndoor.js` / `homeBuilders3D.js` / `WutaiTown3DGame.jsx` / `WardrobeModal.jsx`）**：
     - 僅限於「學生溫馨的家（含 2D 臥室魔法更衣鏡／底欄與 3D `wutai_home_indoor` 更衣鏡／HUD）」開啟；內建 **360° 旋轉＋原地快樂踏步走路** 之即時 3D Avatar 試穿預覽，家內可無限次試穿且不發網路廣播。
     - 未解鎖單品／套裝清楚顯示所需背包道具數量（持有/需求），點擊消耗扣除對應道具後經 PostgreSQL `wutai_unlock_avatar_part`（`FOR UPDATE` 原子驗證消耗）**永久寫入已解鎖造型清單**；全面落實中英雙語（`useI18n`）、日夜模式（`dark:`）與手機 `< 640px` 排版。
  3. **「確定今日穿搭」每日 1 次鎖定與連線同步（`useTownMultiplayer.js` / `remotePlayers3D.js` / `workers/wutai-town-do/` / `supabase_teacher_accounts.sql`）**：
     - 每日台灣時間 (`Asia/Taipei`) `00:00` 重置 1 次「確定今日穿搭 (`commit_outfit`)」額度；前端與資料庫 RPC `wutai_commit_daily_outfit` 及 Worker DO `daily_outfit_commits` 雙重鎖定（且 `wutai_save_student_profile` 嚴格保護 `_avatar_wardrobe` 防覆寫），按下確定後才寫入雲端並以 6 碼極簡外觀代碼 (`outfitCode`) 廣播至同房玩家。
     - **跨日沿用**：跨至隔日未再按下確定前，角色出門與 3D 連線維持上次已確認的造型不重置。
     - **三端同步狀態**：Supabase SQL 與 Cloudflare Worker `wutai-town-do`（Version `6063a523-4d49-48f3-b91e-fc8dfdb3bbbd`）已於 2026-12-01 完成部署上線。
- **3D iPad／觸控裝置順暢度專案優化（✅ 已完成上線：`World3DCanvas.jsx` / `WutaiTown3DGame.jsx` / `townBuilders3D.js`）**：
  1. **拔除 20Hz React 全頁重繪**：地標浮動標籤改由 `labelElRefs` 直接更新 DOM `transform`、`lastLabelSigRef`／`lastNearestSigRef` 僅於狀態變更時才觸發 `setState`；小地圖雷達藍點改由 `radarDotRef` 直接更新座標，靜止／漫步時達到 0 次 React 重繪。
  2. **iPad／觸控裝置 GPU 與 WebKit 合成降載**：偵測觸控裝置後自動鎖定 `pixelRatio = 1`、關閉 `antialias` 與 `shadowMap`（本地主角改掛輕量貼地圓影碟 `useShadowDisc: true`），並移除 WebGL 畫布上常駐標籤／HUD 之 `backdrop-blur-md` 避免 Safari 逐幀全螢幕模糊重合成；桌機／筆電仍保留完整陰影與毛玻璃質感。
  3. **漫遊 NPC／動物減重與日間路燈零耗能**：5 位漫遊村民與 4 隻動物改用貼地圓影碟取代 `castShadow`；戶外路燈 `PointLight` 於日間設為 `visible = false`，完全略過日間 Pixel Shader 光照迴圈。
- **雪梨歌劇院港灣 V3 原版接入（✅ 已完成待推上線：`public/sydney-harbour/` / `WutaiTown3DGame.jsx`）**：
  1. **完整保留 GPT V3 成品**：將 `sydney-harbour-walk-v3.zip` 的 `dist/` 完整部署至 `public/sydney-harbour/`（含 `vendor/`、`opera-surfaces.bin`、`harbour.js`、`opera.js`、`walk.js`、`credits.html`），可獨立訪問 `/sydney-harbour/index.html` 遊玩。
  2. **霧臺小鎮無縫往返**：從霧臺小鎮點擊「✈️ 飛往雪梨」或直接訪問 `?view=town-3d&scene=sydney_opera` 即全螢幕載入 `/sydney-harbour/index.html`（完整保留 V3 比例、25 階大階梯、WASD 移動、V 切換視角、外牆碰撞與 Brian Trepanier CC BY 4.0 署名），右上角提供「回霧臺小鎮」按鈕返航。

**2026-12-01 第二批結案：5 間互動居家房間（2D＋3D）＋ Books 1–8 商店／對話／任務大整理 ＋ 跨建築 3D 搜尋任務樹**
- **1. 「學生溫馨的家」5 間可互動房間（`homeRoomsData.js` / `HomeScene.jsx` / `wutaiHomeIndoor.js` / `homeBuilders3D.js` / `World3DCanvas.jsx` / `WutaiTown3DGame.jsx`）**：
  - 擴建 **客廳、臥室、廚房飯廳、浴室、書房庭院** 5 間可切換互動房間，全面支援 Book 4 方位介系詞 (`in` / `on` / `under` / `by`)、現在進行式與時間語句點擊朗讀及 2D「方位挑戰」問答。
  - 3D 小鎮地圖 `home` 升級為 `indoorWorldId: 'wutai_home_indoor'`（含低矮半牆走道、可入座沙發／書桌椅／餐椅、點擊物件發音、5 房間瞬移導覽列及 2D↔3D 雙向無縫切換），並於 Worker DO `scene_change` / `seat_claim` 同步納入 `wutai_home_indoor`；全元件遵循 `AGENTS.md` 第 8 條中英雙語 (`useI18n`)、日夜主題 (`dark:`) 與手機 `< 640px` 雙欄自適應。
- **2. Books 1–8 商店、2D 任務與 50 套 NPC 對話全面重整（`townData.js` / `townDialogueData.js` / `townQuestData.js` / `ShopModal.jsx` / `QuestBoardModal.jsx`）**：
  - 啟用 `park` 飛鼠公園生態與運動小舖（`hasShop: true`），將 `TOWN_ITEMS` 擴充平衡至 **58 件跨 7 棟商店**（完整保留 29 個既有道具 ID 相容背包，並補齊 Book 1–8 學科課本、三餐食物、各國明信片與交通卡、診療道具、第 8 冊服飾詢價與公園運動／四季徽章）。
  - 全面改編 50 套 NPC 對話樹 (`townDialogueData.js`)，去除重複結尾句與機械化套路，將 Books 1–8 核心問答融入 8 地標與雙外師情境分支；`DAILY_QUEST_MASTER_POOL` 擴充至 **71 題**（49 普通 + 22 高級，完整保留既有舊 ID 相容，納入 `home` 5 間房間探索、公園道具採購與跨地標聯動）。
- **3. 3D 課堂 5 分鐘任務樹與 Worker DO 同步（`classQuestsCatalog.js` / `ClassQuestTreePicker.jsx` / `TeacherHub.jsx` / `workers/wutai-town-do/src/index.js`）**：
  - 升級 `CLASS_QUEST_TEMPLATES` 與 Worker `QUEST_CATALOG` 為 **44 題涵蓋全 8 冊 × 全 7 棟商店**（同步擴充 `SHOP_ZONES` 納入 `park`），並於 3D 教室右上教師控台與 `TeacherHub` 整合共用 `<ClassQuestTreePicker />`（支援關鍵字、冊別 `B1–B8`、地標與分組切換搜尋）。
  - 通過四層自我紅隊審查：`test_town_3d_contract.mjs`、獨立紅隊子代理 `git diff` 審查並修正 8 項 P1/P2（含初始進屋連線同步、離屋座標與 `QuestBoardModal` 跨景傳送狀態同步、課堂交件隔離、房間碰撞座標、Top HUD 零重疊、舊任務 ID 相容）、真實 `wrangler dev` (`workerd`) E2E（3D 家居座位搶佔＋公園跨建築任務）、`npm run lint`（0 errors）、`npm run build` 與 6 階段無頭 Chrome `smoke_test.mjs` 全通。
  - **後續部署備註**：`workers/wutai-town-do` 已於本地 `workerd` 實測通過，尚需於本機執行 `npx wrangler deploy`（於 `workers/wutai-town-do/` 目錄）讓正式線網 Worker 同步支援 `wutai_home_indoor` 及新增之 `park`／44 題 `QUEST_CATALOG`（現網 Cloudflare Pages 前端隨 `origin/main` 自動部署）。

**2026-12-01 第一批正式結案（`4d49d20`）＋ 第二批 Books 1–8 盤點基線**
- **第一批安全性與教師四級體系正式結案 (`4d49d20`)**：
  - 補齊 3D 專屬官方伺服器帳本 `wutai_town_wallets`（與 2D `student_profiles` 免密存檔徹底隔離，延遲 2D 存檔不再覆蓋 3D 扣款／獎勵）、私密雜湊憑證表 `wutai_student_credentials`（清除公開表與 `profile-sync` 內之明文 `_transfer_pin`）、伺服器簽發且綁定學生／房號／4 小時效期之 3D 入房短票 `wutai_town_entry_tickets`、DO Worker 扣款前 `pending_spend` 預寫與任務結束自動退款 (`wutai_refund_quest_coins`)、舊 `_claimed_quests` 升級遷移進 `wutai_town_quest_claims`，以及瀏覽器 `quest_ack_received` 回執閉環與共用平板 `sessionGen` 核對。
  - 已完成正式庫 Supabase SQL 更新、Cloudflare Worker `wutai-town-do` 部署（`e9eca656-b392-4a26-9670-7eb44e60d915`，綁定 `TEACHER_JWT_SECRET`＋`SUPABASE_SERVICE_ROLE_KEY`）、PGlite 隔離測試、真實 `wrangler dev` (`workerd`) 5 項 E2E 安全性實測、以及 6 階段 `smoke_test.mjs` 全通。
- **第二批開發藍圖與 8 冊盤點摘要（待新對話視窗施工）**：
  - **缺漏重點**：3D 課堂限時任務（`classQuestsCatalog.js`）目前僅 6 題且 100% 集中在超市；Book 4 句型命中僅 29%（缺 5 間居家小屋房間與方位/進行式/時間任務）、Book 2 僅 32%（缺寵物大小/能力/職業對話與道具）、Book 1 34%、Book 5–8 50%–55%（缺星期課表、診療道具、各國交通紀念、服飾價格與四季）。
  - **商店與對話整理**：`TOWN_ITEMS` 29 件過度集中於 `plaza`(9)／`bookstore`(6)／`supermarket`(6)，`cinema`(2)／`station`(3)／`clinic`(3) 偏少且 `home` 尚無 5 間可切換互動房間（客廳、臥室、廚房、浴室、書房）；2D 52 題任務有 28 題偏重「單純說話」、對話高頻重複詞如 `shop (39x)` / `buy (20x)` / `open (20x)` 與固定結尾套語需改編為 Books 1–8 情境分支。
  - **施工目標**：(1) 建立「學生溫馨的家」5 間互動房間（2D + 3D 室內支援 Book 4 方位與進行式）；(2) 擴充 7 棟商店與 50 套對話樹對齊 Books 1–8、去重精簡；(3) 升級 `classQuestsCatalog.js` 與 Worker `QUEST_CATALOG` 為支援關鍵字／冊別／地標搜尋之全冊任務樹（遵守 `AGENTS.md` 第 8 條中英雙語／日夜／手機端自適應與本地 4 層自審流程）。

**2026-11-30 統一教師管理膠囊後台、教師四級分權 (`980000` 隱藏／`980001` 共用／`980002+` 個人)、3D `!`/`★` 與全 3D 雙語化**
- **清除前端寫死密碼與分級帳號體系 (`teacherAuthService.js` / `teacherAccountService.js` / `supabase_teacher_accounts.sql` / `StudentProfileModal.jsx` / `StudentContext.jsx` / `TeacherAuthModal.jsx` / `TeacherHub.jsx`)**：全面拔除前端明文 `wt7902230` 與 `TEACHER_AUTH_HASH`，統一改走伺服器端驗證（優先執行 `wutai_teacher_auth_login` 取得可撤銷 `rpcToken` 並換發 Worker 權杖，撤銷舊 `priori_teacher_login` 匿名直接呼叫且 980001 停權連動清空 PRIORI 會話；`FOR UPDATE` 序列化 5 次錯碼鎖定；`words`／`leaderboard` 徹底收斂為純 `SELECT`，所有寫入走裝置秘密綁定 `wutai_device_bindings`＋單調較佳成績 RPC、唯讀信賴來源 `wutai_sync_student_profile_backup` 與週次清榜排除 `profile-sync`）。Worker DO 全面改用 `_toPublicPlayer()` 欄位白名單（嚴禁對外廣播 `rpcToken`／私密欄位）、非同步即時查驗後重讀最新 `att`、`opId` 預檢可跨越任務過期重放 ACK、與後端 `wutai_claim_town_quest_reward`＋`_claimed_quests` 聯集保護實現跨裝置原子扣物加分。**入口嚴格分流**：**`Ctrl+Shift+A` 與首頁底部開發文字 5 連點專屬 `980000`**，登入學生即清痕並於 `studentIdHelper.js` 排除無效 `00xxxx` 進入學年升級名冊。
- **統一教師管理中心 (`TeacherHub.jsx` / `App.jsx` / `PrioriPracticeHub.jsx` / `PrioriTeacherDashboard.jsx` / `Lobby.jsx`)**：將原先分散之單字後台、學扶 PRIORI 診斷台與 3D 小鎮管理整併為單一響應式「雙層頂端膠囊切換後台」（`單字與排行`｜`檢定與精熟`｜`學扶 PRIORI`｜`3D 霧臺小鎮`｜`名冊與系統`），依進入頁面情境自動開啟對應分頁，並恢復單字大廳 `Lobby`（整治頁標題膠囊連點 5 下）與榮譽榜手機端隱藏觸發入口，同時保留 3D 課堂內免重載浮動控台（附「完整後台」直達鈕）。
- **任務臨時代金、交件消耗道具與教師限定背包丟棄 (`workers/wutai-town-do/` / `useTownMultiplayer.js` / `ShopModal.jsx` / `BackpackModal.jsx`)**：教師派發 5 分鐘任務時預設附發「課堂任務專用臨時代金」（不寫入 Supabase 真實 `coins` 以防 `Math.max` 永久回升或挪作他用），逾時自動失效；完成回教室交件即消耗該筆任務物件，一般學生與訪客背包鎖定只增不丟棄，僅教師 (`98` 或已驗證教師會話) 顯示單筆丟棄清理鈕。
- **3D 頭頂立體旋轉 `!`/`★` 標記與全 3D 雙語／手機自適應 (`questMarker3D.js` / `remotePlayers3D.js` / `World3DCanvas.jsx` / `WutaiTown3DGame.jsx` / `Town3DDialogueHud.jsx`)**：移除頭頂文字徽章物品圖示，改以全域共用幾何體／材質在角色頭頂掛載緩慢自轉微跳的**紅色立體感嘆號 `!`**（任務進行中）與**金色立體五角星 `★`**（已購得待交件），交件後隱藏；全 3D HUD、NPC 標籤、對話框、商店與背包全面接入 `useI18n()` 並強化寫入 `AGENTS.md` 第 8 條。
- **30 座位教室、教師 `98` 隔離與 Cloudflare Worker DO 封測強固**：維持 `20m × 18m` 30 座位 `InstancedMesh` 教室、`98` 本機獨立儲存 (`wutai_teacher_profile`) 與榜單排除、`waiting_queue` 30s 保留核銷、Alarm 對齊清理與講授不踢出模式；Worker 尚待本機 `wrangler login` 後設密鑰與 `wrangler deploy` 上線。

**2026-11-27 霧臺小鎮 3D 沉浸式體驗原型 (`?view=town-3d`) ＋ 霧臺國小真實 3D 教室 (`wutai_school_indoor`)**
- **資料驅動 3D 世界架構 (`src/games/world3d/`)**：基於專案既有 `three` 建立 `wutaiWorld.js`（9 大地標座標、風格與道路資料包）、`townBuilders3D.js`（低模山林／石板廣場／9 座地標建築／人物動態／日夜燈光連動 `ThemeContext`）與 `World3DCanvas.jsx`（支援第三人稱追隨與 `V` 鍵切換第一人稱、WASD／觸控虛擬搖桿／點擊地面或地標自動走過去、對話過肩特寫運鏡、懸浮雙語標籤與小地圖雷達）。
- **霧臺國小 3D 教室與室外↔室內進出切換 (`wutaiSchoolIndoor.js` / `classroomBuilders3D.js`)**：支援從霧臺國小大門淡入淡出進入室內教室並由教室門墊／「回街道」精準返回門口；教室內建單面內向剔除牆與大門（第三人稱鏡頭零遮擋）、採光窗戶、點擊朗讀英語黑板、講台講桌、書櫃公佈欄、9 組可實際彎腿入座與起身的課桌椅，以及於教室走道巡迴踱步、靠近停步面對玩家對話的校長 NPC。
- **非遮擋 RPG 底部對話 HUD 與共用經濟 (`Town3DDialogueHud.jsx` / `useTownEconomy.js`)**：於 3D 場景內直接呼出半透明 RPG 對話框，完整複用既有 `townData.js` 對話樹、角色語音 (`speakEnglish`)、商店、任務欄、山豬影城時刻表與每日 6 金幣上限／外師彩蛋／52 題每日任務進度；2D 原版 `WutaiTownGame.jsx` 同步重構共用 `useTownEconomy.js` 並新增「`3D 試玩`」切換鈕（`App.jsx` 掛載 `?view=town-3d`）。

**2026-11-27 PWA App 化上線 ＋ 教學館介面精修 ＋ 檢定/學扶館雙語補齊 ＋ UI 三同步規範**
- **檢定館與學扶館雙語補齊（`I18nContext.jsx` / `Portal.jsx` / `PureMcqExamView.jsx` / `PrioriPracticeHub.jsx`）**：補齊首頁「霧臺英語檢定館（`Wutai English Assessment Hub`）」、「學習扶助練習館（`PRIORI Remedial Practice Hub`）」與手機版短標籤的英文對照，並將兩館頂端標題與返回鈕接入 `useI18n()`；同步於 `AGENTS.md` 第 8 條確立「僅於規劃新功能或更改 UI 時，同步檢視中英雙語／日夜版／手機極簡自適應」。
- **PWA（漸進式網頁 App）全裝置免裝 APK 直裝**：新增 `public/manifest.webmanifest`、`public/icons/icon-{192,512}.png`、Network-First `public/sw.js`（確保永遠優先抓最新題庫並跳過 Supabase）、`index.html` `overscroll-y-none` 與 Apple PWA meta，並於首頁（`Portal.jsx`）新增 `InstallAppButton`（Android/Chrome 一鍵安裝；iOS/iPadOS 兩步驟引導；已於獨立 App 模式開啟時自動隱藏）。
- **本機名冊彈窗與雙頁籤 `.xlsx` 範本**：`LocalRosterModal.jsx` 改用 `createPortal` 修復課堂抽屜內開啟時的遮蔽與捲動問題並精簡文字；`localRoster.js` 新增純瀏覽器雙頁籤 `.xlsx` 範本產生器（Sheet1 匯入用名單、Sheet2 甲班在上乙班在下 180 組代碼參考），同步掛載至學扶館 `PrioriRosterModal.jsx`。
- **教學館頂端左錨對齊 & 拼音／音效優化**：桌面上排主分頁緊鄰「冊課 ▾」並透過 `--studio-subbar-pl` 與下排子模組 0 px 對齊，手機維持極簡單排；`PhonicsCardView` 卡片微縮並留足上方內距解決刪除鈕裁切；`audio.js` 新增 4 組多層次課室音效並支援 `ClassroomDock` 獨立純圖示可收合／展開浮動音效膠囊。

**2026-11-24 霧臺英語教學館（Phase 1～3 全量定案發布）＋ 本機名冊解譯 ＋ 秘典斷線補星修復**
- **Phase 1～3 霧臺英語教學館 (`?view=teaching`)**：整合自然發音與拼字組合（Magic e 限定五組分離母音）、隨堂聽音測驗、四線三格數位板書（依冊課保留草稿與筆跡）、單字三模式（音節／IPA/KK／拖曳遮卡／線性配對）、句型五模式（點讀／重點插槽代換＋即時文法檢核／無提示重組／問答遮罩／中翻英拖曳遮簾）與十大核心文法表。
- **課堂萬用工具列 (`ClassroomDock`) & 即時連線室 (`?view=live&room=XXXX`)**：全面移除 UI Emoji 改為 `lucide-react` 與自製向量 SVG（`WutaiAnimalIcon`、`GrammarIcon`）；展開抽屜支援全屏自由拖曳與半透明毛玻璃樣式，縮小記分板支援獨立拖曳、單擊組徽展開 `−/+` 加減分與雙擊還原；即時連線室改為常駐掛載並僅以 6 碼 `seatCode` 廣播（座號昇冪排列、同座號重連去重計票、搶答第一筆立即廣播閉題）。
- **全站共用本機名冊解譯 (`localRoster.js` / `LocalRosterModal.jsx`)**：教師後台與連線室支援逗號串流貼上、Excel 兩欄貼上及 `.xlsx`/`.csv` 拖曳匯入，姓名僅存本機 `localStorage`（絕不上傳 Supabase），無對照時自動降級顯示如 `5甲03號`。
- **秘典斷線補星修復 (`HonorSubmissionCard.jsx`)**：修復 Top 50 查詢逾時後重試上榜成功時，秘典停在 2 星未補升至 3 星的問題，且連點重試不重複寫榜。

**2026-11-17 學扶館介面簡化**
- 學生首頁以「再練待加強題」作為主要入口，練習次數與僅練錯題收進「練習設定」。交卷後顯示練習次數上限、待加強總數與「往下看錯題解析」，整卷重做及列印收進「更多操作」。
- 教師後台保留班級、試卷年級、成績與列印；跨年度、批次設碼等收進「更多工具」。名冊未匯入或未解鎖時顯示入口，解鎖後收入更多工具。
- 學生與教師聚光燈導覽及使用手冊配合介面更新。截圖以隔離的示範身分產生，仍需校內實體裝置實測。

**2026-11-17 PRIORI 原卷 PDF 列印**
- 前台試卷列印可選原卷 A3 或練習卷 A4，教師後台可另選空白卷或解答卷；錯題學習單沿用既有 A4。原卷 PDF 開啟後由瀏覽器／PDF 檢視器列印，紙張與雙面由使用者設定。
- 112–114 年各 12 份學生卷與解答卷，以及 115 年三數空白卷，位於 `public/assets/priori/original/`；115 年無原卷答案 PDF。三年級英語原卷為紙筆作答形式。
- 原卷與解答 PDF 為 Cloudflare Pages 公開靜態檔案，知道網址者可直接存取。前台介面僅提供學生卷；教師權限不會限制公開靜態檔案的直接網址。

**2026-11-16 PRIORI 修正交接**
- 跨裝置合併保留最早一次初測快照，並保留最新作答的合併。無逐題作答次數的舊紀錄不再自動升級為精熟。已被舊邏輯改寫的資料無法在缺少歷史時可靠還原。
- 114 年四年級數學第 2 題數線圖重新裁切，補足 A、B、C、D 標記；圖片建置腳本一併調整。113／114 圖片完整性仍需持續逐題人工對照原卷，不能僅憑契約測試認定全部通過。
- 補上錯題特訓最後一題答錯時的 2 秒提醒，並更新使用手冊及跨裝置測試。

**後續開發與複驗注意事項（`fc5716f`）**
- 圖片稽核先閱讀原卷共同作答說明，將題組範圍套用各題。英語的聽力三圖、看圖選字及看句選圖須逐題核對題幹與每個圖片選項，保留原卷順序。例如 113 五英第 4–10 題各有三個圖片選項，第 11–17 題各有題幹圖片。
- 題幹、選項或題組說明提到「圖」可作為初篩。逐頁查看原卷中的非文字圖形、表格與圖片選項，並核對網站作答畫面、圖中文字、數字、刻度和邊緣。逐題稽核表記錄原卷頁次、應有圖片、網站實際內容與複核結果。
- `questionImage` 可作為原卷對照，預設作答是否顯示必要圖片須檢查 `figureImage`、`passage.image` 與畫面。圖片檔存在、尺寸、空白比例、題數及 CI 成功只能證明對應技術檢查通過，不能證明截圖正確或原卷圖片沒有遺漏。
- 114 四數第 2 題先前題圖上緣裁切到 A–D 標記，即使稽核表曾標示通過仍需以原卷和顯示圖覆核。重建素材後應再次檢查產出的圖檔及正式站畫面；舊的 113／114 全數 PASS 報告應視為待重新核對。
- 跨機合併時，初測 `firstAnswers`、`firstScore`、`firstCorrectCount` 和 `firstSubmittedAt` 維持同一次交卷的快照，依首次交卷時間挑選，不能把不同次交卷的空白互相填補。最新答案與初測基準分別驗證。
- 測試應涵蓋兩台裝置各交卷 10／25 題的情況，初測不應合成 80 分，也不應因合成而升精熟。另測初測時間與最後更新時間順序不同、已作答後再答錯、舊紀錄缺少 `questionAttemptCounts` 等案例。
- 若舊資料缺少足夠的作答歷史，保留已知進度並向使用者揭露無法確認的部分。已被舊邏輯改寫的資料須有可信來源才能還原。
- 交接及驗收報告分別標示自動化結果、抽查範圍、實機結果與待人工確認項目。維護者使用學校實際教學需求評估優先順序。


| 項目 | 狀態 | 備註 / 下一步 |
| :--- | :---: | :--- |
| **夕陽之城 Sunset City** | 單人練習 | [競技殿堂](/vocab?section=speed) · [經典填空](/sunset-city?mode=classic) · [獨立入口](/skyline/) |
| **太陽系之旅 Solar Run** | 單人試玩 | [獨立入口](/solar/) · 無獎勵與連線 |
| **追日飛行 Sunset to Space** | 單人試玩 | [城市與太陽系 20 題](/flight/) · 無獎勵與連線 |
| **霧臺 3D 第三批：建築改造＋紙娃娃穿搭＋漫遊 NPC (`Batch 3A / 3B / 3C`)** | 🔄 **3A・3B 已完成・待接力 3C** | **Batch 3A (`d9675b4`) ＋ Batch 3B 已完成**：非格線魯凱石板與菱紋 `CanvasTexture`、9 棟地標強化、5 漫遊村民＋4 貓狗 NPC；**Batch 3B** 抽取 `avatarCatalog.js` + `avatarBuilder3D.js`（4 身形/4 膚色/4 髮色 + 4 免費部位 + 9 單品 + 4 跨館套裝，快取銳利 `NearestFilter` `CanvasTexture` 與共用幾何體），整合至本地主角 `World3DCanvas`、30 人遠端池 `remotePlayers3D` 與 `?view=avatar-preview` 360° 預覽室；待開新空白對話接力 **Batch 3C**（家中更衣室＋2D/3D 共用背包整合＋每日 1 次台灣時間確認穿搭鎖定與同步） |
| **霧臺英語教學館（Phase 1～3 完整版 ＋ 本機名冊解譯 ＋ 秘典補星 ＋ 課本教具區）** | ✅ **已上線** | 涵蓋拼音／板書／單字／句型／十大文法表／**教具 (`TeachingToolsStudio` 分冊教具區)**、毛玻璃可全屏拖曳課堂工具列與觸控縮小記分板、只傳 6 碼座號之 QR 即時連線室、教師端本機 `localStorage` 名冊一鍵匯入與 `HonorSubmissionCard` 補星修復；教具區現含 **B5 地點動物拉霸機 (`AnimalPlaceSlotMachine`, `?view=slot-machine`)**、**單元單字與句型轉盤 (`UnitSpinnerTool`)**、**`Phonics Jump!` 節拍 TPR 遊戲 (`PhonicsJumpGame`, `?view=phonics-jump`)** 與 **`Say The Word On Beat` 課堂節奏工具 (`SayTheWordOnBeatGame`, `?view=say-on-beat`)**（含 IndexedDB 本機 MP3 節拍持久化） |
| **檢定館四軌響應式、易錯題、打地鼠/貪食蛇優化 (`d07d91e`)** | ✅ **已上線** | 正式站已具備四軌整合設定頁與自適應錯題流程 |
| **課本題庫 Canonical 擴充 (Batches A～D)** | ✅ **1,989 題在線** | Book 1～8 全冊各 +50 題高規擴充完成（Book 7: 178 題、Book 8: 176 題），全冊皆 ≥ 100 獨立 Canonical 題 |
| **Pre-A1 官方模擬題庫** | ✅ **300 題在線** | 含 30 題正式卷藍圖與專項特訓 |
| **SAA 113 年官方卷** | ✅ **105 題 + 45 音檔上線** | `scripts/test_saa_113_contract.mjs` 全過 |
| **SAA 114 年官方卷 — P0 圖片與契約鎖定** | ✅ **已上線 (`c44e60d`)** | 144 張選項圖依獨立座標裁切完成、`optionAltTexts` 與 G4 Q20 (`50/25/15/5`) 校準鎖定，105 題標準答案與 Sharp 門禁通過 `test_saa_114_contract.mjs` 與 114 E2E |
| **SAA 114 年官方卷 — P0 實體音檔** | ✅ **已上線 (`cee0282`)** | 已依 `SAA/114/{4,5,6}` 官方英聽 MP3 完成 FFmpeg 波形時間戳校準（`TIMESTAMPS_CALIBRATED = true`），產出 45 個 `96kbps Mono` + `0.1s` fade 小檔至 `public/audio/saa/114/` 並寫入 `media.audioSrc` |
| **SAA 115 年官方卷** | ✅ **105 題 + 148 選項圖 + 45 音檔結案 (`9b425e2`)** | 已通過 GPT 複檢結案（暫停 SAA 開發）。兩項非阻擋 P2 待日後順手優化：`G6 Q3 (C)/(D)` 下緣略緊、將 `0.5%` 相似度門禁改回「全局 `1%`＋明確數字題例外清單」＋保留官方音檔人工抽聽紀錄 |
| **學習扶助篩選測驗 (`PRIORI` — 獨立「學習扶助練習館」)** | ✅ **110＋111＋112＋113＋114 G3–G6 三科 ＋ 115 三數 ＋ 獨立 RLS v4・方案 A 學生自設 4 碼＋教師自訂／批次 4 碼 (`61 卷 / 1,525 題`)** | 首頁增獨立「學習扶助練習館 (`?view=priori`)」入口，完整收錄 **114 年三～六年級國／英／數（12 卷 300 題）**、**113 年三～六年級國／英／數（12 卷 300 題，含 405 張 WebP 與 55 段英聽 MP3）**、**112 年三～六年級國／英／數（12 卷 300 題，含 408 張 WebP 與 55 段英聽 MP3）**、**111 年三～六年級國／英／數（12 卷 300 題，含 407 張 WebP、51 段英聽 MP3 與 24 份 A3 原卷／解答 PDF）**、**110 年三～六年級國／英／數（12 卷 300 題，含 405 張 WebP、51 段英聽 MP3 與 24 份 A3 原卷／解答 PDF）** 與 **115 年三年級數學（25 題教師參考）**，全館合計 **61 卷 1,525 題**（全數 100% 線上作答與自動批改；僅數學科啟用計算紙；113/114 全 600 題圖片稽核見 [`docs/PRIORI_113_114_IMAGE_AUDIT.md`](docs/PRIORI_113_114_IMAGE_AUDIT.md)）。安全性已升級至 **v4（方案 A，取消 6 碼啟用碼）**。 |
| **檢定館教師派發與列印** | 📝 **已定案待排程** | 未來於 `TeacherHub.jsx` 增「一鍵派發連結／QR Code」（學生掃碼直進第 0 頁說明）、結果頁重練捷徑與瀏覽器原生 `@media print` 學習單（不做 `.docx` 產生器） |
| **全站師生使用手冊** | 📝 **初稿完成 (`docs/USER_MANUAL.md`)** | 已依現行 8 大主館、主站 7 分頁教師台與學扶 v4（方案 A）完成 [`docs/USER_MANUAL.md`](docs/USER_MANUAL.md) 撰寫，並對齊 GPT 覆核修正點；待校內 iPad 實機走測補截圖後即可定稿發布 |
| **詞句試煉重塑＋Batch 1～2B 第 1～8 冊全量句型積木工坊＋上榜與八星連動** | ✅ **全量上線就緒（`practiceOnly={false}`・一～六年級資格／Top 50 英雄榜／八冊秘典八星已連動並全過 6 階段 E2E）** | 單字館第 3 欄「詞句試煉」已全面取代停辦之 `quiz-choice`：(1) **一／二年級共享純字母連續序列（`sentence-abc`）**：整備室共用 `大寫 / 小寫 / 混合`（G1 預設大寫＋連續 **3 字母**、G2 預設小寫＋連續 **5 字母**，`mixed` 嚴格逐題交替 `U/L/U/L...`，進工坊自動隱藏 `Lv.1/2/3`），通關正式計入一／二年級英雄榜、金幣與八冊秘典第 1／2 冊 `sentence` 星數，並同步對齊 `StandardQuiz` 與 `SpellingGame`（移除強制大寫 CSS）；(2) **三～六年級第 1～8 冊全單元 Lv.1～Lv.3 全量題庫（`sentence`，共 524 題）**：依 `textbook_docx/ALL Contents.pdf` 完成基礎 Lv.1/Lv.2 **257 題**、U4 跨單元滾雪球 **50 題**、Lv.3 四合一情境挑戰 **217 題**（全數預設隱藏中文、零干擾卡、44 張目視確認無字 Pre-A1 PNG 與防洩漏掃描）；(3) **英雄榜＆八星連動與年級防刷保護**：`LeaderboardView` 納入 `句型積木工坊`（`sentence`／`sentence-abc`）至「詞句試煉」與「遊戲之王」總榜、`TeacherHub` 支援 `sentence`／`sentence-abc` 查詢；低年級 `abc` 與三～六年級「單冊 ≥2 單元／全冊／Review」正式上榜並依答對率（`≥80%` 三星）連動 `grimoireHelper` 八冊秘典各冊 `sentence` 星位（`isBookInOwnGrade` 嚴守 3年=1~2冊、4年=3~4冊、5年=5~6冊、6年=7~8冊）；單單元或跨冊混選則自動進入 `not_qualifying_book` 純練習保護（絕不洗榜與洗星）。 |
| **八冊秘典雲端連續＋歷屆星辰勳章牆＋雙軌學年升級與 4 碼換機密碼** | ✅ **全量就緒並通過單元與 6 階段 E2E 驗證** | (1) **八星跨裝置上雲**：`grimoireHelper.js` 與 `supabase.js` 透過 `daily_quest` 保留中繼欄位（`_grimoire`／`_grimoire_history`／`_grimoire_epoch`）達成零改表雙軌聯集同步（`Math.max`），手機／筆電／平板登入同組 6 碼座號即連續同步；(2) **換學年不自動清空＋歷屆榮譽勳章牆**：`GrimoireSanctuaryModal` 新增歷屆星辰勳章列，學年升級時才將舊年八星封存為唯讀快照並開啟新學年八星挑戰；(3) **軌道一（TeacherHub `學年升級換號` 分頁）**：依一～六年級展開所有雲端學生，預設建議「1～5 年級 +1、班級座號維持；6 年級畢業封存」，支援逐列改班改號、學期中換號模式與教師端即時設／改 4 碼換機密碼；內建 `detectPromotionConflicts` 即時紅燈衝號警示並鎖定轉換按鈕，支援 1↔2 互換原子寫入零覆蓋；(4) **軌道二（學生執照 `StudentProfileModal`）**：正式學生可自設 4 碼換機密碼，登入新座號後憑「舊 6 碼＋4 碼」自行匯入舊座號金幣、探索積分、背包與歷屆八星（舊號自動標記 `_archived_status='transferred'` 防重複領取）。 |

---

## 六、 常用驗證、工具與快速入口

```bash
# 1. SAA 113 / 114 / 115 契約、檢定與語意測試
node scripts/test_saa_113_contract.mjs
node scripts/test_saa_114_contract.mjs
node scripts/test_saa_115_contract.mjs
node scripts/audit_semantic_gates.mjs
node scripts/test_exam_audit_fixes.mjs
node scripts/test_exam_setup_flow.mjs

# 2. 課本題庫擴充批次驗證
node scripts/verify_canonical_schema.mjs
node scripts/test_batch_a_contract.mjs
node scripts/test_batch_b_contract.mjs
node scripts/test_batch_c_contract.mjs
node scripts/test_batch_d_contract.mjs

# 3. Real PostgreSQL SQL 實測、ESLint、建置、學扶館 E2E 與 6 階段無頭 Chrome 回歸測試 (推送前必跑，注意勿同時併行兩個預覽測試)
node scripts/test_priori_sql_pg.mjs ; if ($LASTEXITCODE -eq 0) { npm run lint } ; if ($LASTEXITCODE -eq 0) { npm run build } ; if ($LASTEXITCODE -eq 0) { node scripts/verify_priori_e2e.mjs } ; if ($LASTEXITCODE -eq 0) { node scripts/smoke_test.mjs }
```

- **管理者快捷通道**：鍵盤 `Ctrl+Shift+A`／`Ctrl+Alt+T`，或 ErrorBoundary ⚠️ 圖示連點 5 下，教師密碼 `wt7902230`。
- **隱藏測試頁路由**：`?view=spotter-test`（放大鏡連按 5 下）、`?view=preloader-showcase`、`?view=zoom-showcase`。

---

## 七、 學習扶助篩選測驗 (`PRIORI`) Stage 0 盤點與新對話交接規格

> [!CAUTION]
> **PDF 轉圖鐵律（嚴禁使用 `pdf-parse` `getScreenshot()`）**：
> - `pdf-parse` 的 `getScreenshot()` 在 Node.js 環境缺少繁體中文 CMap 與系統中文字型，會導致題圖／文章圖內的「公分、單位、國字、注音」發生**字型替換變形（看似 OCR 失敗）**。
> - **日後凡製作 `111 / 110 / 109 / 108` 等任何 PRIORI 試卷截圖**，一律必須匯入共用模組 [`scripts/lib/renderPdfPagesWithChrome.mjs`](scripts/lib/renderPdfPagesWithChrome.mjs)（`renderPdfPagesWithChrome(pdfPath, SCALE)`），透過本機 Chrome DirectWrite 完整繁中字型引擎＋`pdfjs-dist` (`cMapUrl` + `standardFontDataUrl` + `useSystemFonts: true`) 轉製無失真頁面底圖後再裁切 `.webp`。
> - 切圖與總覽拼圖產生後，盡量以純本機腳本與契約測試（如 `"圖片"` 必備圖檢查＋Sharp 門禁）把關，或產出 `tmp/<年度>_sheets/*.png` 供人工列印目檢，**避免讓 AI 多模態視覺批次讀大圖消耗額度**。

> **工作區交接指引**：`PRIORI/115篩選測驗/`（亦位於本機 `C:\Users\user\Documents\chatgpt\PRIORI\115篩選測驗\`）原始 PDF 與 MP3 **僅存於 Windows 本機（已列於 `.gitignore` `/PRIORI/`）**，由**本機桌面板 Antigravity 開新對話**接手開發。開工前請先確認 Git 遠端對齊最新 `u8640012026/wutaivocab` `main`（避免主工作區停在舊 commit 或另有隔離 worktree 衝突），且全程不可覆蓋本機未追蹤原始資料。

### 1. Stage 0 本機素材盤點現況（不得擅自推入 Git）
- **試卷 PDF（16 卷）**：國語 G1–G6、數學 G1–G6、英語 G3–G6；已核對檔案數與頁數，除三年級數學外尚未逐卷完整目視審核題型與卷內是否含答案。
- **官方答案與評分規準**：目前另有國語 G1–G2、數學 G1–G2、英語 G3 獨立答案卷及國語手寫／英語字母評分規準；**三年級數學尚未找到獨立官方答案卷**（未見官方答案前，嚴禁自行推算並標記為官方答案）。
- **英語音檔（4 檔）**：英語 G3–G6 各 1 個 MP3（G4–G6 檔長相同但 SHA-256 不同），尚未逐題試聽或與試卷對應校對。
- **公開授權核實（上線前阻塞檢查）**：[官方 115 年篩選測驗公告](https://exam.tcte.edu.tw/tbt_html/index.php?mod=news%2Findex%2Fnews_id%2F686) 與 [官方問答集](https://exam.k12ea.gov.tw/tbt_html/index.php?mod=faq) 僅說明學校施測期間下載與紙本取得方式，尚未構成公開網站重製題圖與音檔之明確授權；正式對外開放前需向主管單位確認授權範圍。

### 2. 三學科題型陷阱與「三層資料架構」鐵律
瀏覽器無法直接朗讀圖片，且 OCR 抽取會破壞分數／注音排版，**嚴禁未人工校對即啟用 OCR 朗讀**：
1. **`questionImage`**（視覺真本）：官方題圖與 4 張獨立選項圖卡（維持原選項順序，題圖與選項圖皆支援放大；圖形與分數免設圖片座標熱區）。
2. **`questionText`**（人工核對文字）：供搜尋、無障礙與教師檢閱；OCR 僅供產生初稿。
3. **`ttsText`**（專屬自然朗讀稿）：為 TTS 重新編寫口語自然文字，例如：
   - `2043 + 1958` →「二千零四十三加上一千九百五十八」；分數 `3/8` →「八分之三」。
   - **國語**：含注音、破音字與特殊空格，必須保留原題圖與人工校對朗讀稿。
   - **數學**：計算、單位、分數與幾何圖形須另寫自然朗讀文字。
   - **英語**：如 G3 前段為「聽音寫大小寫字母」，非四選一不得強行硬轉為選擇題；英語閱讀採 `en-US`，官方聽力作答前嚴禁以 TTS 洩漏逐字稿。
- 資料模型應同時預留 **題組 (`groupId`/`passage`)、官方聽力音檔 (`audioSrc`)、非選擇題（手寫／輸入）** 之擴充欄位。

### 3. 獨立練習館、雙模式與首波 G3 數學 MVP 範圍
- **獨立入口與資料完全隔離**：於首頁 `Portal.jsx` 另設獨立入口 **「學習扶助練習館」**（不混入檢定館既有課本 1,989 題、Pre-A1 300 題、SAA 315 題；題號、作答紀錄、錯題庫與精熟分母均獨立計算，**沿用登入身分但不改動現有金幣與積分**）。
- **雙模式切換**：
  - **原卷模擬**：國語、數學及英語閱讀題不開放朗讀，僅播放原本即有之官方聽力音檔。
  - **輔助練習（明確標示「輔助朗讀」）**：僅對**已完成人工核對 `ttsText` 之題目**啟用題幹與選項喇叭按鈕（未核對前不得顯示或啟用）。
- **Stage 1 首波目標 — 115 年三年級數學單卷 MVP**：
  - 共 25 題四選一（每題 4 分），涵蓋計算、單位、分數與圖形題（MVP 不需英語音檔）。
  - **上線前紅線**：在確認官方答案來源及公開授權前，**不得公開啟用自動計分或宣稱官方答案**；通過後再決定作答紀錄儲存機制與靜態媒體是否使用 Cloudflare R2。
  - **驗收門檻**：逐題對照原卷 PDF 與官方答案、實測圖片縮放／手機版操作／朗讀精確度／資料與金幣隔離，並 100% 通過 `npm run build` 與 6 階段 `smoke_test.mjs`。

#### 7.5 Stage 1 MVP 完成實作紀錄（115 年三年級數學科）
- **資料與資產管線**：
  - [`scripts/build_priori_115_math_g3_assets.mjs`](scripts/build_priori_115_math_g3_assets.mjs)：擷取 `PRIORI/115篩選測驗/數學/115年篩選測驗數學科3年級試卷.pdf` 產出 25 張全題原卷注音圖（`q01.webp`–`q25.webp`）與 6 張幾何／數線專圖（`q09_fig`, `q11_fig`, `q13_fig`, `q15_fig`, `q19_fig`, `q25_fig` 共 31 張 WebP，自動去白邊加均勻留白），並生成 Contact Sheet 目視確認。
  - [`src/data/priori/priori115MathG3.js`](src/data/priori/priori115MathG3.js) 與 [`src/data/priori/index.js`](src/data/priori/index.js)：落實三層資料（`questionImage` / `figureImage` / `questionText` + 分數 `{a/b}` 語法 / `ttsText` 與 `optionTtsTexts` 自然口語稿）、課綱／學扶指標代碼、`explanationSteps`（3～4 步引導詳解）與預留欄位（`groupId`, `passage`, `media`）；明確標記 `answerSource: 'teacher_solved'`、`officialAnswerVerified: false`（因國教署尚未公布 115 三～六年級官方答案卷，經由原卷算驗及外部教師參考鍵交叉確認）。
  - [`scripts/test_priori_115_math_g3_contract.mjs`](scripts/test_priori_115_math_g3_contract.mjs)：驗證 25 題格式、答案、禁止生硬計算符號出現在 `ttsText`/`optionTtsTexts`、`ttsVerified === true`，並對 31 張 WebP 執行 Sharp 尺寸／非白像素（`>= 2.0%`）／影像熵檢查（標準題圖 `>= 0.80`；4 張純黑白線條幾何與數線檔列明確例外 `>= 0.50`）。
- **獨立練習館介面與互動元件 (`src/features/priori/`)**：
  - [`PrioriPracticeHub.jsx`](src/features/priori/PrioriPracticeHub.jsx)、[`PrioriScratchpad.jsx`](src/features/priori/PrioriScratchpad.jsx)、[`PrioriTeacherDashboard.jsx`](src/features/priori/PrioriTeacherDashboard.jsx)、[`prioriStorage.js`](src/features/priori/prioriStorage.js)、[`PrioriModals.jsx`](src/features/priori/PrioriModals.jsx)、[`MathRichText.jsx`](src/features/priori/MathRichText.jsx) 與首頁／路由整合（[`Portal.jsx`](src/components/Portal.jsx)、[`App.jsx`](src/App.jsx)、[`Button3D.jsx`](src/components/ui/Button3D.jsx) 加 `cyan` 變體）。
  - 支援：`?view=priori`、`?view=priori&paper=115-math-g3` 與 `?view=priori&tab=teacher` 直達連結；iPad 橫屏（`>= 1024px`）自動展開右欄分題記憶方格計算紙（切換題目自動保存／還原筆跡並支援 `PrioriScratchpadPreview` 唯讀回放）；原卷模擬／輔助朗讀即時切換；原卷注音圖切換與放大平移燈箱；交卷防呆確認；逐題逐步解題提示；錯題重練；**連續答對 2 次 (`streaks[q.id] >= 2`) 自動升級為「已精熟」**；獨立紀錄儲存於 `wutai_priori_v1_${studentId}` 並同步至隔離通道 `leaderboard (mode='priori-record', week=0)`，絕不觸碰單字館金幣、積分或 `mcq-exam`。
  - **獨立教師診斷後台 (`?view=priori&tab=teacher`，由 Supabase `bcrypt` 帳號驗證)**：可切年度／科目／年級／班級與內建示範班級；「各題答題情況與單題計算紙」可看 25 題答對率、精熟率、4 選項誘答人數並點開單題全班學生手寫計算紙；「各生作答與精熟明細」可點閱個別學生初測→最新進步分數與各題筆跡回放，並提供 `重設換機鎖`（僅解除裝置綁定與忘記的 4 碼小密碼，完整保留成績）。
- **後續擴充進度 — Route 1（114 年三年級 國／英／數完整官方三科 ＋ 分科錯題沉底特訓）已完成**：
  - **資產與音檔管線 (`scripts/build_priori_114_g3_assets.mjs`)**：依 K-12EA 114 年三年級空白試卷與紅字標準答案卷產生 **90 張 WebP 圖資**（數學 34 張含 9 張獨立圖形 `q01/02/07/08/11/12/19/20/25_fig`、國語 27 張含 2 篇題組原卷圖 `passage_20_22`/`passage_23_25`、英語 29 張含 `q22..25_fig`），並用 FFmpeg 將 `PRIORI/114篩選測驗/114年篩選測驗英語科3年級試卷聽力檔.mp3` 依 95 段靜音邊界精確切分為 **25 個官方題音檔 (`public/audio/priori/114/eng-g3/q01.mp3`–`q25.mp3`，每題 7.2s–12.7s)**。
  - **三科官方題庫與專屬題型 UI (`officialAnswerVerified: true, answerSource: 'official_pdf'`)**：
    - [`src/data/priori/priori114MathG3.js`](src/data/priori/priori114MathG3.js)（25 題四選一）、[`src/data/priori/priori114ChineseG3.js`](src/data/priori/priori114ChineseG3.js)（19 單題＋2 組共 6 題左文右題閱讀理解）、[`src/data/priori/priori114EnglishG3.js`](src/data/priori/priori114EnglishG3.js)（Q1–15 `alphabet-pair` 聽音大小寫寫入 [`PrioriAlphabetPad.jsx`](src/features/priori/PrioriAlphabetPad.jsx) 四線格、Q16–21 `O/X` 2 選、Q22–25 聽辨對話 3 圖選＋官方 MP3 慢/原速切換）與統一索引 [`src/data/priori/index.js`](src/data/priori/index.js)（4 卷 100 題）。
  - **分科隔離錯題沉底引擎與教師後台擴充**：
    - [`prioriStorage.js`](src/features/priori/prioriStorage.js) 新增 `getSubjectRemedialPool`、`recordPrioriSubjectDrillAttempt` 與英語大小寫寬鬆解析比對 (`parseAlphabetPairAnswer` / `isPrioriAnswerCorrect`)；[`PrioriPracticeHub.jsx`](src/features/priori/PrioriPracticeHub.jsx) 於各科分頁建置嚴格分流不混科之「**錯題沉底特訓專區**」（答錯即時提示並排至題組隊尾重作、連對 2 次升級「🌟 已精熟」），[`PrioriTeacherDashboard.jsx`](src/features/priori/PrioriTeacherDashboard.jsx) 支援 `114`/`115` 雙年度切換、三科班級統計與英語「常見誤寫」字對剖析。
  - **圖資與列印品質修正**：
    - `115-math-g3` Q11 (`q11_fig.webp`) 裁切座標擴大上緣高度（`top: 3022, height: 268`）確保雙圓頂部完整無切邊；`114-math-g3` Q1 (`q01_fig.webp`) 精準裁至純圖形規律列（`height: 64`）並精簡 `questionText` 消除題圖與文字重複。
    - 列印分流 (`PrioriModals.jsx` `PrioriPrintableSheet`)：外部學生學習單列印（`showAnswerKey={false}`）徹底隱藏「作答／正解」；僅於已授權之獨立教師診斷後台提供「列印解答卷（含正解）」（`showAnswerKey={true}`）。
  - **英語四線格標示與雲端同步可視化（GPT 審查跟進）**：
    - 移除 `PrioriModals.jsx` 列印空格處會觸發 ESLint `no-irregular-whitespace` 的全形空白改用 CSS 寬度，解除 Cloudflare Pages CI 部署阻塞；[`PrioriAlphabetPad.jsx`](src/features/priori/PrioriAlphabetPad.jsx) 補上「字元輸入辨識與紙筆字形／四線格位置人工批閱差異」提示；[`prioriStorage.js`](src/features/priori/prioriStorage.js) 補齊 Supabase `.select/.update/.insert` `{ error }` 檢查並在 [`PrioriPracticeHub.jsx`](src/features/priori/PrioriPracticeHub.jsx) 與 [`PrioriTeacherDashboard.jsx`](src/features/priori/PrioriTeacherDashboard.jsx) 顯性呈現雲端同步錯誤；同步更新 [`supabase_schema.sql`](supabase_schema.sql) `chk_leaderboard_week`（`week >= 0 AND week <= 53`）對齊隔離通道設計。
  - **視覺區隔、極簡大廳、派卷 QR 與教師班級矩陣＋去識別化加密名冊**：
    - **首頁卡片分色**：[`Button3D.jsx`](src/components/ui/Button3D.jsx) 新增 `lime`（黃綠）變體用於「學習扶助練習館」（在深靛藍與深紫間清楚跳色），[`Portal.jsx`](src/components/Portal.jsx) 將「自編英語電子教科書」調整為 `wood` 暖棕色，徹底避開森林綠／天藍重複視覺。
    - **學生大廳極簡化與派卷 QR (`PrioriPracticeHub.jsx` / `PrioriModals.jsx`)**：移除冗餘文字說明，保留「科目 × 年級」切換與 **115→108 降冪緊湊橫條**（年分、精熟狀態、純圖示印表機鈕、`開始測驗／再練一次`），僅在該科有已作答紀錄時顯示錯題沉底特訓橫幅；「派卷 QR」彈窗支援教師自選 `科目 × 年度 × 年級` 產生 `?view=priori&paper=<paperId>&entry=qr`，學生掃碼後進入乾淨確認頁（顯示「目前身分 ＋ 切換座號」、「要做的試卷」與主按鈕「進入測驗」）。
    - **班級優先教師矩陣與前端去識別化加密名冊 (`PrioriTeacherDashboard.jsx` / `PrioriRosterModal.jsx` / `prioriSecurity.js`)**：教師密碼採加鹽 SHA-256 雜湊驗證 (`prioriSecurity.js`) 移除前端明文密碼比對；預設為「班級座號升冪總覽矩陣」（支援「依年度看國／數／英」與「依科目看歷年 115–108」、未作答以 `-` 顯示、點分數格直接進個人逐題與計算紙筆跡回放＋全班「單題診斷」分頁）；因 `wutaivocab` 正式庫 (`fqkdkmcqjswufzbvkram`) 原先未建校內名冊表（校內名冊原存於 `classqna`/`wutpsdata` 另庫），新增 `PrioriRosterModal` 支援匯入 `classqna` JSON／CSV／Excel，預設以中間字 `O` 去識別化（如 `王小明 → 王O明`）並經 Web Crypto `PBKDF2` + `AES-256-GCM` 加密後存於隔離通道 `leaderboard (mode='priori-roster', week=0)` 與教師端 `localStorage`，明文與真實全名絕不進入 Git 與 Cloudflare 靜態資源。
    - **錯題特訓規範統一（學扶館 `prioriDrill.js` / `PrioriPracticeHub.jsx` ＋ 檢定館 `PureMcqExamView.jsx`）**：雙館皆嚴禁跨範圍抓題或自行造題湊數；選項統一為「**10 題短測 / 20 題長測**」（移除無上限模式），畫面上明確標示本輪終點；若範圍內錯題達成連對 2 次（0 待精熟，如 2 錯題連對 4 次即滿）立即提前結束，若反覆答錯則於達 10/20 上限時強制結束結算；並支援「**中途離開**」一鍵保存目前已作答批改進度並結算。
    - **教師指定列印彈窗、單橫行控制列與「依班級／依題目」雙軸矩陣＋各班人數骨架 (`PrioriModals.jsx` / `PrioriTeacherDashboard.jsx` / `prioriStorage.js`)**：
      - 共用 [`PrioriPaperAxisSelector`](src/features/priori/PrioriModals.jsx) 抽出 [`PrioriTeacherPrintModal`](src/features/priori/PrioriModals.jsx)，後台點「列印解答卷（含正解）」即可像派卷 QR 一樣自由指定「科目 × 年度 × 年級」與「教師解答卷（含正解）／空白練習卷」，不再綁死當前預覽卷。
      - 後台主工具列收斂為單橫行 `1. 年級 / 2. 班級 / 3. 檢視（依班級｜依題目）/ 4. 搜尋`。內建無個資全校公開班級人數 `SCHOOL_CLASS_HEADCOUNTS`（一甲5、二甲6、三甲6、四甲8、五甲6、六甲6；一乙11、二乙4、三乙9、四乙11、五乙19、六乙12）預先展開座號 `1..N`（無加密名冊時提供純存瀏覽器 `wutai_priori_teacher_local_names_v1` 之空白姓名欄直接輸入）。
      - 「依題目」模式透過子膠囊切換 `科目 × 年度 × 年級`（含已建置快捷膠囊），下方呈現「縱軸：第 1–25 題題意縮減 + 答對率；橫軸：該班座號 `1..N` 升冪；格內：`🌟` 已精熟／`○` 答對／`✕` 答錯／`-` 未作答＋`✏️` 筆跡」交叉矩陣，點擊任意題目立即展開選項誘答分佈與全班學生手寫計算紙檢視。
    - **跨裝置合併、訪客防寫雲端、輕量裝置提示、初測／精熟雙視角與 CI 收編 (`prioriStorage.js` / `PrioriPracticeHub.jsx` / `PrioriTeacherDashboard.jsx` / `supabase_schema.sql` / `canonical-ci.yml`)**：
      - **多裝置合併與初測基線凍結**：[`prioriStorage.js`](src/features/priori/prioriStorage.js) 新增 `fetchAndMergeStudentCloudRecords`、`mergePrioriPaperRecord`（依 `updatedAt` 保留較新連對、凍結初測 `firstAnswers` / `firstScore` / `firstCorrectCount` 不被後續沉底練習覆蓋，並累計 `drillAttemptsCount` 與逐題 `questionAttemptCounts`），學生切換 iPad／手機登入自動接續雲端最新進度；訪客 (`guest` / `999999`) 嚴格僅留本機 `localStorage`，絕不寫入雲端共用鍵。
      - **無負擔誠實登錄與一鍵登出重選**：[`PrioriPracticeHub.jsx`](src/features/priori/PrioriPracticeHub.jsx) 大廳與派卷 QR 確認頁不阻擋作答，僅於同一台 iPad 切換座號或跨裝置接續時跳出柔和提示（含 `點錯了？切換座號` 與頂部一鍵 `登出` 鈕），並於訪客掃描 QR 時提醒只存本機。
      - **示範班級內建下拉與「初測（預設）／精熟後」雙模式**：移除後台頂部示範開關與自動開假資料邏輯（真實空班永遠乾淨）；於「1. 年級」與「2. 班級」下拉選單內建 `🧪 示範班級（假資料）` 選項，任選其一即切換示範介面。子膠囊新增 `初測成績（預設）｜精熟後成果` 切換，逐題呈現已答／應答人數分母與自主補練次數。
      - **資料庫約束冪等修復與 CI 收編**：[`supabase_schema.sql`](supabase_schema.sql) 改為先 `DROP CONSTRAINT IF EXISTS chk_leaderboard_week` 再建 `CHECK (week >= 0 AND week <= 53)`；跨平台 E2E 升格至 [`scripts/verify_priori_e2e.mjs`](scripts/verify_priori_e2e.mjs) 並納入 [`.github/workflows/canonical-ci.yml`](.github/workflows/canonical-ci.yml)。
    - **僅數學科啟用計算紙與 114 年度四～六年級國／英／數全 9 卷完整入庫（2026-11-15）**：
      - **僅數學科計算紙規則**：`prioriStorage.js` 示範資料、`PrioriPracticeHub.jsx` 作答／復盤區與 `PrioriTeacherDashboard.jsx` 矩陣與明細僅在數學科顯示「計算紙」與 `✏️` 筆跡徽章，國語與英語全選擇卷徹底隱藏計算紙版面。
      - **114 年度四～六年級全 9 卷入庫（共 225 題，全館累計 13 卷 325 題）**：新增 [`scripts/build_priori_114_g4_6_assets.mjs`](scripts/build_priori_114_g4_6_assets.mjs) 依 K-12EA 原卷產出 **316 張 WebP**（`public/assets/priori/114/{math,chi,eng}-g{4,5,6}/`）與 **30 段官方英聽 96kbps Mono MP3**（`public/audio/priori/114/eng-g{4,5,6}/q01..q10.mp3`），並建立 [`priori114MathG4.js`](src/data/priori/priori114MathG4.js)–[`G6.js`](src/data/priori/priori114MathG6.js)、[`priori114ChineseG4.js`](src/data/priori/priori114ChineseG4.js)–[`G6.js`](src/data/priori/priori114ChineseG6.js)、[`priori114EnglishG4.js`](src/data/priori/priori114EnglishG4.js)–[`G6.js`](src/data/priori/priori114EnglishG6.js)，225 題皆經官方紅字答案卷核對 (`officialAnswerVerified: true`) 且通過 [`scripts/test_priori_114_g4_6_contract.mjs`](scripts/test_priori_114_g4_6_contract.mjs) 與 CI 接入。
    - **跨裝置合併重算、國語原文朗讀無劇透與 30 段英聽逐段聽驗覆核（2026-11-15 `dcf63dd` 跟進）**：
      - **跨裝置交錯合併即時重算摘要**：將無狀態作答判別與合併核心 (`summarizePrioriPaperState`、`mergePrioriPaperRecordWithPaper`) 抽至純 JS [`prioriDrill.js`](src/features/priori/prioriDrill.js) 並由 [`prioriStorage.js`](src/features/priori/prioriStorage.js) 委派呼叫。修補兩台裝置各做不同題號交錯同步時「新機未答 `null` 覆蓋舊機連對／未於合併後重算 `score`、`firstScore`、`correctCount`、`firstCorrectCount`、`wrongIds`、`masteredCount`」問題；[`test_priori_drill_contract.mjs`](scripts/test_priori_drill_contract.mjs) 新增雙機交錯測試，[`verify_priori_e2e.mjs`](scripts/verify_priori_e2e.mjs) Test I 內建 Supabase PostgREST 記憶體雙機離線交錯同步實測驗證（各答對 1 題自動收斂為 `8 分 / 2 題` 並同步顯示於大廳與教師後台初測／精熟雙視角）。
      - **國語閱讀原文朗讀去劇透與英聽 30 段逐段覆核**：修正四～六年級國語 8 篇閱讀理解 `ttsText` 為 100% 逐字朗讀原文（移除如六年級 `跑廁所`、五年級 `心存希望` 等劇透釋義，維持交卷後才顯示 `explanationSteps`）；直接聽驗完成四～六年級共 30 段官方 MP3 (`q01..q10.mp3`) 確認題號、3 遍完整播放與正解 100% 相符，並微調四／六年級英語 `conceptTitle` 與解析步驟敘述。
    - **Supabase 獨立資料表隔離、學生換機小密碼 Token 與教師憑證輪替（2026-11-15 `b4f3f21` 複檢強化）**：
      - **舊資料保全遷移＋7 表零公開權限**：[`supabase_priori_security.sql`](supabase_priori_security.sql) 建立 `public.priori_records`、`public.priori_rosters`、`public.priori_student_bindings`、`public.priori_student_sessions`、`public.priori_teacher_auth`、`public.priori_teacher_sessions` 與封存表 `public.priori_legacy_leaderboard_backup`（全部啟用 RLS 且 `REVOKE ALL`）。執行時先完整備份並驗證筆數後，才將舊 `leaderboard` 內的 `priori-record`/`priori-roster` 遷移清理，並於 `leaderboard` 加上 `chk_leaderboard_no_priori` 約束永久禁止未來寫入。前端 [`prioriStorage.js`](src/features/priori/prioriStorage.js) 與 [`prioriSecurity.js`](src/features/priori/prioriSecurity.js) 徹底停止對公開 `leaderboard` 讀寫，亦完全移除先前曝光於 Git 的加鹽 SHA-256 雜湊。
      - **學生同機免密・換機 4 碼 Token 隔離 (`42501`)**：依 Mark 確認之輕量 UX，首次綁定某座號時設定「4 碼換機小密碼」，該台 iPad 之後永遠免輸密碼自動續登；僅換用新平板／手機時要求輸入 4 碼小密碼驗證並簽發 30 天專屬 Token（`psess_*`），`priori_student_get_records` / `priori_student_upsert_record` 強制驗證 `p_token` 與目標 `p_student_key` 相符（跨座號讀寫即拋 `42501`；誤試 5 次鎖定 15 分鐘；教師後台提供 `重設換機鎖` 僅清綁定不動成績）。
      - **教師 `bcrypt` 輪替＋班級／名冊權限隔離**：移除舊 `sha256-salted` 與預設雜湊帳號，強制由管理者於 SQL 執行前替換 `__REPLACE_WITH_ADMIN_NEW_PASSWORD__` 以 PostgreSQL `pgcrypto` `bcrypt` 初始化密碼；`priori_teacher_list_records`、`priori_teacher_get_roster`（`priori_school_roster_v1` 僅限 `*` 全校權限）與 `priori_teacher_save_roster` 均於伺服器端檢核 `allowed_classes`（越權班級拋 `42501`）。
      - **實測與權限稽核腳本**：更新 [`scripts/verify_priori_supabase_rls.mjs`](scripts/verify_priori_supabase_rls.mjs) 支援 7 表直連阻斷、舊公開列零殘留、`chk_leaderboard_no_priori` 阻擋測試、舊曝光密碼拒絕驗證，以及可選參數 `PRIORI_TEST_STUDENT_ISOLATION=1`、`PRIORI_TEACHER_PASSWORD` 與 `PRIORI_CLASS_TEACHER_PASSWORD` 跨生／跨班隔離實測。
    - **113 年度三～六年級國／英／數全 12 卷入庫與官方答案校正（2026-11-15，全館累計 25 卷 / 625 題）**：
      - **資產與音檔管線 (`scripts/build_priori_113_g3_6_assets.mjs`)**：依 K-12EA 113 年三～六年級空白試卷、紅字官方答案卷與官方原音 MP3（含僅無 `ans/` 前綴之三年級答案卷亦精準核對），切製產出 **405 張 WebP**（`public/assets/priori/113/{math,chi,eng}-g{3..6}/`，其中三英 29 張、四／五英各 47 張、六英 44 張、三數 33 張、四數 35 張、五數 31 張、六數 28 張、三國 27 張、四國 27 張、五國 29 張、六國 28 張）與 **55 段官方英聽 96kbps Mono MP3**（`public/audio/priori/113/eng-g3/q01..q25.mp3` 25 段＋`eng-g{4,5,6}/q01..q10.mp3` 30 段，含完整題號與 3 遍原音，且經實際聽驗音色與題號無誤）。
      - **全 12 卷 Canonical 資料模組＋錯鍵校準機制**：完成 [`priori113MathG3.js`](src/data/priori/priori113MathG3.js)–[`G6.js`](src/data/priori/priori113MathG6.js)、[`priori113ChineseG3.js`](src/data/priori/priori113ChineseG3.js)–[`G6.js`](src/data/priori/priori113ChineseG6.js)、[`priori113EnglishG3.js`](src/data/priori/priori113EnglishG3.js)–[`G6.js`](src/data/priori/priori113EnglishG6.js) 並於 [`src/data/priori/index.js`](src/data/priori/index.js) 註冊發布，並依 GPT 逐題抽檢修正 **113 五英 Q9 正解 `(1)` (`answer: 0`)** 與 **113 六英 Q23 正解 `(2)` (`answer: 1`)** 及對應解析／契約測試；[`prioriDrill.js`](src/features/priori/prioriDrill.js) 新增 `reconcilePrioriPaperRecordWithPaper`，載入本機或雲端舊紀錄時自動依最新試題正解重算 `score`、`firstScore`、`wrongIds` 與 `streaks`（保留既有作答與連對紀錄）。
    - **Supabase 安全遷移 v3.1 → v4（方案 A 簡化版＋完整防回歸實測）**：
      - **1. 精確 9 參數簽名＋真實 PostgreSQL CI 執行**：[`supabase_priori_security.sql`](supabase_priori_security.sql) 以 `DROP FUNCTION IF EXISTS` 清理舊版 6 碼啟用碼 RPC，確保 `priori_student_upsert_record`（9 參數含 6 個 `TEXT`）與新版 `priori_student_login_seat(TEXT, TEXT, TEXT)`、`priori_teacher_set_student_pin(TEXT, TEXT, TEXT)`、`priori_teacher_set_class_pins(TEXT, TEXT, TEXT, TEXT, BOOLEAN)` 的 `REVOKE/GRANT` 完全對齊；[`scripts/test_priori_sql_pg.mjs`](scripts/test_priori_sql_pg.mjs) 以 `@electric-sql/pglite`＋`pgcrypto` 完整由頭到尾執行並重複驗證冪等性，納入 [`.github/workflows/canonical-ci.yml`](.github/workflows/canonical-ci.yml)。
      - **2. 方案 A（移除 6 碼啟用碼，保留學生 4 碼自設＋教師自訂／批次 4 碼重設）**：學生登入尚無紀錄之空白座號時，無須教師先發 6 碼啟用碼，可直接於 iPad 自設 **4 碼換機密碼** 並綁定該裝置（原機永久免密、僅換機需 4 碼）；若該座號已有舊雲端作答紀錄但尚未設密碼，仍回傳 `needs_teacher_pin` 強制先由教師設定初始 4 碼，杜絕匿名搶佔既有成績。教師與管理者於 [`PrioriTeacherDashboard.jsx`](src/features/priori/PrioriTeacherDashboard.jsx) 可直接自訂任意 4 碼替單一學生（`設 4 碼`／`改設 4 碼`）或批次（`批次設 4 碼密碼`，支援目前班級／全校所有班級、及是否覆蓋已有密碼者）統一重設，保留全部作答並即時撤銷舊裝置工作階段；登出／切換教師帳號時以 `sessionEpochRef` 清零狀態與進行中請求。
      - **3. 無個資 `priori_student_directory` 強制伺服器班級鎖定與嚴格只讀稽核**：DB 種子化全校 `SCHOOL_CLASS_HEADCOUNTS` 座號目錄，`priori_student_upsert_record` 與 `priori_teacher_list_records` 一律由伺服器端名冊鎖死 `grade`／`class_num`／`seat`（送出偽造年班立即拋 `42501`）；[`scripts/verify_priori_supabase_rls.mjs`](scripts/verify_priori_supabase_rls.mjs) 預設模式改為 100% 嚴格只讀（`teacherPw`/`classTeacherPw` 亦鎖於 `ALLOW_TEST_DB_WRITES` 下，零 `POST` 寫表、零登入／重設／密碼探測）。
      - **4. 鎖表原子遷移與 `leaderboard` 隔離封鎖**：[`supabase_priori_security.sql`](supabase_priori_security.sql) Step 3 先 `LOCK TABLE public.leaderboard IN SHARE ROW EXCLUSIVE MODE`、套用 `leaderboard` 4 條 RLS 排除政策並加上 `chk_leaderboard_no_priori ... NOT VALID`，分別獨立選取「最新作答」與「最早有效初測」，核對分數雙重吻合後僅刪除 `id = ANY(v_verified_source_ids)` 並 `VALIDATE CONSTRAINT chk_leaderboard_no_priori`。升級至 v4 時，已建好之 `admin` bcrypt 密碼與既有 `priori_records` 皆原封保留不覆蓋。
  - **驗證與 CI 追蹤 (`491486d` / 最新自動化全綠)**：[`scripts/test_priori_sql_pg.mjs`](scripts/test_priori_sql_pg.mjs)、7 項 PRIORI 契約測試（[`test_priori_111_g3_6_contract.mjs`](scripts/test_priori_111_g3_6_contract.mjs) 至 [`115`](scripts/test_priori_115_math_g3_contract.mjs) 與 [`drill`](scripts/test_priori_drill_contract.mjs)）、[`scripts/screen_priori_content.mjs`](scripts/screen_priori_content.mjs)（`--strict` 內容防劇透／缺圖／音檔／A3 檢查與 `--spot-check` 抽樣）、[`scripts/verify_priori_e2e.mjs`](scripts/verify_priori_e2e.mjs)（Tests A–L）、`npm run lint`（`0 errors`）、`npm run build` 與 6 階段 `scripts/smoke_test.mjs` 全部通過；`491486d` 雲端跨平台 CI ([Run 44432400098](https://github.com/u8640012026/wutaivocab/actions/runs/44432400098)) 與 Cloudflare 部署 ([Run 44432400030](https://github.com/u8640012026/wutaivocab/actions/runs/44432400030)) 全數 `completed / success`（目前狀態：**系統與自動化檢核通過，111 年英語題組圖音逐題核對及實體 iPad／紙本列印驗收持續進行中**）。
    - **111 年度三～六年級國／英／數全 12 卷入庫與標準化 Skill 建立（2026-11-18～19，全館累計 49 卷 / 1,225 題）**：
      - **新年度作業標準 Skill**：已建立 [`.agents/skills/priori-exam-pipeline/SKILL.md`](.agents/skills/priori-exam-pipeline/SKILL.md)，將「素材盤點 → Chrome DirectWrite 切圖與 MP3 切音 → 三層資料與無劇透規範 → `screen_priori_content.mjs --strict --spot-check` 全檢 → 全站 E2E／CI 全綠交接」固化為標準流程，後續接手 110～108 年度直接依此 Skill 執行即可。
      - **資產與音檔管線 (`scripts/build_priori_111_g3_6_assets.mjs`)**：依 `PRIORI/歷屆篩選測驗/111` 原卷、紅字官方答案卷與英聽 MP3（含 `111 年 05 月` 官方 PDF 雙軌 `renderPdfPagesWithChrome` 轉圖切題），產出 **407 張 WebP**（`public/assets/priori/111/{math,chi,eng}-g{3..6}/`，其中 `math-g3/q15_fig.webp` 為極細純線條長方形框 `288x212 / 370 bytes` 已於契約與管線明列幾何例外）、**51 段官方英聽 96kbps Mono MP3**（`eng-g3/q01..q21.mp3` 共 21 段 ＋ `eng-g{4,5,6}/q01..q10.mp3` 共 30 段），並同步複製 **24 份 A3 原卷與解答 PDF** 至 `public/assets/priori/original/111-*-{student,answer}.pdf`，同時於 [`PrioriModals.jsx`](src/features/priori/PrioriModals.jsx) 將 `hasOriginal` 擴充包含 `111`。
      - **111 三英題型實卷結構與全 12 卷模組**：完成 [`priori111MathG3.js`](src/data/priori/priori111MathG3.js)–[`G6.js`](src/data/priori/priori111MathG6.js)、[`priori111ChineseG3.js`](src/data/priori/priori111ChineseG3.js)–[`G6.js`](src/data/priori/priori111ChineseG6.js)、[`priori111EnglishG3.js`](src/data/priori/priori111EnglishG3.js)–[`G6.js`](src/data/priori/priori111EnglishG6.js) 並於 [`src/data/priori/index.js`](src/data/priori/index.js) 註冊發布。特別依 111 年三年級英語實卷差異落實：`Q1–Q9` 字母大小寫聽寫 (`alphabet-pair` + MP3)、`Q10–Q13` 字母三選一聽辨 (+ MP3)、`Q14–Q16` 聽辨句子配三圖 (+ MP3)、`Q17–Q21` 語音 O/X 聽辨 (+ MP3)、`Q22–Q25` 字母大小寫認讀配對（無 MP3），共 21 段音檔；全 12 卷皆通過 [`scripts/test_priori_111_g3_6_contract.mjs`](scripts/test_priori_111_g3_6_contract.mjs) 與 CI 接入。
    - **110 年度三～六年級國／英／數全 12 卷入庫與自動化契約／防劇透檢核（2026-11-19，全館累計 61 卷 / 1,525 題）**：
      - **資產與音檔管線 (`scripts/build_priori_110_g3_6_assets.mjs`)**：依 `PRIORI/110篩選測驗` 原卷、答案卷與英聽 MP3 透過 `renderPdfPagesWithChrome` 轉圖切題，產出 **405 張 WebP**（`public/assets/priori/110/{math,chi,eng}-g{3..6}/`，其中 `math-g3/q22_fig.webp` 為極細純線條長方形框 `339x213 / 330 bytes` 已於契約與管線明列幾何例外）、**51 段官方英聽 96kbps Mono MP3**（`eng-g3/q01..q21.mp3` 共 21 段 ＋ `eng-g{4,5,6}/q01..q10.mp3` 共 30 段，含 `0.1s` fade-in/out），並同步複製 **24 份 A3 原卷與解答 PDF** 至 `public/assets/priori/original/110-*-{student,answer}.pdf`，同時於 [`PrioriModals.jsx`](src/features/priori/PrioriModals.jsx) 將 `hasOriginal` 擴充包含 `110`。
      - **110 三英實卷與全 12 卷模組**：完成 [`priori110MathG3.js`](src/data/priori/priori110MathG3.js)–[`G6.js`](src/data/priori/priori110MathG6.js)、[`priori110ChineseG3.js`](src/data/priori/priori110ChineseG3.js)–[`G6.js`](src/data/priori/priori110ChineseG6.js)、[`priori110EnglishG3.js`](src/data/priori/priori110EnglishG3.js)–[`G6.js`](src/data/priori/priori110EnglishG6.js) 並於 [`src/data/priori/index.js`](src/data/priori/index.js) 註冊發布。110 三英與 111 同為 `Q1–Q9` 大小寫聽寫 (`alphabet-pair`)、`Q10–Q13` 字母三選一、`Q14–Q16` 聽辨常用語配三圖、`Q17–Q21` 語音 O/X、`Q22–Q25` 大小寫紙筆認讀配對（無 MP3）；後續並依 [`docs/PRIORI_QA_PROGRESS.md`](docs/PRIORI_QA_PROGRESS.md) 完成 110 全年段 95 張 `_fig` 附圖及 300 題底端條碼擴大目視覆核，除 `b935f76` 修正之五數 Q3／五英 Q25 外，再以 `VERIFIED_QUESTION_FIGURES`／`VERIFIED_QUESTION_CROPS` + `_v2.webp` 防快取修正 7 題（三數 Q15、四數 Q18、五數 Q7／Q16、六數 Q11／Q14、三英 Q15）；全 12 卷通過 [`scripts/test_priori_110_g3_6_contract.mjs`](scripts/test_priori_110_g3_6_contract.mjs)、`screen_priori_content.mjs --strict --spot-check 110` 與 CI 接入（尚待 51 段音檔逐段聽核、全 300 題逐題人工核對原卷及實體 iPad／列印驗收）。
- **下一步建議（Stage 3 — 正式庫升級 v4 與擴充 108–109）**：Mark 已於 Supabase 執行 v3.1 完成唯一 1 筆舊紀錄 (`score: 92`) 安全搬移與清空 `leaderboard`；接著僅需在 Supabase SQL Editor 貼上執行最新 [`supabase_priori_security.sql`](supabase_priori_security.sql) 即可升級至 v4（原管理員密碼與 `priori_records` 資料皆完整保留），完成後再以 `node scripts/verify_priori_supabase_rls.mjs` 做只讀稽核即可；後續 **109～108 年度新對話框** 可直接啟用 `priori-exam-pipeline` Skill 依 `PRIORI/{109,108}篩選測驗` 建置。

---

## 八、 3D 霧臺小鎮 (`?view=town-3d`) 室內空間進度與交接備忘（2026-12-06 更新）

1. **已完成室內空間（5/9）**：
   - **霧臺國小 (`wutai_school_indoor`)**、**學生溫馨的家 (`wutai_home_indoor`)**、**雲豹書局 (`wutai_bookstore_indoor`)**、**黑熊超市 (`wutai_supermarket_indoor`)**、**山豬影城 (`wutai_cinema_indoor`)**。
   - **雪梨歌劇院 (`sydney_opera`)** 外部港灣場景已上線，寫實 3D 世界名勝擴充暫緩（未來若重啟改採「2.5D 斜俯視大圖 ＋ 隱形碰撞區」方案）。
2. **黑熊超市 (`wutaiSupermarketIndoor.js` / `supermarketBuilders3D.js`) 實作規格**：
   - **空間分區**：`22m × 22m` 空間以 `z = 5.2` 透明玻璃隔間牆劃分為「南側外區公共緩衝大廳（`z > 5.2`：顧客服務中心＋藍色制服專員、休息圓桌椅、無限取用推車停放區、南大門出口）」與「北側賣場內區（`z < 5.2`：12 個月自動換季特惠展示區＋月份預覽選單、零食／日用品走道、生鮮蔬果、乳品冷藏／冰淇淋冷凍櫃、烘焙坊、結帳收銀台與 🐻 黑熊店長）」。
   - **單向感應自動門**：右側顧客入口僅從外區靠近開啟；左側結帳出口僅從賣場內區走出開啟（外區不可反方向進入）。
   - **無限取用購物推車**：停放區 2 台展示推車常駐顯示；取車後 `cartMesh` 同步於人物前方 `0.90m` 並計入前方碰撞體積，走出超市大門自動歸零消失不帶入小鎮。
   - **專屬鏡頭與手機 HUD**：超市與影城預設鏡頭 `camDistance = 8.8`（最大 `14.5`）；手機版 (`< 640px`) 右上角已收進 `⚙️` 向下垂直清單；雲豹書局右下角 NPC 按鈕已改為動態讀取 `p.cfg.nameZh`。
3. **山豬影城 (`wutaiCinemaIndoor.js` / `cinemaBuilders3D.js`) 實作規格**：
   - **雙區紅地毯空間 (`20m × 22m`)**：南側明亮奢華售票廳（`z > 3.0`，含海報燈箱、售票與爆米花櫃台＋🐗山豬店長）與北側微暗放映內廳（`z < 3.0`，含 3 排階梯式左右各 4 席共 24 張紅絨座椅＋正前方大銀幕）。
   - **免費選片領票 ＋ 手持爆米花**：點售票台或山豬店長開啟 `UNIT_VIDEO_LIBRARY` 免費片單彈窗，選片即免費領票並自動附贈爆米花（另有獨立「我要領取爆米花」鈕；當天首次領取加 `+2` 探索積分，共用 `wutai_cinema_popcorn_${studentId}_${todayStr}`）。未領票走進 `z = 3.0` 驗票口會微彈回外廳並提示購票；走出影城大門後電影票根與手上爆米花自動消失。
   - **入座全黑放映模式與階梯地形**：內廳採階梯式向下（`0 → -0.45 → -0.90`）搭配 `getGroundY` 與 `smoothGroundY` 讓人物腳底永遠貼地不穿模；入座紅絨椅即暫停 BGM 並進入全黑 `YouTubeClipPlayer` 放映畫面；播畢或點擊「🧍 站起來」立刻恢復微暗影廳走動。鬼抓人期間可自由進出外廳售票廳，但驗票口會無聲阻擋進入內廳（且停用店長、路人與座椅互動）。
4. **3D 室內開發必查契約（避免黑屏／無反應地雷）**：
   - [`World3DCanvas.jsx`](src/games/world3d/World3DCanvas.jsx)：任何新增給 Three.js 動畫迴圈或事件讀取的 React props，**必須同步寫入 `propsRef.current` 物件**，且使用 `replace_file_content` 時嚴禁對同一檔案平行呼叫。
   - 每個 `indoor` builder 回傳的 `principal` 若為固定櫃台 NPC，**必須提供 `mesh` 群組與 `stationary: true`**，並提供 `seats`、`exitMat`（`userData.actionType = 'exit_indoor'`）與頂部 `PointLight`（天花板保持單面不擋第三人稱鏡頭）。
5. **待開發室內空間（4 棟）**：
   - `clinic`（水鹿診所）、`station`（霧臺客運站）、`plaza`（百步蛇集會所）、`park`（山豬公園）。
6. **待辦高 CP 值功能備忘**：
   - 頂部學生膠囊整合 **每日推薦遊戲 (`🎯 0/5`)**：不新增頂列按鈕、不設齒輪，點選直接跳過設定開打指定單人遊戲（依年級配範圍），完成即給 10 金幣。

