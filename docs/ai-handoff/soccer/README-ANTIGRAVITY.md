# 霧臺足球世界盃 — Antigravity 部署交接（乾淨無預覽版，2026-12-26）

這是**唯一正式交接版**。舊包 `soccer-worldcup-2026-12-24.zip` 與 Space 試玩版含大廳驗收預覽鈕與預覽網址參數，**不要拿舊包部署、不要用舊包判斷正式行為**。本包已移除：大廳四顆預覽鈕（決賽 intro／頒獎／落敗／骰子）、決賽 intro 裝置切換與模擬戰績膠囊、預覽函式與模擬戰績資料、網址參數 `?intro=`／`?champion=`／`?dice=`／`?defeat=` 入口。正式流程（決賽 intro、頒獎、落敗結算、擲骰）全部保留，只是不再有捷徑入口，必須打到該階段才看得到。

## 部署方式（照此做，不要重寫）

1. 把 `public/games/soccer/` 整個目錄原樣放進 WutaiVocab repo 的 `public/games/soccer/`（`index.html` + `assets/` 同目錄，588 個資產檔一個都不能少、不能改名）。
2. React 端只做 IframeGameShell 外殼：iframe 指向 `/games/soccer/index.html`，全屏（學生橫向 iPad 為主要情境），不要把遊戲邏輯改寫成 React 元件。
3. 題庫與排行榜由外殼接 Bridge v1.0（規格見 `SPEC.md`）。遊戲端已照規格送收訊息並用假外殼驗證過；外殼照規格接即可，不要叫遊戲端改介面。
4. 部署後照 `VALIDATION.md` 逐項複驗，特別是 iframe 內 Bridge 訊息、資產 404、橫向 iPad 版面。

## 包內容

- `public/games/soccer/index.html` — 遊戲本體（單檔，含全部邏輯、CSS、WebAudio 音效合成、國旗程式繪製、道具圖示 SVG）
- `public/games/soccer/assets/` — 588 檔：人物影格、背景、決賽列隊圖 8 張、捧盃圖、5 首 BGM
- `SPEC.md` — 玩法、Bridge v1.0 介面、題庫格式、排行榜欄位
- `ASSETS.md` — 資產清單、BGM 授權、音效合成說明
- `VALIDATION.md` — 本次驗證結果與部署後複驗清單、未驗事項
- `MANIFEST.sha256` — 全包檔案雜湊，解壓後可核對完整性

## 注意

- `index.html` 需經 http(s) 載入，勿用 `file://` 測 Bridge 與資產。
- 測試參數 `?fast=1`（加速流程）與 `?seed=數字`（固定隨機）保留給驗收用，學生正常入口不要帶參數；`window.__soccer` 是測試掛鉤，畫面上看不到。
- 世界盃進度存 `localStorage` key `wutaiSoccerCup`（同源 iframe 內）。
- 不要用 FIFA 名稱／logo／大力神盃造型；獎盃為自創山形盃，國旗程式自畫。
