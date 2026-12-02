import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Copy,
  Check,
  Printer,
  ExternalLink,
  ShieldAlert,
  Sparkles,
  Database,
  Globe,
  GitBranch,
  Bot,
  Sun,
  Moon,
  Languages,
  ClipboardList,
  Presentation,
  RotateCcw,
  Terminal,
  KeyRound,
  AlertTriangle,
} from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import {
  WORKSHOP_UI_TEXT,
  SLIDES_META,
  FOUR_TOOLS,
  CHECKLIST_PHASES,
  buildLaunchPrompt,
} from './workshopData';

const VAULT_STORAGE_KEY = 'wutai_workshop_vault_v1';
const CHECKS_STORAGE_KEY = 'wutai_workshop_checks_v1';

const EMPTY_VAULT = {
  gitUrl: '',
  gitName: '',
  gitEmail: '',
  supaUrl: '',
  supaKey: '',
  pagesUrl: '',
};

export function AiWorkshopDeck({ onBack }) {
  const { lang, setLang } = useI18n();
  const { isDark, toggleTheme } = useTheme();
  const isEn = lang === 'en';
  const ui = WORKSHOP_UI_TEXT[isEn ? 'en' : 'zh-TW'];

  const [viewMode, setViewMode] = useState('slides'); // 'slides' | 'checklist'
  const [slideIdx, setSlideIdx] = useState(0);
  const [activeToolId, setActiveToolId] = useState('github');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const [vault, setVault] = useState(() => {
    try {
      const saved = localStorage.getItem(VAULT_STORAGE_KEY);
      return saved ? { ...EMPTY_VAULT, ...JSON.parse(saved) } : EMPTY_VAULT;
    } catch {
      return EMPTY_VAULT;
    }
  });

  const [checks, setChecks] = useState(() => {
    try {
      const saved = localStorage.getItem(CHECKS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vault));
    } catch {
      // ignore storage quota errors
    }
  }, [vault]);

  useEffect(() => {
    try {
      localStorage.setItem(CHECKS_STORAGE_KEY, JSON.stringify(checks));
    } catch {
      // ignore storage quota errors
    }
  }, [checks]);

  // Keyboard navigation in slides mode (skip when typing inside inputs)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (viewMode !== 'slides') return;
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (e.key === 'ArrowRight') {
        setSlideIdx((prev) => Math.min(SLIDES_META.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setSlideIdx((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode]);

  const totalCheckItems = useMemo(
    () => CHECKLIST_PHASES.reduce((acc, p) => acc + p.items.length, 0),
    []
  );
  const doneCheckItems = useMemo(
    () =>
      CHECKLIST_PHASES.reduce(
        (acc, p) => acc + p.items.filter((item) => Boolean(checks[item.id])).length,
        0
      ),
    [checks]
  );

  const launchPrompt = useMemo(
    () => buildLaunchPrompt(vault, isEn ? 'en' : 'zh-TW'),
    [vault, isEn]
  );

  const updateVault = (key, value) => {
    setVault((prev) => ({ ...prev, [key]: value }));
  };

  const toggleCheck = (id) => {
    setChecks((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleClearSaved = () => {
    setVault(EMPTY_VAULT);
    setChecks({});
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(launchPrompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2200);
    } catch {
      // fallback: ignore if clipboard blocked
    }
  };

  const handlePrintA4 = () => {
    setViewMode('checklist');
    setTimeout(() => {
      window.print();
    }, 120);
  };

  const toolIcon = (id) => {
    if (id === 'github') return <GitBranch className="w-5 h-5" />;
    if (id === 'supabase') return <Database className="w-5 h-5" />;
    if (id === 'cloudflare') return <Globe className="w-5 h-5" />;
    return <Bot className="w-5 h-5" />;
  };

  const renderVaultInput = (fieldKey, label, placeholder, isSecretLike = false) => (
    <div className="space-y-1">
      <label className="block text-xs font-black text-slate-600 dark:text-slate-300">
        {label}
      </label>
      <input
        type="text"
        value={vault[fieldKey] || ''}
        onChange={(e) => updateVault(fieldKey, e.target.value)}
        placeholder={placeholder}
        spellCheck={false}
        className={`w-full px-3 py-2 rounded-xl border text-xs sm:text-sm font-mono bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
          isSecretLike ? 'truncate' : ''
        }`}
      />
    </div>
  );

  const renderSlideContent = () => {
    const slideId = SLIDES_META[slideIdx]?.id;

    if (slideId === 'concept') {
      const selectedTool = FOUR_TOOLS.find((t) => t.id === activeToolId) || FOUR_TOOLS[0];
      return (
        <div className="space-y-5">
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-sky-500/10 to-indigo-500/10 border border-emerald-500/20 dark:border-emerald-400/20">
            <div className="text-xs font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1">
              {isEn ? 'Core Mindset' : '核心心法'}
            </div>
            <h2 className="text-xl sm:text-2xl font-heading font-black text-slate-800 dark:text-slate-100">
              {isEn
                ? 'You are the Director. AI is your Full-Stack Engineering Team.'
                : '你當「總導演」，AI 當「全端工程師」'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
              {isEn
                ? 'Zero HTML, React, or SQL knowledge needed. Your only job is registering 3 free cloud accounts and handing the keys to Antigravity (Turbo Mode) or Codex.'
                : '完全不需要懂 HTML、React 或資料庫語法。你的工作只有兩件：申請好三個免費雲端帳號、把鑰匙交給 Antigravity（開啟 Turbo 全自動模式）或 Codex，之後寫程式、除錯、建資料庫與上線全部自動完成。'}
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {FOUR_TOOLS.map((tool) => {
              const active = tool.id === activeToolId;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setActiveToolId(tool.id)}
                  className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    active
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 shadow-md scale-[1.01]'
                      : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                      {toolIcon(tool.id)}
                    </span>
                    <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                      {isEn ? tool.costEn : tool.costZh}
                    </span>
                  </div>
                  <div className="font-black text-sm text-slate-800 dark:text-slate-100">
                    {tool.step}. {tool.name}
                  </div>
                  <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {isEn ? tool.roleEn : tool.roleZh}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-black text-slate-400">
                {isEn ? 'CLICKED ROLE DETAIL' : '點選上方卡片查看分工細節'}
              </div>
              <div className="text-base font-black text-slate-800 dark:text-slate-100 mt-0.5">
                {selectedTool.name} — {isEn ? selectedTool.roleEn : selectedTool.roleZh}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                {isEn ? selectedTool.descEn : selectedTool.descZh}
              </p>
            </div>
            {selectedTool.url && (
              <a
                href={selectedTool.url}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 dark:bg-slate-700 text-white text-xs font-black hover:bg-slate-700"
              >
                {selectedTool.url.replace('https://', '')}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      );
    }

    if (slideId === 'prep') {
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="text-xs font-black text-sky-600 dark:text-sky-400 uppercase tracking-wider">
              {isEn ? 'Part A · 3 Cloud Accounts (~5 mins)' : '一、帳號註冊順序（建議全程用同一個 Google 帳號）'}
            </div>
            <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
              <li className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700">
                <div className="font-black">1. GitHub (`github.com`)</div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isEn
                    ? 'Click top-right Sign up and verify with your email.'
                    : '點右上角 Sign up，用常用信箱完成註冊與驗證。'}
                </p>
              </li>
              <li className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700">
                <div className="font-black">2. Supabase (`supabase.com`)</div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isEn
                    ? 'Click Start your project → Continue with GitHub for 1-click login.'
                    : '點 Start your project → 直接選 Continue with GitHub 一鍵連動登入。'}
                </p>
              </li>
              <li className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700">
                <div className="font-black">3. Cloudflare (`dash.cloudflare.com`)</div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isEn
                    ? 'Click Sign up. Hosting with Pages does NOT require a credit card.'
                    : '點 Sign up 註冊免費帳號（使用 Pages 託管網頁不需要綁定信用卡）。'}
                </p>
              </li>
            </ol>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="text-xs font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              {isEn ? 'Part B · 3 Free Local Tools (Click Next to finish)' : '二、電腦必裝 3 套免費軟體（安裝過程全按 Next 到底）'}
            </div>
            <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
              <li className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700">
                <div className="font-black">1. Node.js (LTS 版) — `nodejs.org`</div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isEn
                    ? 'Web runtime engine so AI can build and preview locally.'
                    : '網頁執行引擎，沒有它 AI 無法在你的電腦測試與打包網頁。'}
                </p>
              </li>
              <li className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700">
                <div className="font-black">2. Git — `git-scm.com`</div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isEn
                    ? 'Version transfer tool allowing AI to push code to GitHub.'
                    : '檔案傳送工具，讓 Antigravity / Codex 能自動把程式推上 GitHub。'}
                </p>
              </li>
              <li className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700">
                <div className="font-black">3. Antigravity（或 Codex）</div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isEn
                    ? 'Download, install, and sign in to your AI coding assistant.'
                    : '下載安裝並登入帳號，準備開啟全自動工程師模式。'}
                </p>
              </li>
            </ul>
          </div>
        </div>
      );
    }

    if (slideId === 'github') {
      return (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-3 p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="text-xs font-black text-slate-400">STEP 1 · GITHUB</div>
            <h3 className="text-lg font-black text-slate-800 dark:text-slate-100">
              {isEn ? 'Create an Empty Cloud Repository' : '建立雲端程式碼倉庫（務必保持空倉庫）'}
            </h3>
            <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-200 list-decimal list-inside">
              <li>
                {isEn
                  ? 'Log in to github.com → click top-right [+] → New repository.'
                  : '登入 github.com，點擊畫面右上角「+」號 → 點選 New repository。'}
              </li>
              <li>
                {isEn
                  ? 'Repository name: lowercase English + hyphens only (e.g. my-first-web).'
                  : 'Repository name：輸入全英文小寫專案名（不可有中文或空格，例如 my-first-web）。'}
              </li>
              <li>
                {isEn
                  ? 'Choose Public or Private (both work with Cloudflare Pages).'
                  : '選 Public（公開）或 Private（私密）皆可，Cloudflare 都能正常讀取。'}
              </li>
              <li className="text-rose-600 dark:text-rose-400 font-bold">
                {isEn
                  ? 'CRITICAL: Do NOT check "Add a README file" (avoid first-push conflict).'
                  : '重要防呆：下方的 Add a README file「不要打勾」！保持全空避免首次推送衝突。'}
              </li>
              <li>
                {isEn
                  ? 'Click green Create repository → copy the HTTPS URL in Quick setup.'
                  : '點擊綠色按鈕 Create repository → 複製 Quick setup 藍色方框裡的 .git 網址。'}
              </li>
            </ol>
          </div>

          <div className="lg:col-span-2 p-4 sm:p-5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3">
            <div className="flex items-center gap-2 text-xs font-black text-emerald-700 dark:text-emerald-300">
              <KeyRound className="w-4 h-4" />
              {ui.vaultTitle}
            </div>
            {renderVaultInput('gitUrl', ui.fieldGitUrl, 'https://github.com/yourname/my-first-web.git')}
            {renderVaultInput('gitName', ui.fieldGitName, 'Mark Lin')}
            {renderVaultInput('gitEmail', ui.fieldGitEmail, 'you@gmail.com')}
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{ui.vaultNote}</p>
          </div>
        </div>
      );
    }

    if (slideId === 'supabase') {
      return (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-3 p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="text-xs font-black text-emerald-600 dark:text-emerald-400">STEP 2 · SUPABASE</div>
            <h3 className="text-lg font-black text-slate-800 dark:text-slate-100">
              {isEn ? 'Create Database & Grab 2 Public Keys' : '建立資料庫、取得兩把金鑰並關閉信箱驗證'}
            </h3>
            <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-200 list-decimal list-inside">
              <li>
                {isEn
                  ? 'Click New Project → set Name → generate Database Password → Region: Tokyo or Singapore → Create.'
                  : '點 New Project → 填英文名稱 → Generate a password 備存 → Region 必選 Tokyo 或 Singapore → 等待約 1~2 分鐘建立。'}
              </li>
              <li>
                {isEn
                  ? 'Left bottom gear [Project Settings] → [Data API] (or API) → copy Project URL.'
                  : '點左下角齒輪 Project Settings → Data API（或 API）→ 複製 Project URL。'}
              </li>
              <li>
                {isEn
                  ? 'Go to [API Keys] → copy the "anon public" key.'
                  : '再點左側 API Keys → 找到「anon public」區塊並複製長金鑰。'}
              </li>
              <li>
                {isEn
                  ? 'Left menu [Authentication] → [Providers] → [Email] → turn OFF "Confirm email" → Save.'
                  : '順手防卡關：左側 Authentication → Providers → Email → 將 Confirm email 關閉（變灰色）→ Save。'}
              </li>
            </ol>
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300 font-bold">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {isEn
                  ? 'SECURITY RULE: NEVER copy or paste the "service_role" key into frontend code or public chats!'
                  : '安全鐵律：旁邊的 service_role 是最高權限萬能鑰匙，絕對不可複製、不可交給前端網頁！'}
              </span>
            </div>
          </div>

          <div className="lg:col-span-2 p-4 sm:p-5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3">
            <div className="flex items-center gap-2 text-xs font-black text-emerald-700 dark:text-emerald-300">
              <KeyRound className="w-4 h-4" />
              {ui.vaultTitle}
            </div>
            {renderVaultInput('supaUrl', ui.fieldSupaUrl, 'https://abcdefgh.supabase.co')}
            {renderVaultInput('supaKey', ui.fieldSupaKey, 'eyJhbGciOiJIUzI1NiIsInR5cCI6...', true)}
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{ui.vaultNote}</p>
          </div>
        </div>
      );
    }

    if (slideId === 'cloudflare') {
      return (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-3 p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="text-xs font-black text-amber-600 dark:text-amber-400">STEP 3 · CLOUDFLARE PAGES</div>
            <h3 className="text-lg font-black text-slate-800 dark:text-slate-100">
              {isEn ? 'Connect GitHub for Auto-Deploy on Save' : '綁定「存檔即上線」全自動流水線'}
            </h3>
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start gap-2 text-xs font-bold text-amber-800 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {isEn
                  ? 'Most common mistake: Workers & Pages → Create defaults to Workers. You MUST switch to the [Pages] tab → Connect to Git!'
                  : '新手最常點錯：進到 Workers & Pages → Create 預設停在 Workers，務必切換到旁邊的【Pages】分頁 → 再點 Connect to Git！'}
              </span>
            </div>
            <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-200 list-decimal list-inside">
              <li>
                {isEn
                  ? 'Authorize GitHub and select your repo → Begin setup.'
                  : '點 Connect GitHub 授權登入 → 選擇第 3 頁建立的倉庫 → Begin setup。'}
              </li>
              <li>
                {isEn
                  ? 'Production branch: main | Framework preset: Vite (auto-fills npm run build & dist).'
                  : 'Production branch 確認 main；Framework preset 下拉選擇「Vite」（會自動帶出 npm run build 與 dist）。'}
              </li>
              <li>
                {isEn
                  ? 'Expand Environment variables (advanced) and add 2 variables: VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY.'
                  : '展開 Environment variables (advanced)，按 Add variable 新增兩組變數：VITE_SUPABASE_URL 與 VITE_SUPABASE_ANON_KEY（貼上第 4 頁金鑰）。'}
              </li>
              <li>
                {isEn
                  ? 'Click Save and Deploy. (First deploy fails/blank because repo is empty — totally normal!)'
                  : '點擊 Save and Deploy。（此時因倉庫還是空的，第一次顯示失敗或空白屬正常現象！）'}
              </li>
            </ol>
          </div>

          <div className="lg:col-span-2 p-4 sm:p-5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 space-y-3">
            <div className="flex items-center gap-2 text-xs font-black text-amber-700 dark:text-amber-300">
              <Globe className="w-4 h-4" />
              {isEn ? 'Record Your Public Site URL' : '記下你的公開網站網址'}
            </div>
            {renderVaultInput('pagesUrl', ui.fieldPagesUrl, 'https://my-first-web.pages.dev')}
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {isEn
                ? 'Look at the top of your Cloudflare Pages project dashboard to find your *.pages.dev URL.'
                : '在 Cloudflare 專案畫面上方即可看到系統配發的網址，之後每次 AI 推送 GitHub，約 1 分鐘就會自動更新到這個網址！'}
            </p>
          </div>
        </div>
      );
    }

    if (slideId === 'antigravity') {
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="text-xs font-black text-indigo-600 dark:text-indigo-400">STEP 4A · WORKSPACE</div>
            <h3 className="text-lg font-black text-slate-800 dark:text-slate-100">
              {isEn ? 'Create an All-English Folder' : '建立全英文工作資料夾'}
            </h3>
            <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200 list-decimal list-inside">
              <li>
                {isEn
                  ? 'Right-click Desktop → New Folder → name it my-first-web (NO Chinese characters or spaces).'
                  : '在電腦桌面按右鍵 → 新增資料夾，取名全英文 my-first-web（路徑不可有中文，避免工具報錯）。'}
              </li>
              <li>
                {isEn
                  ? 'Open Antigravity (or Codex workspace) → File → Open Folder → pick Desktop/my-first-web.'
                  : '打開 Antigravity → 左上角 File → Open Folder → 選取桌面的 my-first-web。'}
              </li>
            </ol>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 space-y-3">
            <div className="text-xs font-black text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
              <Terminal className="w-4 h-4" />
              STEP 4B · TURBO FULL-AUTO MODE
            </div>
            <h3 className="text-lg font-black text-slate-800 dark:text-slate-100">
              {isEn ? 'Turn On Turbo Mode (Zero Constant Prompts)' : '開啟「Turbo 全自動模式」免一直按同意'}
            </h3>
            <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-200 list-decimal list-inside">
              <li>
                {isEn
                  ? 'Click top-right Settings (gear) → Agent → Terminal Execution Policy.'
                  : '點擊 Antigravity 右上角齒輪 Settings → Agent → Terminal Execution Policy（終端機執行權限）。'}
              </li>
              <li>
                {isEn
                  ? 'Switch from Ask/Request Review to Turbo (or Always Proceed / Full-Auto in Codex).'
                  : '將預設的 Ask 改為「Turbo」（若用 Codex 則選 Full-Auto / Always Proceed），AI 就會一路自動建檔、裝套件、測試到底。'}
              </li>
              <li>
                {isEn
                  ? 'First git push pops up GitHub login once: click green "Sign in with your browser" — automatic forever after!'
                  : '唯一一次手動：首次執行 git push 會彈出 GitHub 視窗，點綠色 Sign in with your browser 完成一次授權，以後永久全自動推送。'}
              </li>
            </ol>
          </div>
        </div>
      );
    }

    if (slideId === 'prompt') {
      return (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {renderVaultInput('gitUrl', ui.fieldGitUrl, 'https://github.com/.../my-first-web.git')}
            {renderVaultInput('gitName', ui.fieldGitName, 'Mark Lin')}
            {renderVaultInput('gitEmail', ui.fieldGitEmail, 'you@gmail.com')}
            {renderVaultInput('supaUrl', ui.fieldSupaUrl, 'https://xxxx.supabase.co')}
            {renderVaultInput('supaKey', ui.fieldSupaKey, 'eyJhbGci...', true)}
          </div>

          <div className="rounded-2xl border border-emerald-500/30 bg-slate-900 text-slate-100 overflow-hidden shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-800 border-b border-slate-700">
              <div className="flex items-center gap-2 text-xs font-black text-emerald-400">
                <Sparkles className="w-4 h-4" />
                {isEn
                  ? 'Ready-to-Paste Launch Prompt (Auto-populated from Vault)'
                  : '啟動咒語（已自動帶入你剛填好的資料，直接複製貼給 Antigravity / Codex）'}
              </div>
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black transition-all cursor-pointer"
              >
                {copiedPrompt ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedPrompt ? ui.copiedBtn : ui.copyBtn}
              </button>
            </div>
            <pre className="p-4 text-xs sm:text-sm font-mono whitespace-pre-wrap leading-relaxed max-h-[340px] overflow-y-auto text-slate-200">
              {launchPrompt}
            </pre>
          </div>
        </div>
      );
    }

    if (slideId === 'loop') {
      return (
        <div className="space-y-4">
          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="text-xs font-black text-emerald-600 dark:text-emerald-400">
              {isEn ? 'DATABASE TABLES WITHOUT CODING' : '一、免學資料庫介面：直接讓 AI 寫 SQL 貼上執行'}
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {isEn
                ? 'Tell Antigravity: "Write the SQL to create a leaderboard table with public RLS policies." Copy the SQL → Supabase left menu [SQL Editor] → [New query] → Paste → click green [Run]. Seeing "Success" means done!'
                : '需要存資料（題庫、排行榜）時，直接對 Antigravity 說：「請幫我寫出建立排行榜資料表與公開讀寫權限（RLS）的 SQL 語法」。複製它給你的 SQL → 打開 Supabase 左側「SQL Editor」→「New query」→ 貼上 → 按右下角綠色「Run」，出現 Success 即完成建表！'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              {
                num: '1',
                titleZh: '用白話文提需求',
                titleEn: '1. Ask in Plain Language',
                descZh: '「幫我加一個四選一單字測驗關卡，答對加 10 分並存入 Supabase 排行榜。」',
                descEn: '"Add a 4-choice vocab quiz; +10 pts per correct answer saved to Supabase."',
              },
              {
                num: '2',
                titleZh: '本機點開預覽實測',
                titleEn: '2. Preview Locally',
                descZh: 'AI 會自動啟動本機網址（如 http://localhost:5173），打開瀏覽器實際玩玩看。',
                descEn: 'AI launches http://localhost:5173 so you can test the feature live.',
              },
              {
                num: '3',
                titleZh: '一句話全自動上線',
                titleEn: '3. One-Sentence Deploy',
                descZh: '「測試沒問題，請幫我存檔並推送到 GitHub！」等約 1 分鐘重整 Cloudflare 網址即更新。',
                descEn: '"Looks great, push to GitHub!" Wait ~1 min and refresh your pages.dev URL.',
              },
            ].map((step) => (
              <div
                key={step.num}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700"
              >
                <div className="inline-flex w-7 h-7 rounded-full bg-emerald-500 text-white font-black text-xs items-center justify-center mb-2">
                  {step.num}
                </div>
                <div className="font-black text-sm text-slate-800 dark:text-slate-100">
                  {isEn ? step.titleEn : step.titleZh}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                  {isEn ? step.descEn : step.descZh}
                </p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // slideId === 'rescue'
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2">
          <div className="text-xs font-black text-amber-700 dark:text-amber-300">
            {isEn ? 'RESCUE #1' : '救命第一招：紅字報錯免緊張'}
          </div>
          <h4 className="font-black text-slate-800 dark:text-slate-100">
            {isEn ? 'Copy Red Error or Screenshot to AI' : '截圖或全選紅字直接貼給 AI'}
          </h4>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {isEn
              ? 'No need to read English error logs. Paste the screenshot or text and say: "Fix this error and push to GitHub."'
              : '完全不必看懂英文錯誤訊息，全選貼給 Antigravity 說：「出現這個錯誤，請幫我找出原因並修復後推送到 GitHub。」'}
          </p>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-2">
          <div className="text-xs font-black text-sky-700 dark:text-sky-300">
            {isEn ? 'RESCUE #2' : '救命第二招：一秒時光倒流'}
          </div>
          <h4 className="font-black text-slate-800 dark:text-slate-100">
            {isEn ? 'Instant Rollback via GitHub History' : '改壞了就叫 AI 還原上個版本'}
          </h4>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {isEn
              ? 'Every working version is safe in GitHub. Say: "Revert to the last working GitHub commit."'
              : '每個正常版本都備份在 GitHub！直接說：「剛剛改壞了，請幫我把程式碼還原到上一個正常運作的 GitHub 版本。」'}
          </p>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-2">
          <div className="text-xs font-black text-rose-700 dark:text-rose-300">
            {isEn ? 'GOLDEN SAFETY RULES' : '安全鐵律（務必遵守）'}
          </div>
          <ul className="text-xs text-slate-700 dark:text-slate-200 space-y-1.5 list-disc list-inside leading-relaxed">
            <li>
              {isEn
                ? 'Only ever use the "anon public" key in frontend .env — NEVER "service_role".'
                : '只給 anon public 金鑰，絕對不把 service_role 放進前端程式或公開對話。'}
            </li>
            <li>
              {isEn
                ? 'Keep all folder & repo names lowercase English + hyphens (-).'
                : '所有本機資料夾與 GitHub 倉庫名稱一律全小寫英文與減號 (-)，避開 90% 環境錯誤。'}
            </li>
          </ul>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors">
      {/* Print-specific A4 stylesheet */}
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 10mm 12mm; }
          body { background: #ffffff !important; color: #0f172a !important; }
          .no-print { display: none !important; }
          .print-sheet {
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
            background: #ffffff !important;
            color: #0f172a !important;
          }
          .print-break-inside-avoid { break-inside: avoid; }
        }
      `}</style>

      {/* Top Navigation Bar (hidden on print) */}
      <header className="no-print sticky top-0 z-30 backdrop-blur-md bg-white/85 dark:bg-slate-900/85 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-black cursor-pointer shrink-0"
                title={ui.backHome}
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">{ui.backHome}</span>
              </button>
            )}
            <div className="truncate">
              <h1 className="text-sm sm:text-base font-heading font-black truncate">
                {ui.deckTitle}
              </h1>
              <p className="hidden sm:block text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
                {ui.deckSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Mode Switcher */}
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setViewMode('slides')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  viewMode === 'slides'
                    ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Presentation className="w-3.5 h-3.5" />
                <span>{ui.modeSlides}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('checklist')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  viewMode === 'checklist'
                    ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" />
                <span>{ui.modeChecklist}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handlePrintA4}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black cursor-pointer"
              title={ui.printA4}
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{ui.printA4}</span>
            </button>

            <button
              type="button"
              onClick={() => setLang(isEn ? 'zh-TW' : 'en')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-black cursor-pointer"
              title="Switch Language"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{ui.toggleLang}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              title="Toggle Theme"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
        {viewMode === 'slides' ? (
          <div className="space-y-4">
            {/* Slide Jump Pills */}
            <div className="no-print flex items-center gap-1.5 overflow-x-auto pb-1">
              {SLIDES_META.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer border ${
                    idx === slideIdx
                      ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-emerald-300'
                  }`}
                >
                  {isEn ? s.shortEn : s.shortZh}
                </button>
              ))}
            </div>

            {/* Active Slide Card */}
            <div className="bg-white/95 dark:bg-slate-900/95 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl p-4 sm:p-7 min-h-[420px] flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className="text-[11px] font-black px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                    {SLIDES_META[slideIdx].badge}
                  </span>
                  <span className="text-xs font-bold text-slate-400">
                    {ui.slideCounter
                      .replace('{current}', String(slideIdx + 1))
                      .replace('{total}', String(SLIDES_META.length))}
                  </span>
                </div>
                {renderSlideContent()}
              </div>

              {/* Slide Footer Controls */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={slideIdx === 0}
                  onClick={() => setSlideIdx((p) => Math.max(0, p - 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-xs sm:text-sm font-black cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowLeft className="w-4 h-4" />
                  {ui.prevSlide}
                </button>

                <span className="hidden sm:inline text-xs font-bold text-slate-400">
                  {ui.keyboardHint}
                </span>

                {slideIdx < SLIDES_META.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setSlideIdx((p) => Math.min(SLIDES_META.length - 1, p + 1))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs sm:text-sm font-black cursor-pointer"
                  >
                    {ui.nextSlide}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setViewMode('checklist')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-xs sm:text-sm font-black cursor-pointer"
                  >
                    <ClipboardList className="w-4 h-4" />
                    {ui.modeChecklist}
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* A4 Checklist & Key Sheet View */
          <div className="print-sheet bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl p-5 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-heading font-black text-slate-900 dark:text-slate-100">
                  {ui.checklistTitle}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {ui.checklistLead}
                </p>
                <p className="no-print text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                  {ui.printBlankHint}
                </p>
              </div>
              <div className="no-print flex items-center gap-2 shrink-0">
                <span className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-black">
                  {ui.checklistProgress
                    .replace('{done}', String(doneCheckItems))
                    .replace('{total}', String(totalCheckItems))}
                </span>
                <button
                  type="button"
                  onClick={handleClearSaved}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950/40 text-slate-600 dark:text-slate-300 hover:text-rose-600 text-xs font-black cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{ui.clearSaved}</span>
                </button>
              </div>
            </div>

            <div className="space-y-5">
              {CHECKLIST_PHASES.map((phase) => (
                <section key={phase.phaseZh} className="print-break-inside-avoid space-y-2.5">
                  <h3 className="text-sm font-black px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100">
                    {isEn ? phase.phaseEn : phase.phaseZh}
                  </h3>
                  <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                    {phase.items.map((item) => {
                      const checked = Boolean(checks[item.id]);
                      const fieldVal = item.fieldKey ? vault[item.fieldKey] : '';
                      return (
                        <div
                          key={item.id}
                          className={`p-3 sm:p-3.5 flex items-start gap-3 transition-colors ${
                            checked ? 'bg-emerald-50/40 dark:bg-emerald-950/15' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleCheck(item.id)}
                            className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400 cursor-pointer"
                            aria-label={`Toggle step ${item.num}`}
                          >
                            {checked ? (
                              <CheckCircle2 className="w-5 h-5" />
                            ) : (
                              <Circle className="w-5 h-5 text-slate-400" />
                            )}
                          </button>

                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="font-black text-xs sm:text-sm text-slate-800 dark:text-slate-100">
                                {item.num}. {isEn ? item.platformEn : item.platformZh}
                              </span>
                              <span className="text-[11px] font-bold text-slate-400">
                                {isEn ? item.outputLabelEn : item.outputLabelZh}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                              {isEn ? item.actionEn : item.actionZh}
                            </p>

                            {item.fieldKey && (
                              <div className="pt-1">
                                <input
                                  type="text"
                                  value={fieldVal}
                                  onChange={(e) => updateVault(item.fieldKey, e.target.value)}
                                  placeholder="__________________________________________________"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default AiWorkshopDeck;
