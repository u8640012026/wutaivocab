# wutai-claw-do（雙爪夾娃娃機雲端房間服務）

單一全域 Cloudflare Durable Object，供全校老師從 `https://wutaivocab.pages.dev` 直接開房使用（老師免裝 Node、免開終端機、不受 AP 隔離限制）。

## 安全設計
- 全域單一實例 `global-claw-hub`，**同時最多 2 台**（超過回傳 `429 full`）。
- **閒置 4 分鐘提醒、5 分鐘自動清房**，無房間時自動停止計時器讓 DO 休眠。
- **開房／接管必經教師驗證**：支援主站簽發的 `teacherToken`（需主站提供 `/api/teacher-auth/verify`）或 Worker Secret `CLAW_TEACHER_PIN`（**嚴禁寫死於程式碼**）。

## 部署步驟
```powershell
cd workers/wutai-claw-do
npx wrangler login
npx wrangler secret put CLAW_TEACHER_PIN   # 設定一組教師專用開房碼
npx wrangler deploy
```

部署完成後，將取得的 Worker 網址（例如 `https://wutai-claw-do.u8640012026.workers.dev`）設為 Cloudflare Pages 環境變數：
- `VITE_CLAW_WORKER_URL=https://wutai-claw-do.u8640012026.workers.dev`

未設定 `VITE_CLAW_WORKER_URL` 時，前端仍維持同源 `/claw-api/...`，可繼續相容本機區網 `npm run claw:preview`。
