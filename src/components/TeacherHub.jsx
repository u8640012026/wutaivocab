import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { GlassCard } from './ui/GlassCard';
import { Button3D } from './ui/Button3D';
import {
  insertWordsBatch,
  deleteWordById,
  adminFetchLeaderboard,
  adminDeleteLeaderboardEntry,
  adminClearAbnormalScores,
  adminResetWeekScores,
  adminGetSystemStats,
  getWeekNumber,
  supabase,
  STUDENT_PROFILES_TABLE_SQL
} from '../services/supabase';
import {
  Lock, ArrowLeft, PlusCircle, Trash2, CheckCircle2, AlertCircle,
  FileSpreadsheet, Sparkles, Trophy, Swords, Shield, Activity,
  Megaphone, Download, RotateCw, Search, Calendar, Filter, Users,
  Database, Clock, AlertTriangle, FileCheck2, ZoomIn, Award, BarChart3,
  GraduationCap, Globe, Sun, Moon, BookOpen, Compass, Volume2, Copy, ExternalLink,
  Flame, MessageSquareText
} from 'lucide-react';
import { TeacherCommunityPromoPanel } from './TeacherCommunityPromoPanel';
import { useI18n } from '../context/I18nContext';
import { useTheme } from '../context/ThemeContext';
import { useStudent } from '../context/StudentContext';
import { speakEnglish } from '../services/audio';
import {
  resolveTownWorkerHttpUrl,
  verifyTeacherPasscode,
  getTeacherTier,
  hasTeacherTier,
  isSuperuserSession,
  getTeacherRpcToken,
  doesTeacherSchemaNeedSql,
  clearTeacherVerification
} from '../services/teacherAuthService';
import teacherAccountsSql from '../../supabase_teacher_accounts.sql?raw';
import {
  listTeacherAccountsForSuperuser,
  setTeacherAccountTier,
  setupSuperuserCredentials
} from '../services/teacherAccountService';
import {
  useTownSeason,
  SEASON_META,
  VALID_SEASON_OVERRIDES,
  CONCRETE_SEASONS
} from '../services/townSeasonService';
import { CLASS_QUEST_TEMPLATES } from '../games/world3d/classQuestsCatalog';
import { ClassQuestTreePicker } from '../games/world3d/ClassQuestTreePicker';
import { ExamAuditZone } from './exam/ExamAuditZone';
import { TeacherMasteryAnalytics } from './exam/TeacherMasteryAnalytics';
import { TeacherPromotionZone } from './TeacherPromotionZone';
import { PrioriTeacherDashboard } from '../features/priori/PrioriTeacherDashboard';
import { LocalRosterModal } from './LocalRosterModal';
import { getLocalRosterCount, subscribeLocalRoster } from '../utils/localRoster';

class ExamAuditErrorBoundary extends React.Component {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error, info) {
    console.error('ExamAuditZone error trapped:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-3xl border border-rose-200 dark:border-rose-900 shadow-xl m-4">
          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-rose-100 dark:bg-rose-950/60 flex items-center justify-center text-rose-600 text-2xl">
            ⚠️
          </div>
          <h3 className="text-lg font-black text-slate-800 dark:text-white mb-2">
            試題檢核區遇到載入小插曲
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto mb-4">
            系統已阻斷全域崩潰，未影響其他功能。請點擊下方按鈕重整檢核區。
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-md transition cursor-pointer"
          >
            🔄 重新載入試題檢核區
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const TEACHERS = ['Mario', 'Ibu', 'Vanessa', 'Mark', 'Official'];

const GAME_MODES = [
  { id: 'all', name: '全部模式' },
  { id: 'listening_lab', name: '🎧 雙語聽力特訓' },
  { id: 'speaking_lab', name: '🎙️ 雙語口說跟讀' },
  { id: 'quiz-choice', name: '中英字義速辨 (歷史 quiz-choice)' },
  { id: 'quiz-hard', name: '標準測驗進階 (歷史 quiz-hard)' },
  { id: 'zh-en', name: '標準測驗 (中選英 - 歷史)' },
  { id: 'en-zh', name: '標準測驗 (英選中 - 歷史)' },
  { id: 'quiz-listening', name: '🎧 英語聽力試煉 (quiz-listening)' },
  { id: 'handwriting', name: '✍️ 神筆筆順書寫 (handwriting)' },
  { id: 'sentence', name: '🧩 句型積木工坊 (sentence)' },
  { id: 'sentence-abc', name: '🐣 低年級字母序列 (sentence-abc)' },
  { id: 'spelling', name: '單字積木拼裝' },
  { id: 'meteor-zh-en', name: '隕石防衛戰 (中選英)' },
  { id: 'meteor-en-zh', name: '隕石防衛戰 (英選中)' },
  { id: 'meteor-abc', name: '大小寫字母防衛戰' },
  { id: 'snake-normal', name: '貪食蛇 (一般模式)' },
  { id: 'snake-survival', name: '貪食蛇 (生存模式)' },
  { id: 'memory-single', name: '記憶翻牌對決' },
  { id: 'escape', name: '🗝️ 神祕密室逃脫' },
  { id: 'spotter', name: '🦅 鷹眼神探找不同' },
  { id: 'maze-upper', name: '🧭 字母迷宮 (大寫)' },
  { id: 'maze-lower', name: '🧭 字母迷宮 (小寫)' },
  { id: 'maze-master', name: '🧭 字母迷宮 (進階)' },
  { id: 'mole-vocab', name: '🔨 單字打地鼠 (單字)' },
  { id: 'mole-abc', name: '🔨 單字打地鼠 (字母)' },
  { id: 'swipe-vocab', name: '⚡ 極速是非滑牌 (單字)' },
  { id: 'swipe-abc', name: '⚡ 極速是非滑牌 (字母)' },
  { id: 'hoops-vocab', name: '🏀 籃球神射手 (單字)' },
  { id: 'hoops-abc', name: '🏀 籃球神射手 (字母)' },
  { id: 'castle-vocab', name: '🏰 霧臺城堡戰爭 (單字)' },
  { id: 'castle-abc', name: '🏰 霧臺城堡戰爭 (字母)' },
  { id: 'archery-vocab', name: '🎯 反曲弓射箭賽 (單字)' },
  { id: 'archery-abc', name: '🎯 反曲弓射箭賽 (字母)' },
  { id: 'soccer-1p-vocab', name: '⚽ 足球 1P 進攻 (單字)' },
  { id: 'soccer-1p-abc', name: '⚽ 足球 1P 進攻 (字母)' },
  { id: 'soccer-cup-vocab', name: '🏆 足球世界盃 (單字)' },
  { id: 'soccer-cup-abc', name: '🏆 足球世界盃 (字母)' },
  { id: 'sunset-city', name: '🏎️ 3D 賽車 10題 (單字/克漏字)' },
  { id: 'sunset-city-abc', name: '🏎️ 3D 賽車 10題 (字母順序)' },
  { id: 'sunset-flight', name: '🚀 追日飛行 20題 (單字/克漏字)' },
  { id: 'sunset-flight-abc', name: '🚀 追日飛行 20題 (字母順序)' },
  { id: 'word-arena', name: '⚔️ 單字快打擂台' },
  { id: 'srpg-vocab', name: '🛡️ 霧臺守護戰棋 (單字)' },
  { id: 'srpg-abc', name: '🛡️ 霧臺守護戰棋 (字母)' },
  { id: 'wutai-quest-vocab', name: '🏘️ 霧臺小鎮任務 (單字)' },
  { id: 'wutai-quest-abc', name: '🏘️ 霧臺小鎮任務 (字母)' },
  { id: 'battle-wins', name: '連線對戰總勝場' }
];

const DOMAIN_CAPSULES = [
  { id: 'vocab', zh: '單字與排行', en: 'Vocab & Scores', icon: FileSpreadsheet, defaultTab: 'words', activeCls: 'bg-emerald-600 text-white shadow-emerald-600/30' },
  { id: 'exam', zh: '檢定與精熟', en: 'Assessment', icon: Award, defaultTab: 'mastery', activeCls: 'bg-sky-600 text-white shadow-sky-600/30' },
  { id: 'priori', zh: '學扶 PRIORI', en: 'PRIORI Remedial', icon: BookOpen, defaultTab: 'priori-panel', activeCls: 'bg-teal-600 text-white shadow-teal-600/30' },
  { id: 'town-3d', zh: '2D/3D 霧臺小鎮', en: '2D/3D Wutai Town', icon: Compass, defaultTab: 'town-3d-panel', activeCls: 'bg-amber-600 text-white shadow-amber-600/30' },
  { id: 'system', zh: '名冊與系統', en: 'Roster & System', icon: GraduationCap, defaultTab: 'promotion', activeCls: 'bg-violet-600 text-white shadow-violet-600/30' }
];

const resolveInitialSection = (initialSection) => {
  try {
    const sec = new URLSearchParams(window.location.search).get('section');
    if (sec && DOMAIN_CAPSULES.some((c) => c.id === sec)) return sec;
  } catch {}
  if (initialSection && DOMAIN_CAPSULES.some((c) => c.id === initialSection)) return initialSection;
  return 'vocab';
};

export const TeacherHub = ({
  onBack,
  onNavigate,
  initialSection = 'vocab',
  words = [],
  onRefreshWords,
  onOpenShowcase,
  onOpenZoomShowcase
}) => {
  const { lang, toggleLang } = useI18n();
  const { isDark, toggleTheme } = useTheme();
  const { currentStudent, loginStudent } = useStudent();
  const isZh = lang === 'zh-TW';

  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return sessionStorage.getItem('wutai_teacher_authed') === 'true';
  });
  const [teacherTier, setTeacherTier] = useState(() => getTeacherTier());
  const [teacherAccounts, setTeacherAccounts] = useState([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(false);
  const [superNewPw, setSuperNewPw] = useState('');
  const [superNewPin, setSuperNewPin] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [activeDomain, setActiveDomain] = useState(() => resolveInitialSection(initialSection));
  const [activeTab, setActiveTab] = useState(() => {
    const sec = resolveInitialSection(initialSection);
    return DOMAIN_CAPSULES.find((c) => c.id === sec)?.defaultTab || 'words';
  });
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const sec = resolveInitialSection(initialSection);
    setActiveDomain(sec);
    const matched = DOMAIN_CAPSULES.find((c) => c.id === sec);
    if (matched) setActiveTab(matched.defaultTab);
  }, [initialSection]);

  const handleSelectDomain = (domainId) => {
    const cap = DOMAIN_CAPSULES.find((c) => c.id === domainId);
    setActiveDomain(domainId);
    if (cap?.defaultTab) {
      setActiveTab(cap.defaultTab);
    }
  };

  // ── Tab 1: 題庫管理狀態 ──
  const [selectedTeacher, setSelectedTeacher] = useState('Mario');
  const [lessonName, setLessonName] = useState('Unit 1 自訂生字');
  const [pasteContent, setPasteContent] = useState('');
  const [isSubmittingWords, setIsSubmittingWords] = useState(false);
  const [wordSearchQuery, setWordSearchQuery] = useState('');

  // ── Tab 2: 成績與異常管理狀態 ──
  const currentWeek = getWeekNumber();
  const [scoreWeek, setScoreWeek] = useState(currentWeek);
  const [scoreMode, setScoreMode] = useState('all');
  const [scoreSearch, setScoreSearch] = useState('');
  const [leaderboardList, setLeaderboardList] = useState([]);
  const [isLoadingScores, setIsLoadingScores] = useState(false);

  // ── Tab 3: 對戰擂台監控狀態 ──
  const [arenaStatusList, setArenaStatusList] = useState([
    { id: 'arena-1', name: '🔴 烈焰擂台 (PIN 1001)', status: 'idle', statusText: '空房就緒', count: 0, players: [] },
    { id: 'arena-2', name: '🟢 翡翠擂台 (PIN 1002)', status: 'idle', statusText: '空房就緒', count: 0, players: [] },
    { id: 'arena-3', name: '🔵 星空擂台 (PIN 1003)', status: 'idle', statusText: '空房就緒', count: 0, players: [] }
  ]);

  // ── Tab 4: 系統狀態與雲端體檢 ──
  const [systemStats, setSystemStats] = useState(null);
  const [isTestingSystem, setIsTestingSystem] = useState(false);
  const [isRosterModalOpen, setIsRosterModalOpen] = useState(false);
  const [localRosterCount, setLocalRosterCount] = useState(() => getLocalRosterCount());

  useEffect(() => {
    return subscribeLocalRoster((map) => setLocalRosterCount(Object.keys(map).length));
  }, []);

  // ── Tab 5: 全校公告廣播 ──
  const {
    globalOverride: townGlobalSeason,
    localPreview: townLocalPreview,
    effectiveSeason: townEffectiveSeason,
    setLocalPreview: setTownLocalPreview,
    saveGlobalSeason: saveTownGlobalSeason
  } = useTownSeason();
  const [isSavingSeason, setIsSavingSeason] = useState(false);
  const [announcementActive, setAnnouncementActive] = useState(() => {
    try {
      const saved = localStorage.getItem('wutai_announcement');
      return saved ? JSON.parse(saved).active : false;
    } catch (e) {
      return false;
    }
  });
  const [announcementText, setAnnouncementText] = useState(() => {
    try {
      const saved = localStorage.getItem('wutai_announcement');
      return saved ? JSON.parse(saved).text : '🔔 歡迎參加本週英語單字冒險競賽！請各班同學踴躍挑戰！';
    } catch (e) {
      return '🔔 歡迎參加本週英語單字冒險競賽！請各班同學踴躍挑戰！';
    }
  });

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    const res = await verifyTeacherPasscode(password, { gate: 'teacher' });
    if (res.success) {
      if (res.tier === 'superuser' || res.accountId === '980000') {
        clearTeacherVerification();
        setAuthError(isZh ? '請改由 Ctrl+Shift+A 或首頁最下方開發團隊文字進入 980000' : 'Use Ctrl+Shift+A or Portal footer for 980000');
        return;
      }
      setIsAuthenticated(true);
      setTeacherTier(getTeacherTier());
      setAuthError('');
      const finalId = String(res.accountId || '980001');
      if (String(currentStudent?.student_id || '') !== finalId) {
        await loginStudent({
          grade: '98',
          classNum: finalId.slice(2, 4),
          seat: finalId.slice(4, 6),
          nickname: res.displayName || (finalId === '980001' ? '共用教師' : '教師'),
          explicitStudentId: finalId
        });
      }
      showToast(isZh ? '統一教師後台身分驗證成功！' : 'Teacher Hub verified!');
    } else {
      setAuthError(res.error || (isZh ? '密碼錯誤，請重新輸入' : 'Incorrect passcode'));
    }
  };

  const requireTier = (minTier, actionLabelZh) => {
    if (hasTeacherTier(minTier)) return true;
    showToast(
      minTier === 'superuser'
        ? `「${actionLabelZh}」僅限超級使用者執行`
        : `「${actionLabelZh}」需先通過高級教師認證（980001 共用帳號僅限查閱與 3D 課堂控制）`,
      'error'
    );
    return false;
  };

  // ── 題庫批次匯入 ──
  const handleBulkImport = async () => {
    if (!requireTier('advanced', '匯入共用題庫')) return;
    if (!pasteContent.trim()) {
      showToast('請先貼上單字內容！', 'error');
      return;
    }
    if (!lessonName.trim()) {
      showToast('請填寫單元名稱！', 'error');
      return;
    }

    const lines = pasteContent.split(/\r?\n/).filter(line => line.trim() !== '');
    const parsedWords = [];

    lines.forEach(line => {
      const parts = line.split(/[,\t]+/).map(s => s.trim());
      if (parts.length >= 2 && parts[0] && parts[1]) {
        parsedWords.push({
          author: selectedTeacher,
          book: selectedTeacher === 'Official' ? '1' : `${selectedTeacher}專區`,
          lesson: lessonName.trim(),
          en: parts[0].toLowerCase(),
          zh: parts[1],
          cloze: parts[2] || ''
        });
      }
    });

    if (parsedWords.length === 0) {
      showToast('解析失敗：每行請至少包含「英文, 中文」', 'error');
      return;
    }

    setIsSubmittingWords(true);
    try {
      await insertWordsBatch(parsedWords);
      showToast(`成功匯入 ${parsedWords.length} 個單字至 ${selectedTeacher} 老師字庫！`, 'success');
      setPasteContent('');
      if (onRefreshWords) await onRefreshWords();
    } catch (err) {
      console.error(err);
      showToast('匯入失敗，請檢查資料庫連線', 'error');
    } finally {
      setIsSubmittingWords(false);
    }
  };

  // ── 題庫單一刪除 ──
  const handleDeleteWord = async (id, en) => {
    if (!requireTier('advanced', '刪除題庫單字')) return;
    if (!window.confirm(`確定要刪除單字「${en}」嗎？`)) return;
    try {
      await deleteWordById(id);
      showToast(`已刪除「${en}」`, 'success');
      if (onRefreshWords) await onRefreshWords();
    } catch (err) {
      showToast('刪除失敗', 'error');
    }
  };

  // ── 一鍵匯出題庫備份 (JSON) ──
  const handleExportWordsBackup = () => {
    try {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(words, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `wutai_words_backup_${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      showToast('題庫備份 JSON 已成功下載！');
    } catch (err) {
      showToast('匯出失敗', 'error');
    }
  };

  // ── 成績管理：載入成績 ──
  const loadLeaderboardData = async () => {
    setIsLoadingScores(true);
    try {
      const data = await adminFetchLeaderboard({
        week: scoreWeek,
        mode: scoreMode,
        limit: 100
      });
      setLeaderboardList(data);
    } catch (err) {
      showToast('讀取排行榜失敗', 'error');
    } finally {
      setIsLoadingScores(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && activeTab === 'scores') {
      loadLeaderboardData();
    }
  }, [isAuthenticated, activeTab, scoreWeek, scoreMode]);

  // ── 成績管理：刪除單筆紀錄 ──
  const handleDeleteScoreEntry = async (id, name, score) => {
    if (!requireTier('advanced', '刪除成績紀錄')) return;
    if (!window.confirm(`確定要刪除學生「${name}」的紀錄 (${score}分) 嗎？`)) return;
    try {
      await adminDeleteLeaderboardEntry(id);
      showToast(`已刪除「${name}」的紀錄`, 'success');
      setLeaderboardList(prev => prev.filter(item => item.id !== id));
    } catch (err) {
      showToast('刪除失敗，請檢查資料庫 RLS DELETE 權限', 'error');
    }
  };

  // ── 成績管理：一鍵清理異常紀錄 ──
  const handleClearAbnormal = async () => {
    if (!requireTier('advanced', '清理異常分數')) return;
    if (!window.confirm('確定要一鍵清理極端異常數據 (例如分數破表大於 100,000 者) 嗎？')) return;
    try {
      await adminClearAbnormalScores();
      showToast('已清理異常分數！', 'success');
      loadLeaderboardData();
    } catch (err) {
      showToast('清理失敗', 'error');
    }
  };

  // ── 成績管理：清空當週成績 ──
  const handleResetCurrentWeek = async () => {
    if (!requireTier('advanced', '清空本週排行榜')) return;
    const inputWeek = prompt(`⚠️ 危險操作：這將完全清空「第 ${scoreWeek} 週」所有學生成績！\n若確認執行，請在下方輸入週次數字「${scoreWeek}」：`);
    if (inputWeek !== String(scoreWeek)) {
      showToast('週次輸入不吻合，已取消清空操作', 'error');
      return;
    }
    try {
      await adminResetWeekScores(scoreWeek);
      showToast(`已成功清空第 ${scoreWeek} 週排行榜！`, 'success');
      loadLeaderboardData();
    } catch (err) {
      showToast('清空失敗，請確認資料庫權限', 'error');
    }
  };

  // ── 成績管理：匯出為 CSV 試算表 ──
  const handleExportScoresCSV = () => {
    if (leaderboardList.length === 0) {
      showToast('目前清單尚無資料可匯出', 'error');
      return;
    }
    try {
      const headers = ['週次', '遊戲模式', '冊別', '學生暱稱', '得分', '秒數', '裝置識別碼', '登錄時間'];
      const rows = leaderboardList.map(row => [
        row.week,
        row.mode,
        row.book,
        `"${(row.name || '').replace(/"/g, '""')}"`,
        row.score,
        row.time,
        `"${row.device_id}"`,
        `"${new Date(row.created_at).toLocaleString()}"`
      ]);

      const csvContent = "\uFEFF" + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `wutai_scores_week_${scoreWeek}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      showToast(`已成功匯出 ${leaderboardList.length} 筆成績至 CSV！`);
    } catch (err) {
      showToast('匯出失敗', 'error');
    }
  };

  // ── Tab 3: 即時探測與重置三大固定擂台 ──
  const probeArenasInHub = useCallback(() => {
    const arenaDefs = [
      { id: 'arena-1', name: '🔴 烈焰擂台 (PIN 1001)' },
      { id: 'arena-2', name: '🟢 翡翠擂台 (PIN 1002)' },
      { id: 'arena-3', name: '🔵 星空擂台 (PIN 1003)' }
    ];

    arenaDefs.forEach(def => {
      const ch = supabase.channel(`battle-${def.id}`);
      ch.on('presence', { event: 'sync' }, () => {
        const state = ch.presenceState();
        const list = Object.values(state).flat();
        const isBattling = list.some(p => p.status === 'battling');
        const allResult = list.length > 0 && list.every(p => p.status === 'result');
        const now = Date.now();
        const isStale = list.length > 0 && list.every(p => p.status === 'waiting' && (now - (p.joinedAt || now) > 5 * 60 * 1000));

        let statusText = '空房就緒 (可開立)';
        let statusBadge = 'idle';
        if (isBattling) {
          statusText = '激戰進行中 (已鎖定)';
          statusBadge = 'battling';
        } else if (allResult) {
          statusText = '結算完成 (即將自動釋出)';
          statusBadge = 'result';
        } else if (isStale) {
          statusText = '逾時無活動幽靈房 (可一鍵重置)';
          statusBadge = 'stale';
        } else if (list.length > 0) {
          statusText = `等待開戰 (${list.length}/4 人)`;
          statusBadge = 'waiting';
        }

        setArenaStatusList(prev => prev.map(a => a.id === def.id ? {
          ...a,
          name: def.name,
          count: list.length,
          status: statusBadge,
          statusText,
          players: list.map(p => p.name || '小勇士')
        } : a));
      });
      ch.subscribe();
      setTimeout(() => {
        try { supabase.removeChannel(ch); } catch(e) {}
      }, 1800);
    });
  }, []);

  useEffect(() => {
    if (activeTab === 'arenas') {
      const probeIfVisible = () => {
        if (typeof document === 'undefined' || document.visibilityState === 'visible') {
          probeArenasInHub();
        }
      };
      probeIfVisible();
      const interval = setInterval(probeIfVisible, 10000);
      return () => clearInterval(interval);
    }
  }, [activeTab, probeArenasInHub]);

  const handleResetArena = async (arenaId, arenaName) => {
    if (!requireTier('advanced', '強制重置對戰擂台')) return;
    if (!window.confirm(`確定要強制重置「${arenaName}」嗎？這將廣播重置訊號給該擂台玩家並清空幽靈連線。`)) return;
    try {
      // 1. 發送至現代標準頻道 battle-${arenaId}
      const chBattle = supabase.channel(`battle-${arenaId}`);
      await chBattle.subscribe(async (s) => {
        if (s === 'SUBSCRIBED') {
          await chBattle.send({
            type: 'broadcast',
            event: 'admin_force_reset',
            payload: { resetBy: 'admin', timestamp: Date.now() }
          });
          supabase.removeChannel(chBattle);
        }
      });

      // 2. 同時發送至舊版相容頻道 arena_presence_${arenaId}
      const chLegacy = supabase.channel(`arena_presence_${arenaId}`);
      await chLegacy.subscribe(async (s) => {
        if (s === 'SUBSCRIBED') {
          await chLegacy.send({
            type: 'broadcast',
            event: 'admin_force_reset',
            payload: { resetBy: 'admin', timestamp: Date.now() }
          });
          supabase.removeChannel(chLegacy);
        }
      });

      showToast(`已成功發送強制重置訊號給 ${arenaName}！幽靈房間已解散釋出。`);
      setTimeout(probeArenasInHub, 600);
    } catch (err) {
      showToast('重置擂台失敗', 'error');
    }
  };

  // ── Tab 4: 系統健康體檢 ──
  const runSystemDiagnostics = async () => {
    setIsTestingSystem(true);
    try {
      const stats = await adminGetSystemStats();
      setSystemStats(stats);
      showToast('系統即時體檢完成！');
    } catch (err) {
      showToast('體檢失敗，請檢查網路連線', 'error');
    } finally {
      setIsTestingSystem(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && activeTab === 'system' && !systemStats) {
      runSystemDiagnostics();
    }
  }, [isAuthenticated, activeTab]);

  // ── Tab 5: 儲存全校公告 ──
  const handleSaveAnnouncement = () => {
    if (!requireTier('advanced', '發布全校公告')) return;
    try {
      const payload = { active: announcementActive, text: announcementText.trim() };
      localStorage.setItem('wutai_announcement', JSON.stringify(payload));
      showToast('全校跑馬燈廣播公告已更新！首頁大廳已同步顯現。');
    } catch (err) {
      showToast('儲存失敗', 'error');
    }
  };

  // 題庫目前選取分區
  const currentTeacherWords = useMemo(() => {
    return words.filter(w => {
      const matchAuthor = w.author === selectedTeacher;
      if (!matchAuthor) return false;
      if (!wordSearchQuery.trim()) return true;
      const q = wordSearchQuery.toLowerCase();
      return (w.en && w.en.toLowerCase().includes(q)) || (w.zh && w.zh.includes(q)) || (w.lesson && w.lesson.includes(q));
    });
  }, [words, selectedTeacher, wordSearchQuery]);

  // 成績關鍵字篩選
  const filteredScores = useMemo(() => {
    if (!scoreSearch.trim()) return leaderboardList;
    const q = scoreSearch.toLowerCase();
    return leaderboardList.filter(s =>
      (s.name && s.name.toLowerCase().includes(q)) ||
      (s.device_id && s.device_id.toLowerCase().includes(q)) ||
      (s.mode && s.mode.toLowerCase().includes(q))
    );
  }, [leaderboardList, scoreSearch]);

  // 尚未登入時顯示密碼鎖定畫面
  if (!isAuthenticated) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center p-4">
        <GlassCard className="max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-3xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-4 shadow-inner">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-1 font-heading">
            最高系統管理者控制台
          </h2>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-6">
            霧臺國小 英文單字大冒險 • 教師與管理者後台
          </p>

          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="請輸入系統授權密碼"
              className="w-full p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800 text-center font-bold text-lg text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500 shadow-inner"
              autoFocus
            />
            {authError && <p className="text-rose-500 text-xs font-black">{authError}</p>}
            
            <div className="flex gap-3">
              <Button3D variant="slate" onClick={onBack} className="flex-1">
                回遊戲大廳
              </Button3D>
              <Button3D type="submit" variant="emerald" className="flex-1">
                解鎖進入
              </Button3D>
            </div>
          </form>
        </GlassCard>
      </div>
    );
  }

  const isSuper = teacherTier === 'superuser' || isSuperuserSession();

  const renderTownSeasonCard = () => (
    <GlassCard className="p-5 sm:p-6 border-2 border-sky-300/70 dark:border-sky-700/60 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm sm:text-base font-black text-slate-800 dark:text-white flex items-center gap-1.5">
            <span>🌦️</span>
            <span>{isZh ? '霧臺小鎮四季風格管理（2D ＋ 3D 全校同步）' : 'Wutai Town Seasons (2D + 3D Sync)'}</span>
          </h4>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
            {isZh
              ? '全校設定平時預設依台灣日期自動切換（頂列零按鈕），備課時可一鍵全校換季或只改本機預覽。'
              : 'Global theme defaults to Taiwan calendar auto-season; switch school-wide or preview locally.'}
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-sky-100 dark:bg-sky-900/60 text-sky-800 dark:text-sky-200 text-xs font-black border border-sky-300/60 dark:border-sky-700/60">
          {SEASON_META[townEffectiveSeason]?.icon}{' '}
          {isZh
            ? `目前顯示：${SEASON_META[townEffectiveSeason]?.zh}`
            : `Active: ${SEASON_META[townEffectiveSeason]?.en}`}
        </span>
      </div>

      <div className="space-y-1.5">
        <div className="text-[11px] font-black text-slate-600 dark:text-slate-300">
          {isZh ? '全校同步設定（寫入雲端並即時廣播全體 2D／3D 小鎮）' : 'School-Wide Sync (Cloud + Live Broadcast)'}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {VALID_SEASON_OVERRIDES.map((mode) => {
            const meta = SEASON_META[mode];
            const active = townGlobalSeason === mode;
            return (
              <button
                key={mode}
                type="button"
                disabled={isSavingSeason}
                onClick={async () => {
                  setIsSavingSeason(true);
                  const res = await saveTownGlobalSeason(mode);
                  setIsSavingSeason(false);
                  if (res?.ok) {
                    showToast(
                      isZh
                        ? `已切換全校霧臺小鎮風格為「${meta.icon} ${meta.zh}」！`
                        : `Global Town season updated to ${meta.en}!`
                    );
                  } else {
                    showToast(res?.error || (isZh ? '切換失敗，請確認 980000 授權' : 'Update failed'), 'error');
                  }
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 border transition-all cursor-pointer disabled:opacity-60 ${
                  active
                    ? 'bg-sky-600 border-sky-300 text-white shadow-md'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <span>{meta.icon}</span>
                <span>{isZh ? meta.shortZh : meta.shortEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
        <div className="text-[11px] font-black text-slate-600 dark:text-slate-300">
          {isZh ? '僅本機預覽（不影響線上學生畫面）' : 'Local-Only Preview (Current Browser Only)'}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setTownLocalPreview(null);
              showToast(isZh ? '已關閉本機預覽，恢復跟隨全校設定' : 'Local preview cleared');
            }}
            className={`px-2.5 py-1 rounded-xl text-xs font-black border cursor-pointer transition-all ${
              !townLocalPreview
                ? 'bg-emerald-600 border-emerald-300 text-white shadow-sm'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {isZh ? '跟隨全校' : 'Follow Global'}
          </button>
          {CONCRETE_SEASONS.map((s) => {
            const meta = SEASON_META[s];
            const active = townLocalPreview === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setTownLocalPreview(s);
                  showToast(isZh ? `僅本機預覽：${meta.icon} ${meta.zh}` : `Local preview: ${meta.en}`);
                }}
                className={`px-2.5 py-1 rounded-xl text-xs font-black border cursor-pointer transition-all flex items-center gap-1 ${
                  active
                    ? 'bg-violet-600 border-violet-300 text-white shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <span>{meta.icon}</span>
                <span>{isZh ? meta.shortZh : meta.shortEn}</span>
              </button>
            );
          })}
        </div>
      </div>
    </GlassCard>
  );

  return (
    <div className="max-w-6xl mx-auto p-3 sm:p-6 animate-fadeIn pb-20">
      {/* ── 統一頂部導覽列 (雙語 / 日夜 / 手機精簡單排) ── */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2.5 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Button3D variant="slate" size="sm" onClick={onBack} icon={ArrowLeft}>
            <span className="hidden sm:inline">{isZh ? '返回原頁面' : 'Back'}</span>
          </Button3D>

          <div className="flex items-center gap-2 min-w-0">
            <div className="p-2 rounded-xl bg-amber-500 text-white shadow-md shrink-0">
              <Shield className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-xl font-black text-slate-800 dark:text-slate-100 font-heading truncate">
                {isZh ? '霧臺統一教師管理中心' : 'Wutai Teacher Hub'}
              </h2>
              <span className="hidden sm:inline text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                ● {teacherTier === 'superuser'
                  ? (isZh ? '最高系統管理模式' : 'Superuser Mode')
                  : teacherTier === 'advanced'
                  ? (isZh ? '高級授權教師模式' : 'Advanced Teacher')
                  : (isZh ? '一般教師模式（唯讀＋3D 帶班）' : 'Basic Teacher Mode')}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <button
            type="button"
            onClick={toggleLang}
            className="p-2 sm:px-2.5 sm:py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black flex items-center gap-1 shadow-sm cursor-pointer"
            title={isZh ? 'Switch to English' : '切換繁體中文'}
          >
            <Globe className="w-3.5 h-3.5 text-sky-500" />
            <span className="hidden sm:inline">{isZh ? 'EN' : '中文'}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 sm:px-2.5 sm:py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-amber-500 dark:text-cyan-300 shadow-sm cursor-pointer"
            title={isDark ? (isZh ? '切換日間模式' : 'Light Mode') : (isZh ? '切換夜間模式' : 'Dark Mode')}
          >
            {isDark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            data-testid="open-local-roster-btn"
            onClick={() => setIsRosterModalOpen(true)}
            className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25 text-xs font-black flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
            title={isZh ? '本機匯入座號與姓名對照表（不上傳雲端）' : 'Import local student roster'}
          >
            <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span className="hidden sm:inline">{isZh ? '一鍵匯入姓名' : 'Roster'}</span>
            {localRosterCount > 0 && <span>({localRosterCount})</span>}
          </button>

          {activeDomain === 'vocab' && (
            <>
              {onOpenShowcase && (
                <button
                  onClick={onOpenShowcase}
                  className="hidden md:flex px-3 py-2 rounded-xl bg-gradient-to-tr from-amber-500 to-yellow-300 hover:scale-105 active:scale-95 text-stone-950 text-xs font-black items-center gap-1.5 shadow-md transition-all cursor-pointer"
                  title="查看 16 隻神獸進度條奔馳與 30 則英語格言"
                >
                  <span>🐆</span>
                  <span>{isZh ? '神獸進度條展示台' : 'Guardians'}</span>
                </button>
              )}

              <button
                onClick={() => onOpenZoomShowcase ? onOpenZoomShowcase() : window.location.assign('?view=zoom-showcase')}
                className="hidden md:flex px-3 py-2 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20 text-xs font-black items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                title="體驗試題附圖四大放大方案"
              >
                <ZoomIn className="w-4 h-4 text-indigo-500" />
                <span>{isZh ? '附圖體驗台' : 'Zoom Lab'}</span>
              </button>

              <button
                onClick={handleExportWordsBackup}
                className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 text-xs font-black flex items-center gap-1.5 shadow-sm transition-all"
                title={isZh ? '下載全校單字庫 JSON 備份檔' : 'Download word bank JSON backup'}
              >
                <Download className="w-4 h-4 text-blue-500" />
                <span className="hidden sm:inline">{isZh ? '備份題庫' : 'Backup'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* ── 第一層：分館膠囊快速切換列 (手機單排橫向滑動，不折行不重疊) ── */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-3 no-scrollbar">
        {DOMAIN_CAPSULES.map((cap) => {
          const IconComp = cap.icon;
          const active = activeDomain === cap.id;
          return (
            <button
              key={cap.id}
              type="button"
              data-domain-capsule={cap.id}
              onClick={() => handleSelectDomain(cap.id)}
              className={`shrink-0 px-3.5 sm:px-4 py-2 rounded-full font-black text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer border ${
                active
                  ? `${cap.activeCls} border-transparent shadow-md scale-[1.02]`
                  : 'bg-white/85 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              <IconComp className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>{isZh ? cap.zh : cap.en}</span>
            </button>
          );
        })}
      </div>

      <LocalRosterModal
        isOpen={isRosterModalOpen}
        onClose={() => setIsRosterModalOpen(false)}
        onSaved={(cnt) => {
          setLocalRosterCount(cnt);
          showToast(cnt > 0 ? `本機已更新 ${cnt} 筆座號姓名對應（未上傳雲端）` : '已清除本機名冊');
        }}
      />

      {toast && (
        <div className={`mb-6 p-4 rounded-2xl flex items-center gap-2 font-black text-sm shadow-md animate-fadeIn ${
          toast.type === 'success' 
            ? 'bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-200' 
            : 'bg-rose-100 text-rose-900 border border-rose-300 dark:bg-rose-950/80 dark:text-rose-200'
        }`}>
          {toast.type === 'success' ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" /> : <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {isAuthenticated && doesTeacherSchemaNeedSql() && (
        <div className="mb-5 p-3.5 sm:p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/45 border border-amber-300 dark:border-amber-700/70 flex items-start gap-2.5 shadow-sm">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs font-bold text-amber-950 dark:text-amber-100 leading-relaxed">
            <div className="font-black text-xs sm:text-sm">
              {isZh ? '偵測到 Supabase 尚未部署最新教師權限腳本（目前為備援唯讀登入）' : 'Supabase tiered teacher SQL schema is not yet deployed (fallback read-only mode)'}
            </div>
            <div className="text-[11px] opacity-85">
              {isZh
                ? '請管理員於 Supabase SQL Editor 執行最新 supabase_teacher_accounts.sql 以啟用資料庫端級別鎖定與題庫／榜單寫入 RPC。'
                : 'Ask the administrator to apply the latest supabase_teacher_accounts.sql in Supabase SQL Editor.'}
            </div>
          </div>
        </div>
      )}

      {/* ── 第二層：對應分館子功能膠囊列 ── */}
      {activeDomain === 'vocab' && (
        <div className="flex flex-wrap gap-2 mb-5">
          {[
            { id: 'words', zh: '題庫極速管理', en: 'Word Bank', icon: FileSpreadsheet, cls: 'bg-emerald-500 text-white shadow-emerald-500/30' },
            { id: 'scores', zh: '全校成績管理', en: 'Scores', icon: Trophy, cls: 'bg-amber-500 text-white shadow-amber-500/30' },
            { id: 'arenas', zh: '對戰擂台監控', en: 'Arenas', icon: Swords, cls: 'bg-indigo-600 text-white shadow-indigo-600/30' },
            { id: 'announcement', zh: '全校公告廣播', en: 'Notice', icon: Megaphone, cls: 'bg-purple-600 text-white shadow-purple-600/30' }
          ].map((sub) => {
            const SubIcon = sub.icon;
            const active = activeTab === sub.id;
            return (
              <button
                key={sub.id}
                onClick={() => setActiveTab(sub.id)}
                className={`px-3.5 py-2 rounded-2xl font-black text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? `${sub.cls} shadow-md`
                    : 'bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                <SubIcon className="w-4 h-4" />
                <span>{isZh ? sub.zh : sub.en}</span>
              </button>
            );
          })}
        </div>
      )}

      {activeDomain === 'exam' && (
        <div className="flex flex-wrap gap-2 mb-5">
          {[
            { id: 'mastery', zh: '精熟評量分析', en: 'Mastery Analytics', icon: Award, cls: 'bg-sky-600 text-white shadow-sky-600/30' },
            { id: 'exam-audit', zh: '檢定試題檢核', en: 'Exam Audit', icon: FileCheck2, cls: 'bg-teal-600 text-white shadow-teal-600/30' }
          ].map((sub) => {
            const SubIcon = sub.icon;
            const active = activeTab === sub.id;
            return (
              <button
                key={sub.id}
                onClick={() => setActiveTab(sub.id)}
                className={`px-3.5 py-2 rounded-2xl font-black text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? `${sub.cls} shadow-md`
                    : 'bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                <SubIcon className="w-4 h-4" />
                <span>{isZh ? sub.zh : sub.en}</span>
              </button>
            );
          })}
        </div>
      )}

      {activeDomain === 'system' && (
        <div className="flex flex-wrap gap-2 mb-5">
          {[
            { id: 'promotion', zh: '學年升級換號', en: 'Grade Promotion', icon: GraduationCap, cls: 'bg-violet-600 text-white shadow-violet-600/30' },
            { id: 'promo', zh: 'Promo 熱門活動', en: 'Promo Activities', icon: Flame, cls: 'bg-orange-600 text-white shadow-orange-600/30' },
            { id: 'community', zh: '留言板管理', en: 'Campus Board', icon: MessageSquareText, cls: 'bg-emerald-600 text-white shadow-emerald-600/30' },
            { id: 'system', zh: '雲端系統體檢', en: 'System Diagnostics', icon: Activity, cls: 'bg-blue-600 text-white shadow-blue-600/30' },
            ...(isSuperuserSession()
              ? [{ id: 'accounts', zh: '教師帳號授權', en: 'Teacher Approvals', icon: Shield, cls: 'bg-amber-600 text-white shadow-amber-600/30' }]
              : [])
          ].map((sub) => {
            const SubIcon = sub.icon;
            const active = activeTab === sub.id;
            return (
              <button
                key={sub.id}
                onClick={() => {
                  setActiveTab(sub.id);
                  if (sub.id === 'accounts' && isSuperuserSession()) {
                    setIsLoadingAccounts(true);
                    listTeacherAccountsForSuperuser(getTeacherRpcToken())
                      .then((r) => { if (r?.ok) setTeacherAccounts(r.accounts || []); })
                      .finally(() => setIsLoadingAccounts(false));
                  }
                }}
                className={`px-3.5 py-2 rounded-2xl font-black text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? `${sub.cls} shadow-md`
                    : 'bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                <SubIcon className="w-4 h-4" />
                <span>{isZh ? sub.zh : sub.en}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* ============================================================ */}
      {/* ── TAB 1: 題庫管理 ── */}
      {/* ============================================================ */}
      {activeTab === 'words' && (
        <div className="space-y-6">
          {/* 教師標籤選擇列 */}
          <div className="flex flex-wrap gap-2">
            {TEACHERS.map(teacher => (
              <button
                key={teacher}
                onClick={() => setSelectedTeacher(teacher)}
                className={`px-4 py-2 rounded-2xl font-black text-xs sm:text-sm transition-all shadow-sm ${
                  selectedTeacher === teacher
                    ? 'bg-emerald-500 text-white shadow-emerald-500/30 scale-105'
                    : 'bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {teacher === 'Official' ? '📚 官方教材' : `👨‍🏫 ${teacher} 老師字庫`}
                <span className="ml-1.5 text-xs opacity-75">
                  ({words.filter(w => w.author === teacher).length})
                </span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 左側：批次貼上匯入器 */}
            <div className="lg:col-span-5">
              <GlassCard>
                <div className="flex items-center gap-2 mb-3 text-emerald-600 dark:text-emerald-400 font-black">
                  <FileSpreadsheet className="w-5 h-5" />
                  <h3 className="text-base font-heading">1 秒批次貼上匯入</h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 font-bold">
                  可直接自 Excel / Google 試算表複製整欄（英文、中文）貼在此處！
                </p>

                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-black text-slate-700 dark:text-slate-300 mb-1 block">
                      單元或課別名稱：
                    </label>
                    <input
                      type="text"
                      value={lessonName}
                      onChange={(e) => setLessonName(e.target.value)}
                      placeholder="例如：Unit 3 食物篇、期中必背"
                      className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800 text-sm font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black text-slate-700 dark:text-slate-300 mb-1 block">
                      貼上單字內容（每行一個，以逗號或 Tab 分隔）：
                    </label>
                    <textarea
                      rows={8}
                      value={pasteContent}
                      onChange={(e) => setPasteContent(e.target.value)}
                      placeholder="apple, 蘋果&#10;banana, 香蕉&#10;orange, 柳橙"
                      className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800 text-sm font-mono text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500 resize-none"
                    />
                  </div>

                  <Button3D
                    variant="emerald"
                    size="md"
                    onClick={handleBulkImport}
                    disabled={isSubmittingWords}
                    className="w-full"
                    icon={PlusCircle}
                  >
                    {isSubmittingWords ? '匯入中...' : `一鍵匯入至 ${selectedTeacher} 專區`}
                  </Button3D>
                </div>
              </GlassCard>
            </div>

            {/* 右側：目前單字清單與搜尋 */}
            <div className="lg:col-span-7">
              <GlassCard className="h-full flex flex-col">
                <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                  <div>
                    <h3 className="text-base font-black text-slate-800 dark:text-slate-100 font-heading">
                      {selectedTeacher === 'Official' ? '官方單字列表' : `${selectedTeacher} 老師自建列表`}
                    </h3>
                    <p className="text-xs font-bold text-slate-500">
                      共 {currentTeacherWords.length} 個單字
                    </p>
                  </div>

                  <div className="relative w-48">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      value={wordSearchQuery}
                      onChange={(e) => setWordSearchQuery(e.target.value)}
                      placeholder="搜尋單字或課名..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-xs font-bold outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto max-h-[480px] space-y-2 pr-1">
                  {currentTeacherWords.length === 0 ? (
                    <div className="h-48 flex flex-col items-center justify-center text-slate-400">
                      <p className="text-sm font-bold">目前此分區尚無單字，請使用左側批次匯入。</p>
                    </div>
                  ) : (
                    currentTeacherWords.map((word) => (
                      <div
                        key={word.id}
                        className="p-3 rounded-xl bg-white/60 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between hover:bg-white dark:hover:bg-slate-700/80 transition-all"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                            {word.lesson}
                          </span>
                          <span className="font-black text-slate-800 dark:text-slate-100 text-sm">
                            {word.en}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-bold">
                            {word.zh}
                          </span>
                        </div>

                        <button
                          onClick={() => handleDeleteWord(word.id, word.en)}
                          className="p-1.5 text-slate-400 hover:text-rose-500 transition-colors"
                          title="刪除"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </GlassCard>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* ── TAB 2: 全校成績與異常作弊管理 ── */}
      {/* ============================================================ */}
      {activeTab === 'scores' && (
        <div className="space-y-6">
          <GlassCard className="p-4 sm:p-6">
            {/* 篩選控制器 */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div className="flex flex-wrap items-center gap-3">
                {/* 週次切換 */}
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs font-black text-slate-700 dark:text-slate-200">週次：</span>
                  <select
                    value={scoreWeek}
                    onChange={(e) => setScoreWeek(e.target.value === 'all' ? 'all' : parseInt(e.target.value, 10))}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700 font-black text-xs border border-slate-200 dark:border-slate-600 outline-none"
                  >
                    <option value="all">全部歷史週次</option>
                    {[...Array(12)].map((_, i) => {
                      const w = currentWeek - i;
                      if (w < 1) return null;
                      return <option key={w} value={w}>第 {w} 週 {w === currentWeek ? '(當週)' : ''}</option>;
                    })}
                  </select>
                </div>

                {/* 模式切換 */}
                <div className="flex items-center gap-1.5">
                  <Filter className="w-4 h-4 text-blue-600" />
                  <span className="text-xs font-black text-slate-700 dark:text-slate-200">模式：</span>
                  <select
                    value={scoreMode}
                    onChange={(e) => setScoreMode(e.target.value)}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700 font-black text-xs border border-slate-200 dark:border-slate-600 outline-none max-w-[160px] truncate"
                  >
                    {GAME_MODES.map(m => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>

                {/* 學生搜尋 */}
                <div className="relative w-44">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={scoreSearch}
                    onChange={(e) => setScoreSearch(e.target.value)}
                    placeholder="搜尋學生暱稱..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-xs font-bold outline-none"
                  />
                </div>
              </div>

              {/* 操作按鈕群 */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={loadLeaderboardData}
                  disabled={isLoadingScores}
                  className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black flex items-center gap-1 shadow-sm hover:bg-slate-50 transition-all"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${isLoadingScores ? 'animate-spin' : ''}`} />
                  重新整理
                </button>

                <button
                  onClick={handleClearAbnormal}
                  className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 text-xs font-black flex items-center gap-1 shadow-sm hover:bg-rose-100 transition-all"
                  title="自動掃描並刪除破表分數"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                  清理異常破表
                </button>

                {scoreWeek !== 'all' && (
                  <button
                    onClick={handleResetCurrentWeek}
                    className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black flex items-center gap-1 shadow-sm transition-all"
                    title={`清空第 ${scoreWeek} 週所有成績`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    清空第 {scoreWeek} 週
                  </button>
                )}

                <button
                  onClick={handleExportScoresCSV}
                  className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1 shadow-sm transition-all"
                >
                  <Download className="w-3.5 h-3.5" />
                  匯出 CSV
                </button>
              </div>
            </div>

            {/* 成績數據表 */}
            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 dark:bg-slate-700/80 text-slate-600 dark:text-slate-300 font-black border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="p-3">週次</th>
                    <th className="p-3">遊戲模式</th>
                    <th className="p-3">冊別</th>
                    <th className="p-3">學生暱稱</th>
                    <th className="p-3 text-center">得分</th>
                    <th className="p-3 text-center">耗時</th>
                    <th className="p-3">登錄時間</th>
                    <th className="p-3 text-center">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50 font-bold">
                  {isLoadingScores ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-400">
                        <RotateCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-500" />
                        正在載入雲端成績...
                      </td>
                    </tr>
                  ) : filteredScores.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-400">
                        目前選取的條件下尚無成績紀錄。
                      </td>
                    </tr>
                  ) : (
                    filteredScores.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-700/40 transition-colors">
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-[10px] font-black">
                            W{row.week}
                          </span>
                        </td>
                        <td className="p-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                          {row.mode}
                        </td>
                        <td className="p-3">第 {row.book} 冊</td>
                        <td className="p-3 font-black text-slate-800 dark:text-slate-100">
                          {row.name}
                        </td>
                        <td className="p-3 text-center font-black text-emerald-600 dark:text-emerald-400 text-sm">
                          {row.score} 分
                        </td>
                        <td className="p-3 text-center font-mono text-slate-500">
                          {row.time ? `${row.time} 秒` : '-'}
                        </td>
                        <td className="p-3 text-[10px] font-mono text-slate-400">
                          {new Date(row.created_at).toLocaleString()}
                        </td>
                        <td className="p-3 text-center">
                          <button
                            onClick={() => handleDeleteScoreEntry(row.id, row.name, row.score)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                            title="刪除此紀錄"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </div>
      )}

      {/* ============================================================ */}
      {/* ── TAB 3: 線上對戰擂台監控 ── */}
      {/* ============================================================ */}
      {activeTab === 'arenas' && (
        <div className="space-y-6">
          <GlassCard className="p-6">
            <div className="flex items-center gap-2 mb-4 text-indigo-600 dark:text-indigo-400 font-black">
              <Swords className="w-5 h-5" />
              <h3 className="text-lg font-heading">三大固定擂台即時狀態</h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-6 font-bold">
              本系統採用固定三擂台機制，若學生端因網路斷線導致房間卡在戰鬥中，老師可隨時點擊「強制重置」釋放房間。
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {arenaStatusList.map((arena) => (
                <div
                  key={arena.id}
                  className="p-5 rounded-2xl bg-white/70 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-black px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        {arena.id}
                      </span>
                      <span className={`flex items-center gap-1.5 text-xs font-black ${
                        arena.status === 'battling'
                          ? 'text-rose-500'
                          : arena.status === 'waiting'
                          ? 'text-amber-500'
                          : arena.status === 'stale'
                          ? 'text-purple-500'
                          : 'text-emerald-500'
                      }`}>
                        <span className={`w-2 h-2 rounded-full animate-pulse ${
                          arena.status === 'battling'
                            ? 'bg-rose-500'
                            : arena.status === 'waiting'
                            ? 'bg-amber-500'
                            : arena.status === 'stale'
                            ? 'bg-purple-500'
                            : 'bg-emerald-500'
                        }`} />
                        {arena.statusText || '監控就緒'}
                      </span>
                    </div>
                    <h4 className="text-base font-black text-slate-800 dark:text-slate-100 font-heading">
                      {arena.name}
                    </h4>
                    <p className="text-xs text-slate-500 mt-1">
                      線上人數：<strong className="text-slate-700 dark:text-slate-200 font-mono">{arena.count}</strong> / 4 人
                      {arena.players && arena.players.length > 0 && (
                        <span className="block text-[11px] text-slate-400 mt-0.5 truncate">
                          成員：{arena.players.join('、')}
                        </span>
                      )}
                    </p>
                  </div>

                  <button
                    onClick={() => handleResetArena(arena.id, arena.name)}
                    className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-600 dark:bg-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 text-xs font-black transition-all flex items-center justify-center gap-1.5"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    一鍵強制重置擂台
                  </button>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      )}

      {/* ============================================================ */}
      {/* ── TAB 4: 系統狀態與雲端體檢 ── */}
      {/* ============================================================ */}
      {activeTab === 'system' && (
        <div className="space-y-6">
          <GlassCard className="p-6">
            <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-black">
                <Activity className="w-5 h-5" />
                <h3 className="text-lg font-heading">Supabase 雲端資料庫體檢儀表板</h3>
              </div>
              <button
                onClick={runSystemDiagnostics}
                disabled={isTestingSystem}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white font-black text-xs flex items-center gap-1.5 shadow-md hover:bg-blue-700 transition-all"
              >
                <RotateCw className={`w-3.5 h-3.5 ${isTestingSystem ? 'animate-spin' : ''}`} />
                即時重新體檢
              </button>
            </div>

            {systemStats ? (
              <div className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                    <span className="text-xs font-bold text-slate-400 block mb-1">雲端連線延遲</span>
                    <span className="text-2xl font-black text-emerald-600 font-mono">
                      {systemStats.latencyMs} ms
                    </span>
                    <span className="text-[10px] text-emerald-500 font-bold block mt-1">● 連線極速順暢</span>
                  </div>

                  <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                    <span className="text-xs font-bold text-slate-400 block mb-1">題庫總收錄數</span>
                    <span className="text-2xl font-black text-slate-800 dark:text-slate-100 font-mono">
                      {systemStats.wordsCount} 字
                    </span>
                    <span className="text-[10px] text-slate-400 font-bold block mt-1">官方 + 各教師專區</span>
                  </div>

                  <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                    <span className="text-xs font-bold text-slate-400 block mb-1">歷史排行榜紀錄</span>
                    <span className="text-2xl font-black text-amber-600 font-mono">
                      {systemStats.leaderboardCount} 筆
                    </span>
                    <span className="text-[10px] text-amber-500 font-bold block mt-1">全校累計成果</span>
                  </div>

                  <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                    <span className="text-xs font-bold text-slate-400 block mb-1">預估資料庫容量</span>
                    <span className="text-2xl font-black text-indigo-600 font-mono">
                      {systemStats.estimatedMB} MB
                    </span>
                    <span className="text-[10px] text-indigo-500 font-bold block mt-1">
                      上限 500 MB (免費配額)
                    </span>
                  </div>
                </div>

                {/* 容量進度條 */}
                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <div className="flex justify-between items-center text-xs font-black mb-2">
                    <span className="text-slate-700 dark:text-slate-200">免費資料庫配額消耗率：</span>
                    <span className="text-emerald-600 font-mono">{systemStats.quotaPercent}% (極度安全)</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(parseFloat(systemStats.quotaPercent), 1)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-2 font-bold leading-relaxed">
                    💡 依目前增長速度，霧臺國小全校成績資料可持續安心保存 1～2 年以上，完全無須擔心觸及 500 MB 免費上限。
                  </p>
                </div>

                {/* 學生漫遊資料庫表結構 SQL */}
                <div className="p-5 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800">
                  <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                    <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300 font-black text-sm">
                      <Database className="w-4 h-4" />
                      <span>霧臺英語宇宙 2.0 學生漫遊雲端資料表 (SQL)</span>
                    </div>
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(STUDENT_PROFILES_TABLE_SQL);
                        setToast({ type: 'success', text: '已複製 student_profiles SQL 至剪貼簿！' });
                        setTimeout(() => setToast(null), 3000);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs transition-colors cursor-pointer"
                    >
                      複製 SQL
                    </button>
                  </div>
                  <pre className="p-3 rounded-xl bg-slate-900 text-slate-200 text-[11px] font-mono overflow-x-auto max-h-40 leading-relaxed">
                    {STUDENT_PROFILES_TABLE_SQL.trim()}
                  </pre>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 font-bold">
                    📌 說明：系統已內建無損本機離線快取防護。若需開啟全校跨裝置即時漫遊，可隨時將上述 SQL 貼至 Supabase SQL Editor 執行。
                  </p>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-slate-400 font-bold">
                <RotateCw className="w-8 h-8 animate-spin mx-auto mb-2 text-blue-500" />
                正在進行雲端伺服器效能檢測...
              </div>
            )}
          </GlassCard>
        </div>
      )}

      {/* ============================================================ */}
      {/* ── TAB 5: 全校公告廣播 ── */}
      {/* ============================================================ */}
      {activeTab === 'announcement' && (
        <div className="space-y-6">
          <GlassCard className="p-6">
            <div className="flex items-center gap-2 mb-4 text-purple-600 dark:text-purple-400 font-black">
              <Megaphone className="w-5 h-5" />
              <h3 className="text-lg font-heading">全校即時跑馬燈廣播公告</h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-6 font-bold">
              啟用後，全校所有學生的「遊戲大廳」頂部均會顯現醒目的黃金廣播列，適合發布單元競賽、停機維護或得獎表揚等通知。
            </p>

            <div className="space-y-4 max-w-xl">
              <div className="flex items-center gap-3">
                <label className="text-xs font-black text-slate-700 dark:text-slate-300">
                  跑馬燈廣播狀態：
                </label>
                <button
                  type="button"
                  onClick={() => setAnnouncementActive(prev => !prev)}
                  className={`px-4 py-1.5 rounded-full text-xs font-black transition-all ${
                    announcementActive
                      ? 'bg-emerald-500 text-white shadow-sm'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {announcementActive ? '🔔 已啟用廣播' : '⏸️ 暫停廣播'}
                </button>
              </div>

              <div>
                <label className="text-xs font-black text-slate-700 dark:text-slate-300 mb-1 block">
                  公告廣播內文：
                </label>
                <textarea
                  rows={3}
                  value={announcementText}
                  onChange={(e) => setAnnouncementText(e.target.value)}
                  placeholder="請輸入全校廣播公告內容..."
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-purple-500 resize-none"
                />
              </div>

              {/* 預覽效果 */}
              <div className="p-4 rounded-2xl bg-amber-500/10 border-2 border-amber-300 dark:border-amber-700">
                <span className="text-[10px] font-black text-amber-600 block mb-1">【學生端顯示預覽】</span>
                <div className="flex items-center gap-2 text-xs font-black text-amber-900 dark:text-amber-200">
                  <Megaphone className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>{announcementText.trim() || '（尚未輸入公告內容）'}</span>
                </div>
              </div>

              <Button3D
                variant="purple"
                size="md"
                onClick={handleSaveAnnouncement}
                className="w-full sm:w-auto"
                icon={Megaphone}
              >
                儲存並發布廣播
              </Button3D>
            </div>
          </GlassCard>
        </div>
      )}

      {/* ============================================================ */}
      {/* ── TAB 6: 霧臺英語檢定館試題檢核 ── */}
      {/* ============================================================ */}
      {activeTab === 'exam-audit' && (
        <ExamAuditErrorBoundary>
          <ExamAuditZone onBack={() => setActiveTab('mastery')} />
        </ExamAuditErrorBoundary>
      )}

      {/* ============================================================ */}
      {/* ── TAB 7: Pre-A1 官方模擬精熟矩陣與弱點診斷 ── */}
      {/* ============================================================ */}
      {activeTab === 'mastery' && (
        <div className="space-y-6">
          <TeacherMasteryAnalytics />
        </div>
      )}
      {/* ============================================================ */}
      {/* ── TAB 8: 學年升級與座號移轉中心 ── */}
      {/* ============================================================ */}
      {activeDomain === 'system' && activeTab === 'promotion' && (
        hasTeacherTier('superuser') ? (
          <TeacherPromotionZone onNotify={(type, msg) => showToast(msg, type)} />
        ) : (
          <GlassCard className="p-6 text-center space-y-2 border-2 border-amber-300 dark:border-amber-700">
            <Lock className="w-8 h-8 text-amber-500 mx-auto" />
            <h3 className="text-base font-black text-slate-800 dark:text-white">
              {isZh ? '「學年升級與座號移轉中心」限定超級使用者操作' : 'Superuser Access Required'}
            </h3>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
              {isZh ? '為保護全校學生跨年級金幣與八星資料，此模組僅開放最高管理權限執行。' : 'Protected school-wide migration console.'}
            </p>
          </GlassCard>
        )
      )}

      {activeDomain === 'system' && activeTab === 'promo' && (
        <TeacherCommunityPromoPanel mode="promo" isZh={isZh} />
      )}

      {activeDomain === 'system' && activeTab === 'community' && (
        <TeacherCommunityPromoPanel mode="community" isZh={isZh} />
      )}

      {activeDomain === 'system' && activeTab === 'accounts' && isSuperuserSession() && (
        <div className="space-y-4">
          <GlassCard className="p-4 sm:p-5 border border-amber-300/60 dark:border-amber-700/60 bg-amber-50/60 dark:bg-amber-950/30 flex flex-wrap items-center justify-between gap-2.5">
            <div className="text-xs font-bold text-amber-950 dark:text-amber-100">
              {isZh ? '更新 Supabase 安全與權限 RPC 腳本（supabase_teacher_accounts.sql）' : 'Sync Supabase security RPC script (supabase_teacher_accounts.sql)'}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(teacherAccountsSql);
                    showToast(isZh ? '已複製最新 supabase_teacher_accounts.sql！' : 'Copied supabase_teacher_accounts.sql!');
                  } catch {
                    showToast(isZh ? '無法自動複製，請手動開啟 supabase_teacher_accounts.sql' : 'Clipboard failed', 'error');
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{isZh ? '一鍵複製最新 SQL' : 'Copy Latest SQL'}</span>
              </button>
              <a
                href="https://supabase.com/dashboard/project/fqkdkmcqjswufzbvkram/sql/new"
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 text-xs font-black flex items-center gap-1.5 shadow-sm"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{isZh ? '開啟 SQL Editor' : 'Open SQL Editor'}</span>
              </a>
            </div>
          </GlassCard>

          <GlassCard className="p-5 sm:p-6 border-2 border-amber-300/70 dark:border-amber-700/60 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-slate-800 dark:text-white">
                  {isZh ? '🛡️ 教師個人帳號權限開通與最高管理設定' : '🛡️ Teacher Approvals & 980000 Credentials'}
                </h3>
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                  {isZh
                    ? '可變更 980000 最高管理密碼（至少 6 碼，變更後將自動撤銷其他裝置舊會話）與選填 4 碼 PIN；核可教師為「輕度 (basic)」或「高級 (advanced)」。'
                    : 'Update 980000 password (min 6 chars, revokes other device sessions) + optional 4-digit PIN; approve teachers as basic or advanced.'}
                </p>
              </div>
              {isSuperuserSession() && (
                <Button3D
                  variant="amber"
                  size="sm"
                  onClick={async () => {
                    await loginStudent({
                      grade: '98',
                      classNum: '00',
                      seat: '00',
                      nickname: '超級使用者',
                      explicitStudentId: '980000'
                    });
                    showToast('已切換為您的專屬雲端個人檔案（背包／金幣／3D人像獨立保存）');
                  }}
                >
                  切換為我的個人 3D 檔案
                </Button3D>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="password"
                value={superNewPw}
                onChange={(e) => setSuperNewPw(e.target.value)}
                placeholder="自訂最高管理密碼 (至少6碼)"
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-white"
              />
              <input
                type="password"
                value={superNewPin}
                onChange={(e) => setSuperNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="4 碼換機 PIN (無換機需求可留空)"
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-800 dark:text-white"
              />
              <Button3D
                variant="emerald"
                size="sm"
                onClick={async () => {
                  const res = await setupSuperuserCredentials(getTeacherRpcToken(), superNewPw, superNewPin);
                  if (res?.ok) {
                    setSuperNewPw('');
                    setSuperNewPin('');
                    showToast(
                      isZh
                        ? '980000 最高管理密碼／換機 PIN 已更新（其他裝置舊會話已同步撤銷）！'
                        : '980000 credentials updated (other sessions revoked)!'
                    );
                  } else {
                    showToast(
                      res?.error || (isZh ? '設定失敗，請確認具備有效 980000 會話' : 'Failed — 980000 session required'),
                      'error'
                    );
                  }
                }}
              >
                {isZh ? '儲存最高管理設定' : 'Save 980000 Credentials'}
              </Button3D>
            </div>
          </GlassCard>

          {isSuper && renderTownSeasonCard()}

          {isSuper && (
            <GlassCard className="p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-black text-slate-800 dark:text-white">
                  教師帳號授權名單 (980001 共用 ＋ 980002+ 個人流水號)
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setIsLoadingAccounts(true);
                    listTeacherAccountsForSuperuser(getTeacherRpcToken())
                      .then((r) => { if (r?.ok) setTeacherAccounts(r.accounts || []); })
                      .finally(() => setIsLoadingAccounts(false));
                  }}
                  className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-black text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {isLoadingAccounts ? '載入中...' : '重新整理'}
                </button>
              </div>
              <div className="space-y-2">
                {teacherAccounts.length === 0 ? (
                  <p className="text-xs font-bold text-slate-400 py-4 text-center">
                    尚無帳號資料（或請先於 Supabase SQL Editor 執行 supabase_teacher_accounts.sql）
                  </p>
                ) : (
                  teacherAccounts.map((acc) => (
                    <div
                      key={acc.accountId}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono font-black text-xs text-amber-600 dark:text-amber-400 mr-2">
                          {acc.accountId}
                        </span>
                        <span className="font-black text-sm text-slate-800 dark:text-white">{acc.displayName}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { id: 'pending', label: '待審 (無權限)' },
                          { id: 'basic', label: '輕度 (查閱+3D)' },
                          { id: 'advanced', label: '高級 (含題庫/成績)' },
                          { id: 'disabled', label: '停用' }
                        ].map((tOpt) => (
                          <button
                            key={tOpt.id}
                            type="button"
                            onClick={async () => {
                              const r = await setTeacherAccountTier(getTeacherRpcToken(), acc.accountId, tOpt.id);
                              if (r?.ok) {
                                setTeacherAccounts((prev) =>
                                  prev.map((x) => (x.accountId === acc.accountId ? { ...x, tier: tOpt.id } : x))
                                );
                                showToast(`已更新 ${acc.accountId} 權限為 ${tOpt.label}`);
                              } else {
                                showToast(r?.error || '權限更新失敗', 'error');
                              }
                            }}
                            className={`px-2.5 py-1 rounded-xl text-[11px] font-black border cursor-pointer transition-all ${
                              acc.tier === tOpt.id
                                ? 'bg-indigo-600 border-indigo-400 text-white shadow'
                                : 'bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {tOpt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </GlassCard>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* ── DOMAIN: 學扶館 PRIORI 教師診斷後台 ── */}
      {/* ============================================================ */}
      {activeDomain === 'priori' && (
        <PrioriTeacherDashboard embedded onBack={onBack} />
      )}

      {/* ============================================================ */}
      {/* ── DOMAIN: 3D 霧臺小鎮教師控台與課本任務總覽 ── */}
      {/* ============================================================ */}
      {activeDomain === 'town-3d' && (
        <div className="space-y-4">
          <GlassCard className="p-5 sm:p-6 border-2 border-amber-300/70 dark:border-amber-700/60 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-800 dark:text-white flex items-center gap-2">
                  <Compass className="w-5 h-5 text-amber-500" />
                  <span>{isZh ? '3D 霧臺小鎮課堂管理中心' : '3D Wutai Town Classroom Console'}</span>
                </h3>
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                  {isZh
                    ? '30 人座位教室・5 分鐘限時任務（可附發臨時代金）・教師講授護航與黑名單管理'
                    : '30-seat classroom, 5-min timed quests with optional allowance, and live moderation.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button3D
                  variant="slate"
                  size="sm"
                  onClick={() => (onNavigate ? onNavigate('town') : window.location.assign('?view=town'))}
                >
                  {isZh ? '2D 小鎮預覽 →' : '2D Town →'}
                </Button3D>
                <Button3D
                  variant="amber"
                  size="sm"
                  onClick={() => (onNavigate ? onNavigate('town-3d') : window.location.assign('?view=town-3d'))}
                >
                  {isZh ? '進入 3D 小鎮即時控台 →' : 'Launch 3D Classroom →'}
                </Button3D>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-bold">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div className="text-slate-400">{isZh ? '連線伺服器狀態' : 'Worker Endpoint'}</div>
                <div className="text-slate-800 dark:text-slate-100 mt-1 truncate">
                  {resolveTownWorkerHttpUrl() || (isZh ? '本機離線／30人模擬預覽模式' : 'Local Offline / Sim Mode')}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div className="text-slate-400">{isZh ? '在線容量上限' : 'Room Capacity'}</div>
                <div className="text-slate-800 dark:text-slate-100 mt-1">
                  {isZh ? '學生 30 人 / 總計 50 人 / 閒置 20 分移出' : '30 Students / 50 Total / 20m Idle'}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div className="text-slate-400">{isZh ? '任務與背包規則' : 'Quest & Economy Rules'}</div>
                <div className="text-slate-800 dark:text-slate-100 mt-1">
                  {isZh ? '不開放學生轉帳・交件消耗道具・僅教師背包可丟棄' : 'No coin transfers · Delivered items consumed'}
                </div>
              </div>
            </div>
          </GlassCard>

          {isSuper && renderTownSeasonCard()}

          <GlassCard className="p-5 sm:p-6 space-y-3">
            <h4 className="text-sm font-black text-slate-800 dark:text-white">
              {isZh
                ? `全 8 冊跨建築課本任務樹（共 ${CLASS_QUEST_TEMPLATES.length} 題・進入 3D 教室右上控台即可一鍵派發）`
                : `Books 1–8 Cross-Building Quest Tree (${CLASS_QUEST_TEMPLATES.length} Quests)`}
            </h4>
            <ClassQuestTreePicker />
          </GlassCard>
        </div>
      )}
    </div>
  );
};
