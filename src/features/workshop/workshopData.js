/**
 * 零程式全自動建站工作坊：中英雙語簡報資料與 A4 檢核表定義
 * Bilingual (zh-TW / en) data for the Zero-Code AI Full-Auto Web Workshop.
 */

export const WORKSHOP_UI_TEXT = {
  'zh-TW': {
    deckTitle: '零程式全自動建站工作坊',
    deckSubtitle: 'GitHub × Supabase × Cloudflare Pages × Antigravity / Codex',
    modeSlides: '互動簡報',
    modeChecklist: 'A4 實作檢核表',
    printA4: '列印 / 存 A4 PDF',
    clearSaved: '清空已填紀錄',
    prevSlide: '上一頁',
    nextSlide: '下一頁',
    slideCounter: '第 {current} / {total} 頁',
    backHome: '回學習宇宙',
    toggleLang: 'EN',
    keyboardHint: '可用鍵盤 ← → 換頁',
    copyBtn: '一鍵複製啟動咒語',
    copiedBtn: '已複製到剪貼簿！',
    vaultTitle: '我的金鑰與網址暫存匣（自動同步至第 7 頁與 A4 檢核表）',
    vaultNote: '僅暫存於你自己的瀏覽器本機（localStorage），不會上傳伺服器。',
    fieldGitUrl: 'GitHub 倉庫網址（.git 結尾）',
    fieldGitName: 'Git 作者英文名',
    fieldGitEmail: 'GitHub 註冊信箱',
    fieldSupaUrl: 'Supabase Project URL',
    fieldSupaKey: 'Supabase Anon Public Key',
    fieldPagesUrl: 'Cloudflare Pages 公開網址',
    checklistProgress: '已完成 {done} / {total} 項',
    checklistTitle: '學員隨堂實作 A4 檢核表與金鑰紀錄單',
    checklistLead:
      '請嚴格按照編號順序從上往下操作，每完成一格就打勾，並將取得的網址與金鑰填入對應欄位。全部完成後交給 Antigravity（Turbo 全自動模式）或 Codex，即可全自動完工！',
    printBlankHint: '提示：列印時若欄位為空，會自動印出底線方便紙本手寫；若已輸入資料，會直接印出你的紀錄。',
  },
  en: {
    deckTitle: 'Zero-Code AI Auto-Build Workshop',
    deckSubtitle: 'GitHub × Supabase × Cloudflare Pages × Antigravity / Codex',
    modeSlides: 'Interactive Slides',
    modeChecklist: 'A4 Checklist',
    printA4: 'Print / Save A4 PDF',
    clearSaved: 'Clear Saved Data',
    prevSlide: 'Prev',
    nextSlide: 'Next',
    slideCounter: 'Slide {current} / {total}',
    backHome: 'Back to Portal',
    toggleLang: '繁中',
    keyboardHint: 'Use ← → keys to navigate',
    copyBtn: 'Copy Launch Prompt',
    copiedBtn: 'Copied to Clipboard!',
    vaultTitle: 'My Keys & URLs Vault (Auto-syncs to Slide 7 & A4 Checklist)',
    vaultNote: 'Stored only in your browser localStorage. Never uploaded anywhere.',
    fieldGitUrl: 'GitHub Repo URL (ends with .git)',
    fieldGitName: 'Git Author Name (English)',
    fieldGitEmail: 'GitHub Registered Email',
    fieldSupaUrl: 'Supabase Project URL',
    fieldSupaKey: 'Supabase Anon Public Key',
    fieldPagesUrl: 'Cloudflare Pages Public URL',
    checklistProgress: '{done} / {total} Completed',
    checklistTitle: 'Hands-On A4 Workshop Checklist & Key Sheet',
    checklistLead:
      'Follow steps 1 to 12 in order. Check off each box and record your URLs/keys. Once done, hand the prompt to Antigravity (Turbo Mode) or Codex to build and deploy automatically!',
    printBlankHint: 'Tip: Empty fields print as clean write-in lines for paper handouts; filled fields print your saved values.',
  },
};

export const SLIDES_META = [
  { id: 'concept', shortZh: '1. 核心觀念', shortEn: '1. Concept', badge: 'OVERVIEW' },
  { id: 'prep', shortZh: '2. 行前準備', shortEn: '2. Prep', badge: 'SETUP' },
  { id: 'github', shortZh: '3. GitHub 倉庫', shortEn: '3. GitHub', badge: 'STEP 1' },
  { id: 'supabase', shortZh: '4. Supabase 金鑰', shortEn: '4. Supabase', badge: 'STEP 2' },
  { id: 'cloudflare', shortZh: '5. Cloudflare 發布', shortEn: '5. Cloudflare', badge: 'STEP 3' },
  { id: 'antigravity', shortZh: '6. 開啟 Turbo', shortEn: '6. Turbo Mode', badge: 'STEP 4' },
  { id: 'prompt', shortZh: '7. 啟動咒語', shortEn: '7. Launch Prompt', badge: 'LAUNCH' },
  { id: 'loop', shortZh: '8. 日常開發循環', shortEn: '8. Daily Loop', badge: 'WORKFLOW' },
  { id: 'rescue', shortZh: '9. 救命三招與安全', shortEn: '9. Rescue & Safety', badge: 'RULES' },
];

export const FOUR_TOOLS = [
  {
    id: 'github',
    step: '1',
    name: 'GitHub',
    url: 'https://github.com',
    roleZh: '雲端程式碼保險箱',
    roleEn: 'Cloud Code Vault',
    descZh: '存放 AI 寫好的所有網頁檔案，每次修改都有歷史備份，改壞一秒還原。',
    descEn: 'Stores all AI-written files with full version history. Instant rollback if anything breaks.',
    costZh: '免費',
    costEn: 'Free',
    color: 'slate',
  },
  {
    id: 'supabase',
    step: '2',
    name: 'Supabase',
    url: 'https://supabase.com',
    roleZh: '雲端智慧資料庫',
    roleEn: 'Cloud Smart Database',
    descZh: '儲存題庫、玩家分數、排行榜、會員登入狀態與即時連線資料。',
    descEn: 'Stores quizzes, scores, leaderboards, user auth, and realtime data.',
    costZh: '免費額度極高',
    costEn: 'Generous Free Tier',
    color: 'emerald',
  },
  {
    id: 'cloudflare',
    step: '3',
    name: 'Cloudflare Pages',
    url: 'https://dash.cloudflare.com',
    roleZh: '24 小時免費公開店面',
    roleEn: '24/7 Free Public Storefront',
    descZh: '自動偵測 GitHub 最新程式碼並編譯成公開網址，免信用卡、不限流量。',
    descEn: 'Auto-builds from GitHub into a public URL. No credit card, unlimited bandwidth.',
    costZh: '免費（免信用卡）',
    costEn: 'Free (No Card)',
    color: 'amber',
  },
  {
    id: 'antigravity',
    step: '4',
    name: 'Antigravity / Codex',
    url: '',
    roleZh: '全自動 AI 工程師團隊',
    roleEn: 'Full-Auto AI Engineer',
    descZh: '聽懂你的白話文指令，開啟 Turbo 全自動寫程式、測網頁、推送上線。',
    descEn: 'Follows plain-language prompts in Turbo mode to code, test, and push to GitHub.',
    costZh: '依個人方案',
    costEn: 'Per Plan',
    color: 'indigo',
  },
];

export const CHECKLIST_PHASES = [
  {
    phaseZh: '第一階段：電腦軟體與雲端帳號準備',
    phaseEn: 'Phase 1: Local Software & Cloud Accounts',
    items: [
      {
        id: 'c1',
        num: '1',
        platformZh: '電腦必裝 3 套軟體',
        platformEn: '3 Required Local Tools',
        actionZh: '下載並安裝 Node.js (LTS)、Git、Antigravity（或 Codex CLI），安裝過程全部按 Next 到底。',
        actionEn: 'Install Node.js (LTS), Git, and Antigravity (or Codex). Click Next through defaults.',
        outputLabelZh: '確認皆已安裝完成',
        outputLabelEn: 'All 3 installed',
        fieldKey: null,
      },
      {
        id: 'c2',
        num: '2',
        platformZh: '三大雲端帳號註冊',
        platformEn: '3 Cloud Accounts',
        actionZh: '用同一個 Google 帳號依序註冊 GitHub → Supabase（選 Continue with GitHub）→ Cloudflare（免綁卡）。',
        actionEn: 'Sign up with the same Google account: GitHub → Supabase (Continue with GitHub) → Cloudflare.',
        outputLabelZh: '三個平台皆可正常登入',
        outputLabelEn: 'All 3 accounts active',
        fieldKey: null,
      },
    ],
  },
  {
    phaseZh: '第二階段：取得三大關鍵資料（填寫於下方）',
    phaseEn: 'Phase 2: Collect the 3 Essential Keys & URLs',
    items: [
      {
        id: 'c3',
        num: '3',
        platformZh: 'GitHub（右上角 + → New repository）',
        platformEn: 'GitHub (Top-right + → New repository)',
        actionZh: '輸入全英文小寫專案名（如 my-first-web），【不要勾選】Add a README file，按 Create repository。',
        actionEn: 'Enter lowercase English name (e.g. my-first-web), DO NOT check Add a README, click Create.',
        outputLabelZh: 'GitHub 倉庫網址（.git 結尾）',
        outputLabelEn: 'GitHub Repo URL (.git)',
        fieldKey: 'gitUrl',
      },
      {
        id: 'c4',
        num: '4',
        platformZh: 'Supabase（New Project → 地區選 Tokyo）',
        platformEn: 'Supabase (New Project → Region: Tokyo)',
        actionZh: '建好後點左下角齒輪 Project Settings → Data API（或 API）→ 複製 Project URL。',
        actionEn: 'Go to Project Settings (gear) → Data API (or API) → Copy Project URL.',
        outputLabelZh: 'Supabase Project URL',
        outputLabelEn: 'Supabase Project URL',
        fieldKey: 'supaUrl',
      },
      {
        id: 'c5',
        num: '5',
        platformZh: 'Supabase（同位置 → API Keys）',
        platformEn: 'Supabase (Same menu → API Keys)',
        actionZh: '找到 anon public 欄位並複製長金鑰（絕對不可複製 service_role）。',
        actionEn: 'Copy the anon public key (NEVER copy or expose service_role).',
        outputLabelZh: 'Supabase Anon Public Key',
        outputLabelEn: 'Supabase Anon Public Key',
        fieldKey: 'supaKey',
      },
      {
        id: 'c6',
        num: '6',
        platformZh: 'Supabase（Authentication → Providers → Email）',
        platformEn: 'Supabase (Authentication → Providers → Email)',
        actionZh: '將 Confirm email 開關關閉（變灰色）並按 Save，避免測試註冊卡關。',
        actionEn: 'Turn OFF Confirm email (gray) and click Save to avoid signup blocks.',
        outputLabelZh: '已關閉並儲存',
        outputLabelEn: 'Disabled & saved',
        fieldKey: null,
      },
    ],
  },
  {
    phaseZh: '第三階段：綁定 Cloudflare Pages 全自動發布',
    phaseEn: 'Phase 3: Bind Cloudflare Pages Auto-Deploy',
    items: [
      {
        id: 'c7',
        num: '7',
        platformZh: 'Cloudflare（Workers & Pages → Create）',
        platformEn: 'Cloudflare (Workers & Pages → Create)',
        actionZh: '務必切換到【Pages】分頁（不要留在 Workers）→ Connect to Git → 選步驟 3 的倉庫。',
        actionEn: 'Switch to the [Pages] tab (NOT Workers) → Connect to Git → select Step 3 repo.',
        outputLabelZh: '已授權並連結倉庫',
        outputLabelEn: 'Repo connected',
        fieldKey: null,
      },
      {
        id: 'c8',
        num: '8',
        platformZh: 'Cloudflare 建置設定與環境變數',
        platformEn: 'Cloudflare Build & Env Variables',
        actionZh: 'Framework preset 選 Vite；展開 Environment variables 新增 VITE_SUPABASE_URL 與 VITE_SUPABASE_ANON_KEY，按 Save and Deploy（首次空白屬正常）。',
        actionEn: 'Framework preset: Vite; add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY; click Save and Deploy.',
        outputLabelZh: '兩組環境變數已設定',
        outputLabelEn: '2 env vars configured',
        fieldKey: null,
      },
      {
        id: 'c9',
        num: '9',
        platformZh: 'Cloudflare 專案畫面上方網址',
        platformEn: 'Cloudflare Project Top URL',
        actionZh: '記下系統配發給你的公開網站網址（格式為 https://xxxx.pages.dev）。',
        actionEn: 'Record your public website URL (format: https://xxxx.pages.dev).',
        outputLabelZh: '我的公開網站網址',
        outputLabelEn: 'My Public Website URL',
        fieldKey: 'pagesUrl',
      },
    ],
  },
  {
    phaseZh: '第四階段：啟動 Antigravity / Codex 全自動建站',
    phaseEn: 'Phase 4: Launch Antigravity / Codex Full-Auto Build',
    items: [
      {
        id: 'c10',
        num: '10',
        platformZh: '開啟工作區與 Turbo 全自動模式',
        platformEn: 'Open Folder & Enable Turbo Mode',
        actionZh: '桌面建全英文資料夾 my-first-web 並用 Antigravity 開啟；Settings → Agent → 終端機執行權限設為 Turbo（自動執行免逐次確認）。',
        actionEn: 'Create Desktop/my-first-web, open in Antigravity, set Terminal Execution Policy to Turbo.',
        outputLabelZh: 'Turbo 模式已開啟',
        outputLabelEn: 'Turbo mode active',
        fieldKey: null,
      },
      {
        id: 'c11',
        num: '11',
        platformZh: '貼上第 7 頁「啟動咒語」',
        platformEn: 'Paste Slide 7 Launch Prompt',
        actionZh: '將填好步驟 3、4、5 資料的「一鍵建置提示詞」貼入 Antigravity（或 Codex）送出執行。',
        actionEn: 'Copy the auto-filled prompt from Slide 7 and send it to Antigravity (or Codex).',
        outputLabelZh: 'AI 已開始自動建置',
        outputLabelEn: 'AI building project',
        fieldKey: null,
      },
      {
        id: 'c12',
        num: '12',
        platformZh: '首次 GitHub 授權與網站驗收',
        platformEn: 'First GitHub Auth & Live Verification',
        actionZh: '跳出 GitHub 視窗時點 Sign in with your browser 完成一次授權；推送完成 1 分鐘後打開步驟 9 網址看到「資料庫連線成功」即完工！',
        actionEn: 'Click Sign in with your browser on popup; wait 1 min after push and open Step 9 URL to verify!',
        outputLabelZh: '公開網站已上線且資料庫連線成功',
        outputLabelEn: 'Live site & DB verified',
        fieldKey: null,
      },
    ],
  },
];

export function buildLaunchPrompt(vault, lang = 'zh-TW') {
  const gitUrl = vault.gitUrl?.trim() || '[貼上你的 https://github.com/帳號/專案名.git]';
  const gitName = vault.gitName?.trim() || '[你的英文名字]';
  const gitEmail = vault.gitEmail?.trim() || '[你註冊 GitHub 的信箱]';
  const supaUrl = vault.supaUrl?.trim() || '[貼上你的 https://xxxx.supabase.co]';
  const supaKey = vault.supaKey?.trim() || '[貼上你的 eyJ... 長金鑰]';

  if (lang === 'en') {
    return `I have zero coding experience. Please act as my full-stack engineer in Turbo full-auto mode to build this website from scratch, handling all file creation, package installation, testing, and Git push:

[My Accounts & Keys]
1. GitHub Repo URL: ${gitUrl}
2. Git Author Name & Email (set in local git config): Name = ${gitName}, Email = ${gitEmail}
3. Supabase Project URL: ${supaUrl}
4. Supabase Anon Public Key: ${supaKey}

[Please Complete These Steps in Order]
1. Initialize project: Set up React + Vite + Tailwind CSS and install @supabase/supabase-js.
2. Security setup: Create a .env file in the root directory with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, and verify .env is in .gitignore (never push keys to GitHub).
3. Modular architecture: Separate pages, components, and Supabase client (e.g. src/lib/supabaseClient.js) into clean modules for future expansion.
4. Build homepage & DB check: Design a clean interactive homepage displaying a live "Supabase Connection Status Test" to confirm frontend-to-database communication.
5. Build & deploy: Run npm run build to ensure zero errors, then initialize Git and push (git push -u origin main) to my GitHub repository.`;
  }

  return `我完全不會寫程式，請擔任我的全端工程師，在 Turbo 全自動模式下幫我從零建置這個網站，並全權處理所有檔案建立、套件安裝、測試與 Git 推送：

【我的連線與帳號資訊】
1. GitHub 倉庫網址：${gitUrl}
2. Git 作者名稱與信箱（請幫我設定到本機 git config）：名稱填 ${gitName}，信箱填 ${gitEmail}
3. Supabase Project URL：${supaUrl}
4. Supabase Anon Public Key：${supaKey}

【請依序幫我完成以下建置工作】
1. 初始化專案：使用 React + Vite + Tailwind CSS 建立網站架構，並安裝 @supabase/supabase-js。
2. 資安設定：在根目錄建立 .env 檔案，寫入 VITE_SUPABASE_URL 與 VITE_SUPABASE_ANON_KEY，並確認 .env 已加入 .gitignore（絕對不可把金鑰上傳到 GitHub）。
3. 模組化架構：將頁面、元件、Supabase 連線設定拆分成獨立檔案（例如 src/lib/supabaseClient.js），方便未來擴充新功能而不互相干擾。
4. 建立首頁與連線檢測：設計一個質感簡潔的互動首頁，並在畫面上顯示「Supabase 資料庫連線狀態測試」，確認前端能正常與資料庫溝通。
5. 自動建置與發布：執行 npm run build 確認無任何錯誤後，將所有程式碼初始化並推送（git push -u origin main）到我的 GitHub 倉庫。`;
}
