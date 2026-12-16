# 城堡戰爭 Bridge v1.0 外殼整合完成回報（2026-12-16 Antigravity）

- **原型放置**：`public/games/castle-war/index.html`（原樣採用 `castle-war-bridge-package.zip` 內單檔，玩法與美術零改動）。
- **共用外殼**：`src/components/common/IframeGameShell.jsx`，負責：
  - 監聽 `WUTAI_GAME_READY` 並傳送 `WUTAI_INIT`（帶入 `nickname`、`isNight`、`lang`、`gradeBand`、`book`、`practiceOnly` 與 50 題 `questions`）。
  - 題庫由 `src/games/castle-war/castleQuestionEngine.js` 依年級分流產生（低年級 `choose`、中年級 `choose + spellCheck`、高年級 `choose + spellCheck + cloze`）。
  - 監聽 `WUTAI_REQUEST_QUESTIONS` 動態補題、`WUTAI_THEME_CHANGE` / `WUTAI_LANG_CHANGE` 即時同步、`WUTAI_EXIT_GAME` 返回大廳，以及 `WUTAI_GAME_COMPLETE` 彈出 `HonorSubmissionCard` 處理金幣／排行榜／八星秘典／今日冒險任務／錯題複習與訪客 `999999` 隔離。
- **驗證**：已更新 `scripts/smoke_test.mjs` 驗證 `?view=castle-war` 在 G1 / G4 / G6 年級下之 iframe 載入與題庫注入，並通過 `npm run lint`、`npm run build` 與 6 階段全自動測試。
