/* global __APP_BUILD_VERSION__ */
import React, { lazy, Suspense, useState, useEffect, useMemo, useRef } from 'react';
import { Header } from './components/Header';
import { Lobby } from './components/Lobby';
import { TeacherHub } from './components/TeacherHub';
import { LeaderboardView } from './components/LeaderboardView';
import { StandardQuiz } from './games/quiz/StandardQuiz';
import { HandwritingGame } from './games/handwriting/HandwritingGame';
import { SpellingGame } from './games/spelling/SpellingGame';
import { SentenceBuilderGame } from './games/sentence/SentenceBuilderGame';
import { MeteorGame } from './games/meteor/MeteorGame';
import { SnakeGame } from './games/snake/SnakeGame';
import { MemoryGameSingle } from './games/memory/MemoryGameSingle';
import { BattleGame } from './games/battle/BattleGame';
import { WordArenaGame } from './games/wordArena/WordArenaGame';
import { DotsAndBoxesGame } from './games/dots/DotsAndBoxesGame';
import { ArcadeHoopsGame } from './games/hoops/ArcadeHoopsGame';
import { WutaiSrpgGame } from './games/srpg/WutaiSrpgGame';
import { CastleWarGame } from './games/castle-war/CastleWarGame';
import { ArcheryRankingGame } from './games/archery-ranking/ArcheryRankingGame';
import { SoccerGame } from './games/soccer/SoccerGame';
import { WutaiQuestGame } from './games/wutai-quest/WutaiQuestGame';
import { AlphabetMazeGame } from './games/maze/AlphabetMazeGame';
import { SwipeCardGame } from './games/swipe/SwipeCardGame';
import { VocabEscapeGame } from './games/escape/VocabEscapeGame';
import { VocabSpotterGame } from './games/spotter/VocabSpotterGame';
import { SpotterTestWorkbench } from './games/spotter/SpotterTestWorkbench';
import { WhackAMoleGame } from './games/mole/WhackAMoleGame';
import { EnglishTeachingStudio } from './features/teaching/EnglishTeachingStudio';
import { AnimalPlaceSlotMachine } from './features/teaching/AnimalPlaceSlotMachine';
import { PhonicsJumpGame } from './features/teaching/PhonicsJumpGame';
import { SayTheWordOnBeatGame } from './features/teaching/SayTheWordOnBeatGame';
import { LiveStudentRoom } from './features/teaching/LiveStudentRoom';
import { resolveLobbySelectedUnits } from './features/teaching/data/curriculumUnits';
import { Portal } from './components/Portal';
import { WutaiTownGame } from './games/town/WutaiTownGame';
import { WutaiTown3DGame } from './games/world3d/WutaiTown3DGame';
import { AvatarShowcaseView } from './games/world3d/AvatarShowcaseView';
import { TextbookViewer } from './components/TextbookViewer';
import { PreloaderShowcase } from './components/PreloaderShowcase';
import { ImageZoomShowcase } from './components/exam/ImageZoomShowcase';
import { LanguageLabHub } from './features/langlab/LanguageLabHub';
import { PureMcqExamView } from './games/exam/PureMcqExamView';
import { PrioriPracticeHub } from './features/priori/PrioriPracticeHub';
import { AiWorkshopDeck } from './features/workshop/AiWorkshopDeck';
import { TeacherAuthModal } from './components/TeacherAuthModal';
import { StudentProfileModal } from './components/StudentProfileModal';
import { DailyAdventureModal } from './components/DailyAdventureModal';
import { DailyAdventureFloatingPill } from './components/DailyAdventureFloatingPill';
import { DailyAdventureGuideOverlay } from './components/DailyAdventureGuideOverlay';
import { InactivityGuard } from './components/common/InactivityGuard';
import { useI18n } from './context/I18nContext';
import { useTheme } from './context/ThemeContext';
import { useStudent } from './context/StudentContext';
import { DAILY_ADVENTURE_TASK_COUNT, getLocalDateKey } from './utils/dailyAdventureHelper';
import { isSuperuserSession } from './services/teacherAuthService';
import { fetchWordsFromDb } from './services/supabase';
import { soundEngine } from './services/audio';

const ClawPreview = lazy(() => import('./features/teaching/claw/ClawActivity'));
const WordPushPreview = lazy(() => import('./features/teaching/push/PushActivity'));
const WutaiMartGame = lazy(() => import('./games/wutai-mart/WutaiMartGame'));
const SunsetArena = lazy(() => import('./games/skyline/SunsetArena'));
const WutaiHavenLab = lazy(() => import('./games/haven/WutaiHavenLab'));

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
    this.clickCount = 0;
    this.clickTimer = null;
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
  }
  handleIconClick = () => {
    this.clickCount += 1;
    if (this.clickTimer) clearTimeout(this.clickTimer);
    this.clickTimer = setTimeout(() => { this.clickCount = 0; }, 2000);
    if (this.clickCount >= 5) {
      this.clickCount = 0;
      this.setState({ hasError: false });
      if (this.props.onOpenTeacherHub) this.props.onOpenTeacherHub();
    }
  };
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center animate-fadeIn">
          <div className="max-w-md w-full p-6 bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700">
            <div
              onClick={this.handleIconClick}
              className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-amber-100 dark:bg-amber-950/50 flex items-center justify-center text-amber-600 dark:text-amber-400 text-2xl font-black cursor-pointer select-none active:scale-95 transition-transform"
              title="點擊 5 次啟動後台備援"
            >
              ⚠️
            </div>
            <h2 className="text-xl font-heading font-black text-slate-800 dark:text-slate-100 mb-2">
              畫面載入遇到小插曲
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-6 font-bold">
              請點擊下方按鈕，系統將自動為您重整並返回單字學習館
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false });
                if (this.props.onReset) this.props.onReset();
              }}
              className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-sm transition-all shadow-md active:scale-95 cursor-pointer"
            >
              🔄 返回單字學習館
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const { lang, setLang } = useI18n();
  const { isDark, toggleTheme } = useTheme();
  const {
    currentStudent,
    isLoggedIn,
    isLoading: isStudentLoading,
    isModalOpen,
    openModal,
    coins,
    spendCoins,
    dailyAdventureState,
    startDailyAdventureSession
  } = useStudent();
  const [arcivillaPassTick, setArcivillaPassTick] = useState(0);
  const [hideGlobalHeader, setHideGlobalHeader] = useState(false);

  const [isDailyAdvModalOpen, setIsDailyAdvModalOpen] = useState(false);
  const pendingDailyTaskRef = useRef(null);

  const resolveViewFromUrl = () => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('join')) return 'battle';

      const viewParam = (urlParams.get('view') || '').toLowerCase();
      const path = window.location.pathname.toLowerCase().replace(/^\/+|\/+$/g, '');
      const target = viewParam || path;

      if (!target || target === 'home' || target === 'portal') return 'portal';
      if (target === 'vocab' || target === 'lobby') return 'lobby';
      if (ClawPreview && target === 'claw') return 'claw';
      if (WordPushPreview && target === 'word-push') return 'word-push';

      const VALID_VIEWS = [
        'phonics', 'teaching', 'slot-machine', 'phonics-jump', 'say-on-beat', 'live', 'lobby', 'town', 'town-3d', 'avatar-preview', 'textbook', 'langlab', 'mcq-exam', 'priori', 'workshop',
        'escape', 'spotter', 'spotter-test', 'maze', 'memory', 'srpg',
        'mole', 'swipe', 'meteor', 'snake', 'hoops', 'castle-war', 'archery-ranking', 'soccer', 'sunset-city', 'wutai-quest', 'wutai-mart', 'sentence', 'spelling', 'handwriting',
        'battle', 'word-arena', 'dots', 'leaderboard', 'teacher-hub', 'preloader-showcase', 'loader-showcase', 'zoom-showcase', 'haven-lab'
      ];
      if (VALID_VIEWS.includes(target)) return target;
      if (target.startsWith('quiz-')) return target;
    } catch (e) {}
    return 'portal';
  };

  const [currentView, setCurrentView] = useState(resolveViewFromUrl);
  const [town3dInitialScene, setTown3dInitialScene] = useState('wutai');
  const lastVersionCheckRef = useRef(0);

  // Home/Lobby silent auto-alignment with latest deployed /version.json (0 API/Worker cost)
  useEffect(() => {
    if (import.meta.env.DEV) return undefined;
    if (currentView !== 'portal' && currentView !== 'lobby') return undefined;
    const localBuildVer = typeof __APP_BUILD_VERSION__ !== 'undefined' ? String(__APP_BUILD_VERSION__) : '';
    if (!localBuildVer) return undefined;

    const checkLatestVersion = async () => {
      const now = Date.now();
      if (now - lastVersionCheckRef.current < 30000) return;
      lastVersionCheckRef.current = now;
      try {
        const resp = await fetch(`/version.json?t=${now}`, { cache: 'no-store' });
        if (!resp.ok) return;
        const data = await resp.json();
        const remoteVer = String(data?.v || '').trim();
        if (!remoteVer || remoteVer === localBuildVer) return;
        if (sessionStorage.getItem('wutai_auto_reload_v') === remoteVer) return;
        sessionStorage.setItem('wutai_auto_reload_v', remoteVer);
        window.location.reload();
      } catch {}
    };

    checkLatestVersion();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkLatestVersion();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [currentView]);

  const [words, setWords] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(true);

  const resolveAlphaParams = (urlParams, isAbc) => {
    if (!isAbc) return { alphaMode: null, alphaGrade: null };
    const rawGrade = urlParams.get('alphaGrade') || urlParams.get('grade');
    const alphaGrade = rawGrade === '2' ? 2 : 1;
    const rawMode = urlParams.get('alphaMode');
    const alphaMode = ['upper', 'lower', 'mixed'].includes(rawMode)
      ? rawMode
      : (alphaGrade === 2 ? 'lower' : 'upper');
    return { alphaMode, alphaGrade };
  };

  // 測驗出題設定 (預設純選定範圍誘答，支援 URL ?units= / ?book= 直接帶入初始化)
  const [settings, setSettings] = useState(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const unitsParam = urlParams.get('units');
      if (unitsParam) {
        const parsedUnits = unitsParam.split(',').map(s => s.trim()).filter(Boolean);
        if (parsedUnits.length > 0) {
          const isAbc = parsedUnits.includes('abc');
          const { alphaMode, alphaGrade } = resolveAlphaParams(urlParams, isAbc);
          return {
            selectedUnits: parsedUnits,
            count: '20',
            distractorMode: 'strict',
            selectedBook: urlParams.get('book') || (isAbc ? 'abc' : parsedUnits[0].split('-')[0]),
            alphaMode,
            alphaGrade,
            forceWordMode: urlParams.get('from') === 'teaching' && urlParams.get('mode') === 'word'
          };
        }
      }
      const b = urlParams.get('book');
      if (b) {
        const isAbc = b.toLowerCase() === 'abc';
        const normBook = isAbc ? 'abc' : b;
        const { alphaMode, alphaGrade } = resolveAlphaParams(urlParams, isAbc);
        return {
          selectedUnits: isAbc ? ['abc'] : [`${normBook}-1`, `${normBook}-2`],
          count: '20',
          distractorMode: 'strict',
          selectedBook: normBook,
          alphaMode,
          alphaGrade,
          forceWordMode: false
        };
      }
      return {
        selectedUnits: [],
        count: '20',
        distractorMode: 'strict',
        forceWordMode: urlParams.get('from') === 'teaching' && urlParams.get('mode') === 'word'
      };
    } catch (e) {}
    return {
      selectedUnits: [],
      count: '20',
      distractorMode: 'strict',
      forceWordMode: false
    };
  });

  const [autoJoinCode, setAutoJoinCode] = useState(null);
  const [returnToTeaching, setReturnToTeaching] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('from') === 'teaching';
    } catch {
      return false;
    }
  });
  const [teachingReturnContext, setTeachingReturnContext] = useState(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('from') !== 'teaching') return null;
      return {
        book: urlParams.get('tBook') || urlParams.get('book') || '3',
        unit: urlParams.get('tUnit') ?? '0',
        tab: urlParams.get('tTab') || 'phonics',
      };
    } catch {
      return null;
    }
  });
  const [initialPrioriPaper] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('paper') || null;
    } catch {
      return null;
    }
  });

  const loadWords = async () => {
    setIsLoading(true);
    try {
      const data = await fetchWordsFromDb();
      setWords(data);
      setIsOnline(true);
    } catch (e) {
      setIsOnline(false);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // Players and the read-only projector use the room's snapshot, not a second
    // download of the entire word bank on every classroom device.
    if (ClawPreview) {
      const params = new URLSearchParams(window.location.search);
      if (params.get('view') === 'claw' && params.has('room') && (params.has('clawJoin') || params.has('screen'))) {
        setIsLoading(false);
        return;
      }
      if (params.get('view') === 'word-push' && params.has('room') && (params.has('pushJoin') || params.has('pushTeacher') || params.has('screen'))) {
        setIsLoading(false);
        return;
      }
    }
    loadWords();

    try {
      const urlParams = new URLSearchParams(window.location.search);
      const joinParam = urlParams.get('join');
      if (joinParam) {
        setAutoJoinCode(joinParam);
        setCurrentView('battle');
      }
    } catch (e) {}
  }, []);

  // 監聽瀏覽器上一頁/下一頁返回事件 (POPSTATE)
  useEffect(() => {
    const handlePopState = (e) => {
      try {
        if (e.state?.view) {
          setCurrentView(e.state.view);
        } else {
          setCurrentView(resolveViewFromUrl());
        }
        const urlParams = new URLSearchParams(window.location.search);
        const fromTeaching =
          e.state?.queryParams?.from === 'teaching' || urlParams.get('from') === 'teaching';
        const nextForceWord =
          fromTeaching && ((e.state?.queryParams?.mode || urlParams.get('mode')) === 'word');

        if (fromTeaching) {
          setReturnToTeaching(true);
          setTeachingReturnContext(
            e.state?.teachingContext || {
              book: e.state?.queryParams?.tBook || urlParams.get('tBook') || urlParams.get('book') || '3',
              unit: e.state?.queryParams?.tUnit ?? urlParams.get('tUnit') ?? '0',
              tab: e.state?.queryParams?.tTab || urlParams.get('tTab') || 'phonics',
            }
          );
        } else {
          setReturnToTeaching(false);
          setTeachingReturnContext(null);
        }

        const unitsParam = urlParams.get('units');
        if (unitsParam) {
          const parsedUnits = unitsParam.split(',').map(s => s.trim()).filter(Boolean);
          if (parsedUnits.length > 0) {
            const isAbc = parsedUnits.includes('abc');
            const { alphaMode, alphaGrade } = resolveAlphaParams(urlParams, isAbc);
            setSettings(prev => ({
              ...prev,
              selectedUnits: parsedUnits,
              selectedBook: urlParams.get('book') || (isAbc ? 'abc' : parsedUnits[0].split('-')[0]),
              alphaMode,
              alphaGrade,
              forceWordMode: nextForceWord
            }));
            return;
          }
        }
        const b = urlParams.get('book');
        if (b) {
          const isAbc = b.toLowerCase() === 'abc';
          const normBook = isAbc ? 'abc' : b;
          const { alphaMode, alphaGrade } = resolveAlphaParams(urlParams, isAbc);
          setSettings(prev => ({
            ...prev,
            selectedUnits: isAbc ? ['abc'] : [`${normBook}-1`, `${normBook}-2`],
            selectedBook: normBook,
            alphaMode,
            alphaGrade,
            forceWordMode: nextForceWord
          }));
          return;
        }
        setSettings(prev => ({
          ...prev,
          forceWordMode: nextForceWord
        }));
      } catch (e) {}
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // 榮譽榜資格判斷：低年級 abc 模式直接合格；中高年級僅能選同冊且超過 20 字或 2 單元以上
  const qualifyingBook = useMemo(() => {
    if (!settings.selectedUnits || settings.selectedUnits.length === 0) return null;

    // 低年級 Aa 字母全套模式直接認可為合格冊別 'abc'
    if (settings.selectedUnits.includes('abc') || settings.alphaMode) {
      return 'abc';
    }

    const selectedBooks = [...new Set(settings.selectedUnits.map(u => u.split('-')[0]))];
    // 條件 1：僅能選同冊
    if (selectedBooks.length !== 1) return null;

    const book = selectedBooks[0];
    const selectedUnitsCount = settings.selectedUnits.length;
    const selectedWordsCount = words.filter(w =>
      settings.selectedUnits.includes(`${w.book}-${w.lesson}`)
    ).length;

    // 條件 2 (三擇一滿足即可)：
    // A. 超過 20 字 (selectedWordsCount >= 20)
    // B. 包含兩個以上的正常單元 (selectedUnitsCount >= 2)
    // C. 全冊 / 複習單元標記 (-all / -review / -review1 / -review2)
    const hasEnoughWords = selectedWordsCount >= 20;
    const hasEnoughUnits = selectedUnitsCount >= 2;
    const isWholeBookOrReviewToken = settings.selectedUnits.some(
      u => /-(all|review[12]?)$/i.test(String(u).trim())
    );

    if (!hasEnoughWords && !hasEnoughUnits && !isWholeBookOrReviewToken) return null;

    return book;
  }, [settings.selectedUnits, words]);

  const [isTeacherAuthOpen, setIsTeacherAuthOpen] = useState(false);
  const [teacherAuthMode, setTeacherAuthMode] = useState('teacher');
  const [teacherHubSection, setTeacherHubSection] = useState(() => {
    try {
      const sec = new URLSearchParams(window.location.search).get('section');
      return sec || 'vocab';
    } catch {
      return 'vocab';
    }
  });
  const [teacherHubReturnView, setTeacherHubReturnView] = useState('lobby');
  const currentViewRef = React.useRef(currentView);
  currentViewRef.current = currentView;
  const currentStudentRef = React.useRef(currentStudent);
  currentStudentRef.current = currentStudent;

  const resolveTeacherSectionForView = (viewName) => {
    if (viewName === 'town-3d' || viewName === 'town') return 'town-3d';
    if (viewName === 'priori') return 'priori';
    if (viewName === 'mcq-exam') return 'exam';
    return 'vocab';
  };

  const handleOpenTeacherHub = (sectionHint = null, options = {}) => {
    const activeView = currentViewRef.current;
    const requestedMode = options?.mode === 'superuser' ? 'superuser' : 'teacher';
    const activeSid = String(currentStudentRef.current?.student_id || '');
    const resolvedSection = (typeof sectionHint === 'string' && sectionHint)
      ? sectionHint
      : resolveTeacherSectionForView(activeView);
    setTeacherHubSection(resolvedSection);
    if (activeView && activeView !== 'teacher-hub') {
      setTeacherHubReturnView(activeView);
    }

    if (requestedMode === 'superuser') {
      if (isSuperuserSession() && activeSid === '980000') {
        handleNavigate('teacher-hub', resolvedSection !== 'vocab' ? { section: resolvedSection } : null);
      } else {
        setTeacherAuthMode('superuser');
        setIsTeacherAuthOpen(true);
      }
      return;
    }

    const isAuthed = sessionStorage.getItem('wutai_teacher_authed') === 'true';
    const canReuseSession = isAuthed && (
      !isSuperuserSession() || (options?.allowActiveSuperuser === true && activeSid === '980000')
    );
    if (canReuseSession) {
      handleNavigate('teacher-hub', resolvedSection !== 'vocab' ? { section: resolvedSection } : null);
    } else {
      setTeacherAuthMode('teacher');
      setIsTeacherAuthOpen(true);
    }
  };

  const handleNavigate = (view, queryParams = null, historyExtra = null) => {
    soundEngine.init();
    if (view !== 'town-3d') {
      setTown3dInitialScene('wutai');
    }
    if (view === 'portal' || view === 'lobby' || view === 'phonics' || view === 'teaching') {
      if (view !== 'lobby') {
        setReturnToTeaching(false);
        setTeachingReturnContext(null);
      }
      setSettings((prev) => {
        if (!prev.forceWordMode && !prev.dailyAdventureQuick) return prev;
        return {
          ...prev,
          ...(view !== 'lobby' ? { forceWordMode: false } : {}),
          dailyAdventureQuick: false,
          dailyAdventureTaskId: null,
          ...(prev.dailyAdventureQuick ? { count: 10 } : {})
        };
      });
    }
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      let targetPath = '/';
      if (view === 'portal') targetPath = '/';
      else if (view === 'lobby') targetPath = '/vocab';
      else targetPath = `/${view}`;

      let targetUrl = targetPath;
      if (queryParams && typeof queryParams === 'object') {
        const searchParams = new URLSearchParams();
        Object.entries(queryParams).forEach(([k, v]) => {
          if (v !== undefined && v !== null && String(v) !== '') {
            searchParams.set(k, String(v));
          }
        });
        const qs = searchParams.toString();
        if (qs) targetUrl = `${targetPath}?${qs}`;
      }

      if (`${window.location.pathname}${window.location.search}` !== targetUrl) {
        window.history.pushState({ view, queryParams, ...(historyExtra || {}) }, '', targetUrl);
      }
    } catch (e) {}
  };

  // ── 全域快捷鍵：Ctrl+Shift+A 僅供 980000 超級使用者；Ctrl+Alt+T/M 供一般教師 ──
  useEffect(() => {
    const handleKeyDown = (e) => {
      const isModifier = e.ctrlKey || e.metaKey;
      const k = String(e.key || '').toLowerCase();
      if (isModifier && e.shiftKey && k === 'a') {
        e.preventDefault();
        handleOpenTeacherHub(null, { mode: 'superuser' });
      } else if (isModifier && e.altKey && (k === 't' || k === 'm')) {
        e.preventDefault();
        handleOpenTeacherHub(null, { mode: 'teacher' });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.openAdminHub = handleOpenTeacherHub;
    window.__openTeacherHub = handleOpenTeacherHub;
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      delete window.openAdminHub;
      delete window.__openTeacherHub;
    };
  }, []);

  const handleReturnToTeaching = () => {
    let ctx = teachingReturnContext;
    if (!ctx) {
      try {
        const raw = sessionStorage.getItem('wutai_teaching_state_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            ctx = {
              book: parsed.selectedBook || '3',
              unit: parsed.selectedUnit ?? '0',
              tab: parsed.activeTab || 'phonics',
            };
          }
        }
      } catch {}
    }
    const targetCtx = ctx || { book: '3', unit: '0', tab: 'phonics' };
    handleNavigate('teaching', {
      book: targetCtx.book,
      unit: targetCtx.unit,
      tab: targetCtx.tab,
    });
  };

  const handleLaunchGameFromTeaching = (
    targetView,
    { book = '3', unit = '0', tab = 'phonics', mode = 'word', openInNewTab = false } = {}
  ) => {
    const rawBook = String(book || '3');
    const rawUnit = String(unit ?? '0');
    const rawTab = String(tab || 'phonics');
    const isFreeBook = rawBook === 'free';
    const isAlphaHandwriting = targetView === 'handwriting' && mode === 'alphabet';
    const forceWordMode = targetView === 'handwriting' && !isAlphaHandwriting;
    const returnCtx = { book: rawBook, unit: rawUnit, tab: rawTab };

    const queryParams = {
      from: 'teaching',
      tBook: rawBook,
      tUnit: rawUnit,
      tTab: rawTab,
    };

    let nextSettingsPatch = null;

    if (isAlphaHandwriting) {
      queryParams.units = 'abc';
      queryParams.book = 'abc';
      queryParams.alphaMode = 'mixed';
      queryParams.alphaGrade = 1;
      nextSettingsPatch = {
        selectedUnits: ['abc'],
        selectedBook: 'abc',
        alphaMode: 'mixed',
        alphaGrade: 1,
        forceWordMode: false,
      };
    } else if (isFreeBook) {
      if (forceWordMode) {
        queryParams.mode = 'word';
      }
      nextSettingsPatch = {
        selectedUnits: [],
        selectedBook: null,
        alphaMode: null,
        alphaGrade: null,
        forceWordMode,
      };
    } else {
      const targetUnits = resolveLobbySelectedUnits(rawBook, rawUnit, words);
      queryParams.units = targetUnits.join(',');
      queryParams.book = rawBook;
      if (forceWordMode) {
        queryParams.mode = 'word';
      }
      nextSettingsPatch = {
        selectedUnits: targetUnits,
        selectedBook: rawBook,
        alphaMode: null,
        alphaGrade: null,
        forceWordMode,
      };
    }

    if (openInNewTab) {
      const qs = new URLSearchParams({ view: targetView, ...queryParams }).toString();
      window.open(`/?${qs}`, '_blank', 'noopener,noreferrer');
      return;
    }

    setSettings((prev) => ({
      ...prev,
      ...nextSettingsPatch,
    }));
    setTeachingReturnContext(returnCtx);
    setReturnToTeaching(true);
    handleNavigate(targetView, queryParams, { teachingContext: returnCtx });
  };

  const handleLaunchDailyAdventure = (task) => {
    if (!task) return;
    if (!isLoggedIn) {
      pendingDailyTaskRef.current = task;
      openModal();
      return;
    }

    startDailyAdventureSession(task);

    if (task.category === 'game') {
      const scope = task.autoScope || {};
      const nextSelectedUnits = Array.isArray(scope.selectedUnits) && scope.selectedUnits.length > 0
        ? scope.selectedUnits
        : ['1-0', '1-1', '1-2', '1-3', '1-4', '1-festival'];

      setSettings((prev) => ({
        ...prev,
        selectedUnits: nextSelectedUnits,
        alphaMode: scope.alphaMode || prev?.alphaMode || 'mixed',
        alphaGrade: scope.alphaGrade || prev?.alphaGrade || 1,
        count: 3,
        questionCount: 3,
        dailyAdventureTaskId: task.id,
        dailyAdventureQuick: true
      }));
      handleNavigate(task.targetView);
      return;
    }

    handleNavigate(task.targetView);
  };

  // 1. 登入完成後，若有待啟動的今日冒險任務，自動接續跳轉
  useEffect(() => {
    if (isLoggedIn && pendingDailyTaskRef.current) {
      const taskToRun = pendingDailyTaskRef.current;
      pendingDailyTaskRef.current = null;
      handleLaunchDailyAdventure(taskToRun);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn]);

  // 2. 首頁未登入自動跳出一次登入視窗（僅在純首頁且本分頁尚未彈過時觸發）
  useEffect(() => {
    if (isStudentLoading || currentView !== 'portal' || isLoggedIn || isModalOpen) return;
    try {
      const hasUrlView = new URLSearchParams(window.location.search).has('view');
      if (hasUrlView) return;
      if (sessionStorage.getItem('wutai_portal_login_prompted') === '1') return;
      sessionStorage.setItem('wutai_portal_login_prompted', '1');
      openModal();
    } catch {
      // ignore storage error
    }
  }, [isStudentLoading, currentView, isLoggedIn, isModalOpen, openModal]);

  // 3. 已登入學生每日首次進首頁且任務未全完成時，彈出一次「今日冒險任務」開門彈窗
  useEffect(() => {
    if (isStudentLoading || currentView !== 'portal' || !isLoggedIn || isModalOpen) return;
    const completedCount = (dailyAdventureState?.completedIds || []).length;
    if (completedCount >= DAILY_ADVENTURE_TASK_COUNT) return;
    try {
      const todayKey = getLocalDateKey();
      const sid = String(currentStudent?.student_id || 'guest');
      const seenKey = `wutai_daily_adv_modal_seen_${todayKey}_${sid}`;
      if (localStorage.getItem(seenKey) === '1') return;
      localStorage.setItem(seenKey, '1');
      setIsDailyAdvModalOpen(true);
    } catch {
      // ignore storage error
    }
  }, [isStudentLoading, currentView, isLoggedIn, isModalOpen, dailyAdventureState, currentStudent?.student_id]);

  if (ClawPreview && currentView === 'claw') {
    return <ErrorBoundary><Suspense fallback={null}><ClawPreview words={words} onBack={() => handleNavigate('teaching')} /></Suspense></ErrorBoundary>;
  }
  if (WordPushPreview && currentView === 'word-push') {
    return <ErrorBoundary><Suspense fallback={null}><WordPushPreview words={words} onBack={() => handleNavigate('teaching')} /></Suspense></ErrorBoundary>;
  }

  // 當處於單字學習遊戲或大廳且單字尚未同步完成時顯示輕量載入動畫
  if (isLoading && words.length === 0 && currentView !== 'portal' && currentView !== 'phonics' && currentView !== 'teaching' && currentView !== 'slot-machine' && currentView !== 'phonics-jump' && currentView !== 'say-on-beat' && currentView !== 'live' && currentView !== 'textbook' && currentView !== 'langlab' && currentView !== 'town' && currentView !== 'town-3d' && currentView !== 'avatar-preview' && currentView !== 'mcq-exam' && currentView !== 'priori' && currentView !== 'workshop') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin mb-4" />
        <h2 className="text-xl font-heading font-black text-slate-700 dark:text-slate-200">
          正在同步雲端單字庫...
        </h2>
        <p className="text-xs font-bold text-slate-400 mt-1">
          Wutai English Adventure World Loading
        </p>
      </div>
    );
  }

  const handleGoParent = () => {
    // 依層級關係精確返回上一層：
    // 若當前在單字學習館大廳 (lobby)、英語教學館 (phonics/teaching/live)、小鎮 (town)、電子書 (textbook)、聽說館 (langlab)、題庫檢定館 (mcq-exam) 或學習扶助練習館 (priori)，上一層為學習宇宙首頁 (portal)
    if (currentView === 'lobby' || currentView === 'phonics' || currentView === 'teaching' || currentView === 'slot-machine' || currentView === 'phonics-jump' || currentView === 'say-on-beat' || currentView === 'live' || currentView === 'town' || currentView === 'town-3d' || currentView === 'avatar-preview' || currentView === 'textbook' || currentView === 'langlab' || currentView === 'mcq-exam' || currentView === 'priori') {
      handleNavigate('portal');
    } else if (currentView !== 'portal') {
      // 若當前在任何單字遊戲、字母迷宮、排行榜或教師後台，上一層為單字學習館 (lobby)
      handleNavigate('lobby');
    }
  };

  return (
    <div className="min-h-screen flex flex-col transition-colors duration-300">
      {/* 全域統一導覽列 (大廳、排行榜、打地鼠、句型積木工坊、英語教學館、即時連線室、課本題庫檢定館與學習扶助練習館擁有專屬零干擾頂欄，其餘頁面維持標準 Header) */}
      {!hideGlobalHeader && currentView !== 'lobby' && currentView !== 'leaderboard' && currentView !== 'mole' && currentView !== 'sentence' && currentView !== 'mcq-exam' && currentView !== 'priori' && currentView !== 'phonics' && currentView !== 'teaching' && currentView !== 'slot-machine' && currentView !== 'phonics-jump' && currentView !== 'say-on-beat' && currentView !== 'live' && currentView !== 'town-3d' && currentView !== 'avatar-preview' && currentView !== 'workshop' && currentView !== 'word-arena' && currentView !== 'dots' && currentView !== 'hoops' && currentView !== 'srpg' && currentView !== 'castle-war' && currentView !== 'archery-ranking' && currentView !== 'sunset-city' && currentView !== 'soccer' && currentView !== 'wutai-quest' && currentView !== 'wutai-mart' && currentView !== 'haven-lab' && (
        <Header
          onOpenTeacherHub={handleOpenTeacherHub}
          onOpenLeaderboard={() => handleNavigate('leaderboard')}
          onOpenPhonics={() => handleNavigate('phonics')}
          onGoParent={handleGoParent}
          onGoHome={() => handleNavigate('portal')}
          currentView={currentView}
          isOnline={isOnline}
        />
      )}

      {/* 畫面路由視圖切換 (含全域安全防護熔斷) */}
      <main className="flex-1 flex flex-col">
        <ErrorBoundary
          onReset={() => handleNavigate(currentView === 'portal' || currentView === 'phonics' || currentView === 'teaching' || currentView === 'priori' ? 'portal' : 'lobby')}
          onOpenTeacherHub={handleOpenTeacherHub}
        >
          {currentView === 'portal' && (
            <Portal
              onNavigate={handleNavigate}
              onOpenLeaderboard={() => handleNavigate('leaderboard')}
              onOpenTeacherHub={handleOpenTeacherHub}
              onOpenSuperuserGate={() => handleOpenTeacherHub(null, { mode: 'superuser' })}
              onLaunchDailyAdventure={handleLaunchDailyAdventure}
              wordsCount={words.length}
            />
          )}

          {currentView === 'lobby' && (
            <Lobby
              words={words}
              settings={settings}
              setSettings={setSettings}
              onNavigate={handleNavigate}
              onOpenLeaderboard={() => handleNavigate('leaderboard')}
              onOpenTeacherHub={handleOpenTeacherHub}
              qualifyingBook={qualifyingBook}
              returnToTeaching={returnToTeaching}
              onReturnToTeaching={handleReturnToTeaching}
            />
          )}

          {currentView === 'teacher-hub' && (
            <TeacherHub
              words={words}
              initialSection={teacherHubSection}
              onBack={() => handleNavigate(teacherHubReturnView || 'lobby')}
              onNavigate={handleNavigate}
              onRefreshWords={loadWords}
              onOpenShowcase={() => handleNavigate('preloader-showcase')}
              onOpenZoomShowcase={() => handleNavigate('zoom-showcase')}
            />
          )}

          {currentView === 'zoom-showcase' && (
            <ImageZoomShowcase
              onBack={() => {
                if (sessionStorage.getItem('wutai_teacher_authed') === 'true') {
                  handleNavigate('teacher-hub');
                } else {
                  handleNavigate('lobby');
                }
              }}
            />
          )}

          {(currentView === 'preloader-showcase' || currentView === 'loader-showcase' || currentView === 'preloader-preview') && (
            <PreloaderShowcase
              onBack={() => {
                if (sessionStorage.getItem('wutai_teacher_authed') === 'true') {
                  handleNavigate('teacher-hub');
                } else {
                  handleNavigate('lobby');
                }
              }}
            />
          )}

          {currentView === 'haven-lab' && (() => {
            const sid = currentStudent?.student_id || '';
            const isGuest = !isLoggedIn || !sid || sid === 'guest' || sid === '999999';
            const isTeacher = /^9800\d{2}$/.test(sid);
            const passKey = `arcivilla_pass_until_${sid}`;
            let passUntil = 0;
            if (!isGuest && !isTeacher) {
              try {
                passUntil = Number(localStorage.getItem(passKey) || 0);
              } catch {
                passUntil = 0;
              }
            }
            const passLocked = !isGuest && !isTeacher && arcivillaPassTick >= 0 && Date.now() >= passUntil;
            return (
              <Suspense
                fallback={
                  <div className="h-[100dvh] w-full flex items-center justify-center bg-[#EFECE0] text-stone-700 font-bold">
                    Loading ArciVilla...
                  </div>
                }
              >
                <WutaiHavenLab
                  onBack={() => handleNavigate('portal')}
                  islandSize={isGuest ? 10 : 14}
                  isGuestMode={isGuest}
                  passLocked={passLocked}
                  coinBalance={typeof coins === 'number' ? coins : (currentStudent?.coins || 0)}
                  passCost={20}
                  onPurchasePass={async () => {
                    const ok = await spendCoins(20);
                    if (!ok) return false;
                    try {
                      localStorage.setItem(passKey, String(Date.now() + 24 * 60 * 60 * 1000));
                    } catch {
                      // ignore storage error
                    }
                    setArcivillaPassTick((t) => t + 1);
                    return true;
                  }}
                />
              </Suspense>
            );
          })()}

          {currentView === 'leaderboard' && (
            <LeaderboardView
              words={words}
              onBack={() => handleNavigate('lobby')}
              onOpenTeacherHub={handleOpenTeacherHub}
              onNavigateActivity={(item) => {
                if (item?.targetView) handleNavigate(item.targetView);
              }}
            />
          )}

          {currentView.startsWith('quiz-') && (
            <StandardQuiz
              mode={currentView}
              settings={settings}
              words={words}
              qualifyingBook={qualifyingBook}
              onBack={() => handleNavigate('lobby')}
            />
          )}

          {currentView === 'sentence' && (
            <SentenceBuilderGame
              settings={settings}
              qualifyingBook={qualifyingBook}
              returnToTeaching={returnToTeaching}
              onBack={() => (returnToTeaching ? handleReturnToTeaching() : handleNavigate('lobby'))}
            />
          )}

          {currentView === 'spelling' && (
            <SpellingGame
              settings={settings}
              words={words}
              qualifyingBook={qualifyingBook}
              onBack={() => handleNavigate('lobby')}
            />
          )}

          {currentView === 'meteor' && (
            <MeteorGame
              settings={settings}
              words={words}
              qualifyingBook={qualifyingBook}
              onBack={() => handleNavigate('lobby')}
            />
          )}

          {currentView === 'snake' && (
            <SnakeGame
              settings={settings}
              words={words}
              qualifyingBook={qualifyingBook}
              onBack={() => handleNavigate('lobby')}
            />
          )}

          {currentView === 'memory' && (
            <MemoryGameSingle
              settings={settings}
              words={words}
              qualifyingBook={qualifyingBook}
              onBack={() => handleNavigate('lobby')}
            />
          )}

          {currentView === 'maze' && (
            <AlphabetMazeGame
              settings={settings}
              qualifyingBook={qualifyingBook}
              onBack={() => handleNavigate('lobby')}
            />
          )}

          {currentView === 'swipe' && (
            <SwipeCardGame
              settings={settings}
              words={words}
              qualifyingBook={qualifyingBook}
              onBack={() => handleNavigate('lobby')}
            />
          )}

          {currentView === 'escape' && (
            <VocabEscapeGame
              settings={settings}
              words={words}
              qualifyingBook={qualifyingBook}
              onBack={() => handleNavigate('lobby')}
            />
          )}

          {currentView === 'spotter' && (
            <VocabSpotterGame
              settings={settings}
              words={words}
              qualifyingBook={qualifyingBook}
              onBack={() => handleNavigate('lobby')}
              onOpenWorkbench={() => handleNavigate('spotter-test')}
            />
          )}

          {currentView === 'spotter-test' && (
            <SpotterTestWorkbench
              onBack={() => handleNavigate('spotter')}
            />
          )}

          {currentView === 'mole' && (
            <WhackAMoleGame
              settings={settings}
              words={words}
              qualifyingBook={qualifyingBook}
              onBack={() => handleNavigate('lobby')}
            />
          )}

          {currentView === 'battle' && (
            <BattleGame
              settings={settings}
              setSettings={setSettings}
              words={words}
              autoJoinCode={autoJoinCode}
              onHideHeader={setHideGlobalHeader}
              onBack={() => {
                setHideGlobalHeader(false);
                setAutoJoinCode(null);
                handleNavigate('lobby');
              }}
            />
          )}

          {currentView === 'dots' && (
            <DotsAndBoxesGame
              words={words}
              settings={settings}
              onBack={() => handleNavigate('lobby')}
            />
          )}

          {currentView === 'srpg' && (
            <WutaiSrpgGame
              words={words}
              settings={{ ...settings, qualifyingBook }}
              onBack={() => handleNavigate('lobby')}
            />
          )}

          {currentView === 'word-arena' && (
            <WordArenaGame
              words={words}
              settings={settings}
              qualifyingBook={qualifyingBook}
              initialMode={(() => {
                try {
                  const urlMode = new URLSearchParams(window.location.search).get('mode');
                  if (urlMode === '1p' || urlMode === '2p') return urlMode;
                  return localStorage.getItem('wutai_word_arena_mode') || '1p';
                } catch {
                  return '1p';
                }
              })()}
              onBack={() => handleNavigate('lobby')}
            />
          )}

          {currentView === 'hoops' && (
            <ArcadeHoopsGame
              words={words}
              settings={settings}
              qualifyingBook={qualifyingBook}
              initialVariant={(() => {
                try {
                  const urlVar = new URLSearchParams(window.location.search).get('variant');
                  if (urlVar === 'classic' || urlVar === 'frenzy') return urlVar;
                  return localStorage.getItem('wutai_hoops_variant') || 'classic';
                } catch {
                  return 'classic';
                }
              })()}
              onBack={() => handleNavigate('lobby')}
            />
          )}

          {currentView === 'castle-war' && (
            <CastleWarGame
              words={words}
              settings={settings}
              qualifyingBook={qualifyingBook}
              onBack={() => handleNavigate('lobby')}
            />
          )}

          {currentView === 'archery-ranking' && (
            <ArcheryRankingGame
              words={words}
              settings={settings}
              qualifyingBook={qualifyingBook}
              onBack={() => handleNavigate('lobby')}
            />
          )}

          {currentView === 'sunset-city' && (
            <Suspense fallback={<div className="fixed inset-0 grid place-items-center bg-slate-950 font-bold text-amber-300">SUNSET CITY</div>}>
              <SunsetArena
                words={words}
                settings={settings}
                qualifyingBook={qualifyingBook}
                isWordsLoading={isLoading}
                onBack={() => handleNavigate('lobby', { section: 'speed' })}
              />
            </Suspense>
          )}

          {currentView === 'soccer' && (
            <SoccerGame
              words={words}
              settings={settings}
              qualifyingBook={qualifyingBook}
              onBack={() => handleNavigate('lobby')}
            />
          )}

          {currentView === 'wutai-quest' && (
            <WutaiQuestGame
              settings={settings}
              qualifyingBook={qualifyingBook}
              onBack={() => handleNavigate('lobby')}
            />
          )}

          {currentView === 'wutai-mart' && (
            <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-sm font-bold text-slate-500 dark:text-slate-400">Loading Wutai Mart…</div>}>
              <WutaiMartGame
                onBack={() => handleNavigate('portal')}
                onHideHeader={setHideGlobalHeader}
              />
            </Suspense>
          )}

          {currentView === 'handwriting' && (
            <HandwritingGame
              settings={settings}
              words={words}
              qualifyingBook={qualifyingBook}
              returnToTeaching={returnToTeaching}
              onBack={() => (returnToTeaching ? handleReturnToTeaching() : handleNavigate('lobby'))}
            />
          )}

          {currentView === 'mcq-exam' && (
            <PureMcqExamView
              settings={settings}
              onBack={() => handleNavigate('portal')}
            />
          )}

          {currentView === 'priori' && (
            <PrioriPracticeHub
              initialPaperId={initialPrioriPaper}
              onBack={() => handleNavigate('portal')}
              onOpenTeacherHub={() => handleOpenTeacherHub('priori', { allowActiveSuperuser: true })}
            />
          )}

          {currentView === 'workshop' && (
            <AiWorkshopDeck
              onBack={() => handleNavigate('portal')}
            />
          )}

          {currentView === 'town' && (
            <WutaiTownGame
              onBack={() => handleNavigate('portal')}
              onOpenHaven={() => handleNavigate('haven-lab')}
              onSwitchTo3D={(sceneId) => {
                setTown3dInitialScene(sceneId || 'wutai');
                handleNavigate('town-3d');
              }}
            />
          )}

          {currentView === 'town-3d' && (
            <WutaiTown3DGame
              initialSceneId={town3dInitialScene}
              words={words}
              onBack={() => handleNavigate('portal')}
              onSwitchTo2D={() => handleNavigate('town')}
              onOpenTeacherHub={() => handleOpenTeacherHub('town-3d', { allowActiveSuperuser: true })}
            />
          )}

          {currentView === 'avatar-preview' && (
            <AvatarShowcaseView
              onBack={() => handleNavigate('portal')}
              onOpenTown3D={() => handleNavigate('town-3d')}
            />
          )}

          {currentView === 'textbook' && (
            <TextbookViewer
              onBack={() => handleNavigate('portal')}
            />
          )}

          {currentView === 'langlab' && (
            <LanguageLabHub
              onBack={() => handleNavigate('portal')}
              onNavigate={handleNavigate}
            />
          )}

          {(currentView === 'phonics' || currentView === 'teaching') && (
            <EnglishTeachingStudio
              words={words}
              onBackToPortal={() => handleNavigate('portal')}
              onLaunchGame={handleLaunchGameFromTeaching}
            />
          )}

          {currentView === 'slot-machine' && (
            <AnimalPlaceSlotMachine
              onBack={() => handleNavigate('teaching')}
              onHome={() => handleNavigate('portal')}
            />
          )}

          {currentView === 'phonics-jump' && (
            <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
              <PhonicsJumpGame standalone lang="zh" />
            </div>
          )}

          {currentView === 'say-on-beat' && (
            <div className="h-[100dvh] flex flex-col bg-slate-50 dark:bg-slate-950">
              <SayTheWordOnBeatGame onBack={() => handleNavigate('teaching')} />
            </div>
          )}

          {currentView === 'live' && (
            <LiveStudentRoom
              initialRoom={(() => {
                try {
                  return new URLSearchParams(window.location.search).get('room') || '';
                } catch {
                  return '';
                }
              })()}
              onBack={() => handleNavigate('portal')}
            />
          )}
        </ErrorBoundary>
      </main>

      {/* 教師工作台通行驗證彈窗（全面伺服器端驗證，980000 與其他教師徹底分流） */}
      <TeacherAuthModal
        isOpen={isTeacherAuthOpen}
        mode={teacherAuthMode}
        onClose={() => setIsTeacherAuthOpen(false)}
        onSuccess={(res) => {
          setIsTeacherAuthOpen(false);
          if (res?.openHub !== false) {
            handleNavigate('teacher-hub', teacherHubSection && teacherHubSection !== 'vocab' ? { section: teacherHubSection } : null);
          }
        }}
      />

      {/* 學生 6 碼雲端漫遊通行證彈窗 */}
      <StudentProfileModal />

      {/* 🌟 今日冒險任務：每日首次開門彈窗 ＋ 館內右下角呼吸懸浮膠囊 */}
      <DailyAdventureModal
        isOpen={isDailyAdvModalOpen}
        onClose={() => setIsDailyAdvModalOpen(false)}
        onLaunchTask={handleLaunchDailyAdventure}
      />
      <DailyAdventureFloatingPill
        currentView={currentView}
        onLaunchTask={handleLaunchDailyAdventure}
      />
      <DailyAdventureGuideOverlay currentView={currentView} />

      {/* 全域單人 12 款遊戲與互動模組 45 分鐘閒置保護與休眠監控 */}
      <InactivityGuard
        currentView={currentView}
        onTimeoutToLobby={() => handleNavigate('lobby')}
        timeoutMinutes={45}
        warningSeconds={60}
      />
    </div>
  );
}
export default App;
