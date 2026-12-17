# 《霧臺反曲弓射箭賽 / Archery Ranking》對接決策與下一階段規劃備忘

- **日期**：2026-12-17
- **來源確認**：Mark（產品負責人）＋ Muse 交接包（`muse/archery-ranking/archery-ranking-bridge-package/`，詳見同目錄 [`2026-12-17-claude-bridge-v1-archery-ranking.md`](2026-12-17-claude-bridge-v1-archery-ranking.md)）
- **狀態**：已拍板架構與玩法決策，待下一輪新對話執行對接與連線實作

---

## 一、 館別歸屬與模式區分（Mark 拍板）

1. **大廳館別更名**：原「極速反應」已正式更名為 **「競技殿堂 (`COMPETITIVE ARENA`)」**（`src/components/Lobby.jsx`、`src/components/LeaderboardView.jsx`，內部 `id: 'speed'` 不變以免影響既有機制）。
2. **雙入口配置**：
   - **競技殿堂（大廳直接入口）**：提供單人模式快速開戰——**個人排名賽（1P vs 7 AI）** 與 **單人團賽八強戰（1P＋2 AI 隊友 vs 7 支 AI 隊伍）**。無 2P 同機雙人對戰。
   - **多人連線館（`BattleGame.jsx`，固定房間 `1001` / `1002` / `1003`）**：
     - **左側 `1P vs 電腦`**：進入單人版（個人排名賽 1v7 AI ＋ 單人團賽八強戰）。
     - **右側 `多人連線（房間 1001–1003）`**：選擇反曲弓射箭時，區分兩種連線子模式（上限調整為 **6 格座位**）：
       1. **【射箭對戰（3v3 PvP）】**：2～6 位玩家分紅藍兩隊（`3v3`），空缺座位自動由 AI 射手補齊，直接進行對抗搶局（不走 8 強單敗樹狀賽）。
       2. **【射箭團賽八強戰（3P 合作 vs AI）】**：1～3 位玩家同隊（空缺由 AI 隊友補齊），聯手挑戰 8 強→4 強→冠軍戰單敗淘汰 AI 錦標賽。
   - *UI 清楚區分建議*：建立／加入房間介面以分頁或雙按鈕明確標示「⚔️ 3v3 玩家對戰 (PvP)」與「🏆 3人合作八強戰 (Co-op vs AI)」，並於座位表標記紅藍隊分組或同隊徽章。

---

## 二、 多人連線封包與效能評估（3 館 × 3v3 = 最多 18 人同時上線）

- **結論：安全無虞，不會封包超標**。
- **依據**：
  - 反曲弓射箭採「答題 → 瞄準放箭 → 報靶計分」節奏，每箭間隔約 10–25 秒，不需高頻同步滑鼠座標或持續位移封包。
  - 單人每箭僅需在關鍵節點廣播事件（選位準備、放箭結果／靶點座標／分數、回合切換與隊伍總分），平均整系統 3 房 × 6 人（18 人滿載）流量僅約 **1–2 則訊息/秒**，遠低於 WordArena / 隕石戰的高頻 sync，且在 Supabase Realtime 免費額度安全範圍內（現有 `FIXED_ARENAS` `1001`–`1003` 上限亦保護總房數）。
- **技術實作介面**：沿用 Muse 已預留的 `SHOOTER_SOURCES`（`'human' | 'ai' | 'net'`）與 `WUTAI_NET_SEND` / `WUTAI_NET_RECV` 規範；外殼 `IframeGameShell.jsx` 需擴充選用 prop（如 `onBridgeMessage` / `bridgeRef`）以雙向轉發 Supabase Broadcast 封包，不影響 `castle-war`。

---

## 三、 題庫題型定案（不新增口說／手寫／複雜聽力）

1. **維持與城堡戰爭一致的多題型題袋洗牌機制**：
   - Mark 確認：口說、聽力、手寫等較難即時判讀之測驗**暫不加入**，維持可精準自動判分的詞彙／拼字／句型測驗。
   - 可將 `src/games/castle-war/castleQuestionEngine.js` 的 10 題題袋洗牌引擎抽成共用模組（例如 `src/utils/bridgeQuestionEngine.js`），供城堡戰爭與反曲弓射箭共用：
     - **低年級 (`lower`)**：100% 單字互選（含自動發音）。
     - **中年級 (`middle`)**：70% 單字互選 ＋ 30% 相似干擾拼字辨識（`spellCheck`）。
     - **高年級 (`upper`)**：50% 單字互選 ＋ 30% 辨錯字 ＋ 20% 句子填空（`cloze`，由 `HERE_WE_GO_MCQ_BANK` 篩選無歧義題目）。
   - *細節對齊*：確認 `public/games/archery-ranking/index.html` 中題目選項與 `explain` / `spellCheck` / `cloze` 題幹顯示長度、字體大小與 Bridge v1.0 訊息（含 `gradeBand` 切換與 `replace: true`）是否與 `castle-war` 一致。

---

## 四、 下一階段新對話實作清單 (Checklist)

1. **素材與遊戲檔置入**：將本機 `muse/archery-ranking/archery-ranking-bridge-package/public/games/archery-ranking/` 之 `index.html` 與 20 張壓縮 WebP 圖檔（約 16 MB，全數為懶載入且不影響主站首屏）複製到 `public/games/archery-ranking/`。
2. **共用題庫引擎抽取與外殼建立**：
   - 抽取共用 `bridgeQuestionEngine.js`（城堡戰爭與反曲弓共用）。
   - 建立 `src/games/archery-ranking/ArcheryRankingGame.jsx`（接 `IframeGameShell.jsx`、年級與單字冊選擇、單人個人／單人團賽模式、`HonorSubmissionCard` 金幣＋排行榜＋八星秘典＋今日冒險任務＋訪客 `999999` 隔離）。
3. **全站入口與排行榜接入**：
   - `App.jsx` 註冊 `?view=archery-ranking`。
   - `Lobby.jsx` 加入競技殿堂（更新 `tag` 挑戰數與 i18n／Dark Mode／手機版適配）。
   - `LeaderboardView.jsx` 加入反曲弓排名榜單（個人賽／團賽成績軌道）。
   - `dailyAdventureHelper.js` 評估加入今日冒險支援與 `scripts/smoke_test.mjs` 補齊矩陣檢查。
4. **多人連線（`BattleGame.jsx` 擴充至 6 格座位）**：
   - 擴充 `IframeGameShell.jsx` 支援 `WUTAI_NET_SEND` / `WUTAI_NET_RECV` 轉發。
   - 支援房間 `1001`–`1003` 開啟 6 格座位與雙子模式（「3v3 玩家對戰 PvP」／「3P 合作團賽八強戰」），並於 `public/games/archery-ranking/index.html` 接通網路對手的 `SHOOTER_SOURCES` 同步。
5. **強制 6 階段驗證與雙人機台／手機測驗**：執行 `npm run lint` → `npm run build` → `node scripts/smoke_test.mjs` 全數通過後推上 `origin/main` 供線上驗收。
