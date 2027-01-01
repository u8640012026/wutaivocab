import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Home,
  RotateCcw,
  RotateCw,
  RefreshCw,
  Share2,
  Sunrise,
  Sun,
  Sunset,
  MoonStar,
  Moon,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Trash2,
  Shovel,
  Hammer,
  Sprout,
  Trees,
  Sparkles,
  Languages,
  ArrowUp,
  ArrowDown,
  Minus,
  Plus,
  Grid3x3,
  Layers,
  DoorOpen,
  LayoutGrid,
  Fence,
  Leaf,
  Flower2,
  Wheat,
  Flame,
  Lamp,
  Landmark,
  Binoculars,
  Footprints,
  Coffee,
  Droplets,
  Armchair,
  Tent,
  Waves,
  Camera,
  Check,
  Undo2,
  Hand,
  SlidersHorizontal,
  Bird,
  Bug,
  Fish,
  Cat,
  Clock,
  Coins,
  Lock,
} from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import { soundEngine } from '../../services/audio';
import {
  GRID_SIZE,
  GUEST_GRID_SIZE,
  LOCAL_STORAGE_KEY,
  cloneGrid,
  createStarterWorld,
  createDemoVillage,
  computeFarmlandSet,
  computeWorldStats,
  applyToolAt,
  serializeWorld,
  deserializeWorld,
  encodeWorldToUrlParam,
  decodeWorldFromUrlParam,
} from './havenEngine';
import {
  WutaiClayDioramaController,
  DEFAULT_ECOLOGY_COUNTS,
  ECOLOGY_LIMITS,
  sanitizeEcologyCounts,
} from './havenClay3D';
import { getArcivillaStrings } from './arcivillaI18n';
import { getWorldTimeState } from './arcivillaTime';
import PostcardStudioModal from './PostcardStudioModal';

const ECO_STORAGE_KEY = 'wutai_haven_eco_counts_v1';
const GUEST_STORAGE_KEY = 'arcivilla_guest_world_v2'; // bumped so old broken bridge caches refresh cleanly!
const MAX_UNDO_STEPS = 30;

const TIME_OPTION_META = [
  { id: 'dawn', icon: Sunrise },
  { id: 'day', icon: Sun },
  { id: 'golden', icon: Sunset },
  { id: 'evening', icon: MoonStar },
  { id: 'deep_night', icon: Moon },
];

const ECOLOGY_META = [
  { key: 'birds', icon: Bird },
  { key: 'butterflies', icon: Sparkles },
  { key: 'fireflies', icon: Bug },
  { key: 'fish', icon: Fish },
  { key: 'cats', icon: Cat },
];

const TOOL_TABS = [
  {
    id: 'build',
    icon: Hammer,
    tools: [
      { id: 'floor', zh: '石地板', en: 'Slate Floor', dot: '#73808D', icon: Grid3x3 },
      { id: 'wall', zh: '石板牆', en: 'Slate Wall', dot: '#596673', icon: Layers },
      { id: 'door', zh: '門口', en: 'Door', dot: '#B9885A', icon: DoorOpen },
      { id: 'window', zh: '窗戶', en: 'Window', dot: '#FFCA57', icon: LayoutGrid },
      { id: 'roof', zh: '屋頂', en: 'Roof', dot: '#6B7987', icon: Home },
      { id: 'bridge', zh: '木橋', en: 'Bridge', dot: '#A8784C', icon: Waves },
      { id: 'stepping_stone', zh: '踏石徑', en: 'Path', dot: '#8694A2', icon: Footprints },
    ],
  },
  {
    id: 'terrain',
    icon: Shovel,
    tools: [
      { id: 'raise', zh: '墊高', en: 'Raise', dot: '#83B35B', icon: ArrowUp },
      { id: 'lower', zh: '挖低', en: 'Lower', dot: '#4EC2D4', icon: ArrowDown },
      { id: 'level', zh: '整平', en: 'Level', dot: '#AC7A50', icon: Minus },
    ],
  },
  {
    id: 'farm',
    icon: Sprout,
    tools: [
      { id: 'fence', zh: '柵欄', en: 'Fence', dot: '#A8784C', icon: Fence },
      { id: 'taro', zh: '水芋', en: 'Taro', dot: '#3F8748', icon: Leaf },
      { id: 'quinoa', zh: '紅藜', en: 'Quinoa', dot: '#D9493B', icon: Sparkles },
      { id: 'millet', zh: '小米', en: 'Millet', dot: '#EAB942', icon: Wheat },
      { id: 'aiyu_trellis', zh: '愛玉棚', en: 'Aiyu', dot: '#68AB54', icon: Trees },
      { id: 'coffee_bush', zh: '咖啡叢', en: 'Coffee', dot: '#C94438', icon: Coffee },
      { id: 'millet_rack', zh: '曬小米', en: 'Rack', dot: '#E0A838', icon: Wheat },
      { id: 'cherry_tree', zh: '櫻花樹', en: 'Sakura', dot: '#F4B0C0', icon: Flower2 },
      { id: 'mountain_tree', zh: '山林樹', en: 'Tree', dot: '#78A54C', icon: Trees },
      { id: 'lily', zh: '野百合', en: 'Lily', dot: '#F5F1E6', icon: Flower2 },
      { id: 'fern_rock', zh: '苔石', en: 'Fern', dot: '#5B9A4C', icon: Leaf },
    ],
  },
  {
    id: 'nature',
    icon: Landmark,
    tools: [
      { id: 'swing', zh: '大鞦韆', en: 'Swing', dot: '#B58950', icon: Tent },
      { id: 'granary', zh: '穀倉', en: 'Granary', dot: '#9A693E', icon: Home },
      { id: 'slate_table', zh: '石桌椅', en: 'Table', dot: '#6C7A88', icon: Armchair },
      { id: 'totem_stele', zh: '石碑', en: 'Stele', dot: '#5D6B78', icon: Landmark },
      { id: 'bamboo_spout', zh: '竹水泉', en: 'Spout', dot: '#689F48', icon: Droplets },
      { id: 'hearth', zh: '火塘', en: 'Hearth', dot: '#FF8C2E', icon: Flame },
      { id: 'lantern', zh: '石燈籠', en: 'Lantern', dot: '#FFE082', icon: Lamp },
      { id: 'totem', zh: '陶壺', en: 'Pot', dot: '#C46745', icon: Landmark },
    ],
  },
];

function getReasonMessage(reason, isEn) {
  switch (reason) {
    case 'TERRAIN_OCCUPIED':
      return isEn
        ? 'Clear structures, fences or crops first before shaping terrain.'
        : '上面有建築或作物，請先「拆除」後再更改地形。';
    case 'NEED_FENCED_FARMLAND':
      return isEn
        ? 'Enclose land with wooden fences first to form farmland!'
        : '請先用「柵欄」圍成封閉空間，裡面就會自動變成農地。';
    case 'NEED_ENCLOSED_WALLS':
      return isEn
        ? 'Enclose a room with slate walls first to add a roof!'
        : '請先用「石板牆」圍出封閉房間，再點一下蓋屋頂。';
    case 'ON_WATER':
      return isEn
        ? 'Cannot place on water. Use Bridge or Raise first.'
        : '溪水上不能直接蓋建物，請改放「木橋」或先「墊高」。';
    case 'BRIDGE_NEEDS_WATER':
      return isEn
        ? 'Bridges must be placed over stream water tiles.'
        : '「木橋」要放在溪水上喔！';
    case 'MAX_HEIGHT':
      return isEn ? 'Max hill elevation reached.' : '這格已經是最高山坡囉。';
    case 'MIN_HEIGHT':
      return isEn ? 'Lowest stream depth reached.' : '這格已經是最低溪谷囉。';
    case 'BLOCKED_BY_BUILDING':
    case 'BLOCKED_BY_STRUCTURE':
      return isEn ? 'Clear the existing structure first.' : '這格已經有建物了，請先拆除再放置。';
    default:
      return '';
  }
}

function loadInitialWorld(storageKey, targetSize) {
  try {
    const params = new URLSearchParams(window.location.search);
    const shared = params.get('world');
    if (shared) {
      const decoded = decodeWorldFromUrlParam(shared);
      if (decoded) return { grid: decoded, source: 'shared' };
    }
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const parsed = deserializeWorld(JSON.parse(saved));
      if (parsed && parsed.length === targetSize) return { grid: parsed, source: 'local' };
    }
  } catch {
    // ignore storage errors
  }
  return { grid: createDemoVillage(targetSize), source: 'demo' };
}

function loadInitialEcology() {
  try {
    const raw = localStorage.getItem(ECO_STORAGE_KEY);
    if (raw) return sanitizeEcologyCounts(JSON.parse(raw));
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_ECOLOGY_COUNTS };
}

export default function WutaiHavenLab({
  onBack,
  islandSize = GRID_SIZE,
  isGuestMode = false,
  passLocked = false,
  coinBalance = 0,
  passCost = 20,
  onPurchasePass,
}) {
  const { lang, toggleLang } = useI18n();
  const str = useMemo(() => getArcivillaStrings(lang), [lang]);
  const isEn = lang === 'en';

  const [guestOverride, setGuestOverride] = useState(false);
  const effectiveGuest = isGuestMode || guestOverride;
  const effectiveSize = effectiveGuest ? GUEST_GRID_SIZE : islandSize;
  const storageKey = effectiveGuest ? GUEST_STORAGE_KEY : LOCAL_STORAGE_KEY;
  const effectiveLocked = passLocked && !effectiveGuest;

  const initialData = useMemo(
    () => loadInitialWorld(storageKey, effectiveSize),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [grid, setGrid] = useState(initialData.grid);
  const [undoStack, setUndoStack] = useState([]);
  const [isVisitingShared, setIsVisitingShared] = useState(initialData.source === 'shared');

  // Switch grid cleanly if user switches to Guest 10x10 preview from pass modal
  const prevSizeRef = useRef(effectiveSize);
  useEffect(() => {
    if (prevSizeRef.current !== effectiveSize && !isVisitingShared) {
      prevSizeRef.current = effectiveSize;
      const loaded = loadInitialWorld(storageKey, effectiveSize);
      setGrid(loaded.grid);
      setUndoStack([]);
    }
  }, [effectiveSize, storageKey, isVisitingShared]);

  // UX Mode Separation: 'view' (default pure appreciation) | 'build' | 'postcard'
  const [uiMode, setUiMode] = useState('view');
  const [drawerCollapsed, setDrawerCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [ecoPanelOpen, setEcoPanelOpen] = useState(false);
  const [ecoCounts, setEcoCounts] = useState(() => loadInitialEcology());

  // Completely decoupled 6-hour world clock + real-world season & moon phase
  const [worldClock, setWorldClock] = useState(() => getWorldTimeState());
  const [autoTime, setAutoTime] = useState(true);
  const [manualTimeOfDay, setManualTimeOfDay] = useState(() => getWorldTimeState().phase);
  const timeOfDay = autoTime ? worldClock.phase : manualTimeOfDay;

  const [activeTab, setActiveTab] = useState('build');
  const [activeTool, setActiveTool] = useState('wall');
  const [roofLifted, setRoofLifted] = useState(false);
  const [toast, setToast] = useState(() =>
    initialData.source === 'shared' ? str.toasts.sharedVisit : ''
  );

  const [buyingPass, setBuyingPass] = useState(false);

  const viewportRef = useRef(null);
  const engineRef = useRef(null);
  const gridRef = useRef(grid);
  const toolRef = useRef(activeTool);
  const uiModeRef = useRef(uiMode);
  const lockedRef = useRef(effectiveLocked);
  const toastTimerRef = useRef(null);
  const strokeUndoPushedRef = useRef(false);

  const pointerStateRef = useRef({
    pointers: new Map(),
    mode: null,
    lastTileKey: null,
    lastX: 0,
    lastY: 0,
    movedDist: 0,
    pinchStartDist: 0,
  });

  const farmlandSet = useMemo(() => computeFarmlandSet(grid), [grid]);
  const farmlandRef = useRef(farmlandSet);
  const stats = useMemo(() => computeWorldStats(grid, farmlandSet), [grid, farmlandSet]);

  useEffect(() => { gridRef.current = grid; }, [grid]);
  useEffect(() => { farmlandRef.current = farmlandSet; }, [farmlandSet]);
  useEffect(() => { toolRef.current = activeTool; }, [activeTool]);
  useEffect(() => { uiModeRef.current = uiMode; }, [uiMode]);
  useEffect(() => { lockedRef.current = effectiveLocked; }, [effectiveLocked]);

  // Independent 6h world clock tick every 30s (zero site theme dependency!)
  useEffect(() => {
    const id = setInterval(() => {
      setWorldClock(getWorldTimeState());
    }, 30000);
    return () => clearInterval(id);
  }, []);

  // Auto-save compact blueprint (< 3 KB) to localStorage
  useEffect(() => {
    if (isVisitingShared || effectiveLocked) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(serializeWorld(grid)));
    } catch {
      // ignore storage quota errors
    }
  }, [grid, isVisitingShared, storageKey, effectiveLocked]);

  // Persist ecology counts
  useEffect(() => {
    try {
      localStorage.setItem(ECO_STORAGE_KEY, JSON.stringify(ecoCounts));
    } catch {
      // ignore storage errors
    }
  }, [ecoCounts]);

  // Mount Three.js Diorama Controller once
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;

    const controller = new WutaiClayDioramaController(el, {
      ecologyCounts: ecoCounts,
      season: worldClock.season,
      moonPhase: worldClock.moonPhase,
      vistaEnabled: uiModeRef.current !== 'build',
    });
    engineRef.current = controller;
    controller.setTimeOfDay(timeOfDay);
    controller.setRoofLifted(roofLifted);
    controller.rebuildWorld(gridRef.current, farmlandRef.current);
    controller.resetView();

    let lastPortrait = el.clientHeight > el.clientWidth;
    const onResize = () => {
      controller.resize();
      const nowPortrait = el.clientHeight > el.clientWidth;
      if (nowPortrait !== lastPortrait) {
        lastPortrait = nowPortrait;
        controller.resetView();
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      controller.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (engineRef.current) engineRef.current.rebuildWorld(grid, farmlandSet);
  }, [grid, farmlandSet]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.setTimeOfDay(timeOfDay);
  }, [timeOfDay]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.setSeasonAndMoon(worldClock.season, worldClock.moonPhase);
  }, [worldClock.season, worldClock.moonPhase]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.setRoofLifted(roofLifted);
  }, [roofLifted]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.setEcologyCounts(ecoCounts);
  }, [ecoCounts]);

  // Show Surrounding Vista Ring + atmospheric fog in View & Postcard modes; crisp editable slab in Build mode!
  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.setVistaEnabled(uiMode !== 'build');
    }
  }, [uiMode]);

  useEffect(() => {
    if (uiMode !== 'build' || activeTool === 'pan' || effectiveLocked) {
      engineRef.current?.setHoverTile(null);
    }
  }, [uiMode, activeTool, effectiveLocked]);

  const showToast = useCallback((msg) => {
    if (!msg) return;
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2600);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  const pushUndoSnapshot = useCallback((snapshotGrid) => {
    const snap = cloneGrid(snapshotGrid);
    setUndoStack((prev) => {
      const next = [...prev, snap];
      return next.length > MAX_UNDO_STEPS ? next.slice(next.length - MAX_UNDO_STEPS) : next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setGrid(last);
      return prev.slice(0, -1);
    });
    try { soundEngine.click(); } catch { /* ignore */ }
  }, []);

  const handleSelectTime = useCallback((id) => {
    setAutoTime(false);
    setManualTimeOfDay(id);
    try { soundEngine.click(); } catch { /* ignore */ }
  }, []);

  const handleResumeAutoTime = useCallback(() => {
    const fresh = getWorldTimeState();
    setWorldClock(fresh);
    setAutoTime(true);
    setManualTimeOfDay(fresh.phase);
    showToast(str.toasts.autoTimeOn);
    try { soundEngine.click(); } catch { /* ignore */ }
  }, [showToast, str.toasts.autoTimeOn]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (uiModeRef.current === 'build') {
          e.preventDefault();
          handleUndo();
        }
        return;
      }
      if (e.key === 'Escape') {
        setUiMode('view');
        setEcoPanelOpen(false);
      } else if (e.key === 'r' || e.key === 'R') {
        setRoofLifted((v) => !v);
      } else if (e.key === 'q' || e.key === 'Q') {
        engineRef.current?.rotate90(-1);
      } else if (e.key === 'e' || e.key === 'E') {
        engineRef.current?.rotate90(1);
      } else if ((e.key === 'x' || e.key === 'X') && uiModeRef.current === 'build') {
        setActiveTool('erase');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo]);

  const executeToolOnTile = useCallback((tile, isDrag = false) => {
    if (!tile || lockedRef.current) return;
    const toolId = toolRef.current;
    if (toolId === 'pan') return;
    if (isDrag && toolId === 'roof') return;

    const prevGrid = gridRef.current;
    const prevFarm = farmlandRef.current;
    const res = applyToolAt(prevGrid, tile.x, tile.y, toolId, prevFarm);

    if (res.ok) {
      if (!strokeUndoPushedRef.current) {
        pushUndoSnapshot(prevGrid);
        strokeUndoPushedRef.current = true;
      }
      const nextFarm = computeFarmlandSet(res.grid);
      setGrid(res.grid);
      try { soundEngine.click(); } catch { /* ignore */ }

      if (toolId === 'fence' && nextFarm.size > prevFarm.size) {
        showToast(
          isEn
            ? `Enclosed ${nextFarm.size} farmland tiles!`
            : `已圍成 ${nextFarm.size} 格肥沃農地！`
        );
      } else if (toolId === 'roof' && res.action === 'placed') {
        showToast(isEn ? `Roof built (${res.tileCount} tiles).` : `已蓋好整座屋頂（${res.tileCount} 格）！`);
      } else if (toolId === 'roof' && res.action === 'removed') {
        showToast(str.toasts.roofRemoved);
      }
    } else if (!isDrag && res.reason && res.reason !== 'UNCHANGED' && res.reason !== 'ALREADY_EMPTY') {
      const msg = getReasonMessage(res.reason, isEn);
      if (msg) showToast(msg);
    }
  }, [isEn, pushUndoSnapshot, showToast, str.toasts.roofRemoved]);

  // Pointer & Touch Handlers
  const handlePointerDown = (e) => {
    const el = viewportRef.current;
    const eng = engineRef.current;
    if (!el || !eng) return;
    el.setPointerCapture(e.pointerId);

    const ps = pointerStateRef.current;
    ps.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (ps.pointers.size === 2) {
      const pts = Array.from(ps.pointers.values());
      ps.mode = 'pinch';
      ps.pinchStartDist = Math.max(12, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      ps.lastX = (pts[0].x + pts[1].x) * 0.5;
      ps.lastY = (pts[0].y + pts[1].y) * 0.5;
      return;
    }

    ps.lastX = e.clientX;
    ps.lastY = e.clientY;
    ps.movedDist = 0;

    const canBuildNow = uiModeRef.current === 'build' && !isVisitingShared && !lockedRef.current;
    if (!canBuildNow || toolRef.current === 'pan' || e.button === 1 || e.button === 2 || e.shiftKey) {
      ps.mode = 'pan';
      return;
    }

    if (e.button === 0 && eng.pokeCreatureAt(e.clientX, e.clientY)) {
      try { soundEngine.click(); } catch { /* ignore */ }
      return;
    }

    strokeUndoPushedRef.current = false;
    ps.mode = 'paint';
    const tile = eng.pickTile(e.clientX, e.clientY);
    eng.setHoverTile(tile, gridRef.current, toolRef.current, farmlandRef.current);
    ps.lastTileKey = tile ? `${tile.x},${tile.y}` : null;
    if (tile) executeToolOnTile(tile, false);
  };

  const handlePointerMove = (e) => {
    const eng = engineRef.current;
    if (!eng) return;
    const ps = pointerStateRef.current;
    if (ps.pointers.has(e.pointerId)) {
      ps.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (ps.mode === 'pinch' && ps.pointers.size >= 2) {
      const pts = Array.from(ps.pointers.values());
      const dist = Math.max(12, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;
      eng.zoomBy(dist / ps.pinchStartDist);
      eng.panByScreenDelta(midX - ps.lastX, midY - ps.lastY);
      ps.pinchStartDist = dist;
      ps.lastX = midX;
      ps.lastY = midY;
      return;
    }

    if (ps.mode === 'pan') {
      const dx = e.clientX - ps.lastX;
      const dy = e.clientY - ps.lastY;
      ps.movedDist += Math.hypot(dx, dy);
      eng.panByScreenDelta(dx, dy);
      ps.lastX = e.clientX;
      ps.lastY = e.clientY;
      return;
    }

    const canBuildNow =
      uiModeRef.current === 'build' && !isVisitingShared && !lockedRef.current && toolRef.current !== 'pan';
    if (!canBuildNow) {
      eng.setHoverTile(null);
      return;
    }

    const tile = eng.pickTile(e.clientX, e.clientY);
    eng.setHoverTile(tile, gridRef.current, toolRef.current, farmlandRef.current);

    if (ps.mode === 'paint' && tile) {
      const key = `${tile.x},${tile.y}`;
      if (key !== ps.lastTileKey) {
        ps.lastTileKey = key;
        executeToolOnTile(tile, true);
      }
    }
  };

  const handlePointerUp = (e) => {
    const eng = engineRef.current;
    const ps = pointerStateRef.current;
    if (ps.mode === 'pan' && ps.movedDist < 6 && e.button === 0 && eng) {
      if (eng.pokeCreatureAt(e.clientX, e.clientY)) {
        try { soundEngine.click(); } catch { /* ignore */ }
      }
    }
    ps.pointers.delete(e.pointerId);
    if (ps.pointers.size === 0) {
      ps.mode = null;
      ps.lastTileKey = null;
      strokeUndoPushedRef.current = false;
    }
  };

  const handleWheel = (e) => {
    e.preventDefault();
    engineRef.current?.zoomBy(e.deltaY < 0 ? 1.1 : 0.91);
  };

  const handleLoadDemo = () => {
    pushUndoSnapshot(gridRef.current);
    setGrid(createDemoVillage(gridRef.current.length));
    setRoofLifted(false);
    showToast(str.toasts.demoLoaded);
    try { soundEngine.click(); } catch { /* ignore */ }
  };

  const handleClearBlank = () => {
    pushUndoSnapshot(gridRef.current);
    setGrid(createStarterWorld(gridRef.current.length));
    setRoofLifted(false);
    showToast(str.toasts.resetDone);
    try { soundEngine.click(); } catch { /* ignore */ }
  };

  const handleReturnToOwnHaven = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('world');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore history error
    }
    const loaded = loadInitialWorld(storageKey, effectiveSize);
    setIsVisitingShared(false);
    setUiMode('view');
    setUndoStack([]);
    setGrid(loaded.grid);
    setRoofLifted(false);
    showToast(str.toasts.returnOwn);
    try { soundEngine.click(); } catch { /* ignore */ }
  };

  const shareUrl = useMemo(() => {
    const encoded = encodeWorldToUrlParam(grid);
    if (!encoded || typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}?view=haven-lab&world=${encoded}`;
  }, [grid]);

  const handleCopyShareLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(str.toasts.shareCopied);
    } catch {
      showToast(str.toasts.shareFail);
    }
  };

  const handleStepEcology = (key, delta) => {
    setEcoCounts((prev) => {
      const lim = ECOLOGY_LIMITS[key];
      const nextVal = Math.max(lim.min, Math.min(lim.max, (prev[key] ?? 0) + delta));
      if (nextVal === prev[key]) return prev;
      return { ...prev, [key]: nextVal };
    });
    try { soundEngine.click(); } catch { /* ignore */ }
  };

  const handleResetEcology = () => {
    setEcoCounts({ ...DEFAULT_ECOLOGY_COUNTS });
    showToast(str.toasts.ecoReset);
    try { soundEngine.click(); } catch { /* ignore */ }
  };

  const handleConfirmPass = async () => {
    if (!onPurchasePass || buyingPass) return;
    setBuyingPass(true);
    try {
      const ok = await onPurchasePass();
      if (!ok) showToast(str.passModal.notEnough);
    } finally {
      setBuyingPass(false);
    }
  };

  const timeOptions = useMemo(
    () =>
      TIME_OPTION_META.map((m) => ({
        ...m,
        zh: str.timeLabels[m.id],
        en: str.timeLabels[m.id],
      })),
    [str.timeLabels]
  );

  const currentTabObj = TOOL_TABS.find((t) => t.id === activeTab) || TOOL_TABS[0];

  // Completely decoupled UI palette driven ONLY by ArciVilla's own 5-mood lighting!
  const uiDark = timeOfDay === 'evening' || timeOfDay === 'deep_night';

  const glassSurface = uiDark
    ? 'bg-slate-900/72 border-slate-400/20 text-slate-100 shadow-2xl shadow-black/35 backdrop-blur-xl'
    : 'bg-white/76 border-white/80 text-stone-800 shadow-xl shadow-stone-900/10 backdrop-blur-xl';

  const glassBtn = uiDark
    ? 'bg-slate-800/70 hover:bg-slate-700/85 border-slate-500/25 text-slate-100'
    : 'bg-white/72 hover:bg-white border-stone-200/80 text-stone-700';

  const viewportCursorClass =
    uiMode === 'build' && !isVisitingShared && !effectiveLocked && activeTool !== 'pan'
      ? 'cursor-crosshair'
      : 'cursor-grab active:cursor-grabbing';

  return (
    <div
      className={`relative h-[100dvh] w-full overflow-hidden select-none ${
        uiDark ? 'bg-[#0E1520] text-slate-100' : 'bg-[#EFECE0] text-stone-800'
      }`}
    >
      {/* ── Full-Bleed 3D Clay Diorama Viewport ── */}
      <div
        ref={viewportRef}
        className={`absolute inset-0 w-full h-full touch-none ${viewportCursorClass}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => engineRef.current?.setHoverTile(null)}
        onWheel={handleWheel}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* ── Standard HUD (hidden in Postcard Mode) ── */}
      {uiMode !== 'postcard' && (
        <>
          {/* ── Top Bar: Brand + Season | Center 5-Mood Clock | Right Menu + Home ── */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]"
          >
            {/* Top-Left Brand Pill */}
            <div
              className="pointer-events-auto flex flex-col items-start gap-1.5"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className={`inline-flex items-center gap-2 h-10 px-3 rounded-2xl border ${glassSurface}`}>
                <span
                  className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                    uiDark ? 'bg-amber-400/20 text-amber-300' : 'bg-emerald-700/12 text-emerald-800'
                  }`}
                >
                  {isVisitingShared ? <Binoculars className="w-3.5 h-3.5" /> : <Home className="w-3.5 h-3.5" />}
                </span>
                <span className="font-black text-xs sm:text-sm tracking-tight whitespace-nowrap">
                  {isVisitingShared ? str.sharedTitle : str.brandFull}
                </span>
                <span
                  className={`hidden sm:inline-flex items-center gap-1.5 pl-2 border-l text-[11px] font-bold ${
                    uiDark ? 'border-slate-500/30 text-slate-300' : 'border-stone-300/80 text-stone-500'
                  }`}
                >
                  <span>{str.seasonLabels[worldClock.season]}</span>
                  <span>·</span>
                  <span>{effectiveGuest ? `${GUEST_GRID_SIZE}×${GUEST_GRID_SIZE}` : `${grid.length}×${grid.length}`}</span>
                </span>
                <span
                  className={`hidden lg:inline-flex items-center gap-2.5 pl-2 border-l text-[11px] font-semibold ${
                    uiDark ? 'border-slate-500/30 text-slate-300' : 'border-stone-300/80 text-stone-500'
                  }`}
                >
                  <span>{str.statsRoofs} {stats.houses}</span>
                  <span>{str.statsFarm} {stats.farmland}</span>
                  <span>{str.statsCrops} {stats.crops}</span>
                </span>
              </div>
            </div>

            {/* Top-Center: Decoupled 5-Mood World Clock Pill (Desktop & Tablet) */}
            {!effectiveLocked && (
              <div
                className={`pointer-events-auto hidden md:flex items-center gap-0.5 h-10 p-1 rounded-2xl border ${glassSurface}`}
                onPointerDown={(e) => e.stopPropagation()}
              >
                {timeOptions.map((opt) => {
                  const Icon = opt.icon;
                  const active = timeOfDay === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectTime(opt.id)}
                      className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                        active
                          ? 'bg-amber-500 text-white shadow-sm'
                          : uiDark
                            ? 'text-slate-300 hover:bg-slate-700/60'
                            : 'text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{str.timeLabels[opt.id]}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={handleResumeAutoTime}
                  className={`inline-flex items-center gap-1 px-2 h-8 ml-0.5 rounded-xl text-[11px] font-bold border transition ${
                    autoTime
                      ? uiDark
                        ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                        : 'bg-emerald-50 border-emerald-400/70 text-emerald-800'
                      : glassBtn
                  }`}
                  title={str.timeAuto}
                >
                  <Clock className="w-3 h-3" />
                  <span>{str.timeAuto}</span>
                </button>
              </div>
            )}

            {/* Top-Right: Collapsible Menu + Ecology Sub-Panel + Home Button */}
            <div
              className="pointer-events-auto flex flex-col items-end gap-1.5"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-1.5">
                <div className={`flex items-center gap-1 p-1 rounded-2xl border ${glassSurface}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen((v) => {
                        if (v) setEcoPanelOpen(false);
                        return !v;
                      });
                    }}
                    className={`w-8 h-8 rounded-xl flex items-center justify-center transition ${
                      menuOpen
                        ? uiDark
                          ? 'bg-amber-500/25 text-amber-200'
                          : 'bg-stone-800/10 text-stone-800'
                        : uiDark
                          ? 'hover:bg-slate-700/70 text-slate-200'
                          : 'hover:bg-stone-900/8 text-stone-700'
                    }`}
                    title={menuOpen ? str.collapseMenu : str.expandMenu}
                    aria-label={menuOpen ? str.collapseMenu : str.expandMenu}
                  >
                    {menuOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                  </button>

                  {menuOpen && (
                    <div className="flex items-center gap-1 pr-0.5 overflow-x-auto max-w-[60vw] sm:max-w-none no-scrollbar">
                      <button
                        type="button"
                        onClick={() => setRoofLifted((v) => !v)}
                        className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-xl text-xs font-bold border whitespace-nowrap transition ${
                          roofLifted ? 'bg-amber-500 text-white border-amber-400' : glassBtn
                        }`}
                      >
                        {roofLifted ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span className="hidden sm:inline">{roofLifted ? str.roofLifted : str.liftRoof}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setEcoPanelOpen((v) => !v)}
                        className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-xl text-xs font-bold border whitespace-nowrap transition ${
                          ecoPanelOpen ? 'bg-emerald-600 text-white border-emerald-500' : glassBtn
                        }`}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{str.ecologyBtn}</span>
                      </button>

                      {isVisitingShared ? (
                        <button
                          type="button"
                          onClick={handleReturnToOwnHaven}
                          className="inline-flex items-center gap-1 px-2.5 h-8 rounded-xl text-xs font-bold bg-emerald-600 text-white whitespace-nowrap"
                        >
                          <Home className="w-3.5 h-3.5" />
                          <span>{str.myHavenBtn}</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={handleLoadDemo}
                            className={`inline-flex items-center gap-1 px-2 h-8 rounded-xl text-xs font-bold border whitespace-nowrap transition ${glassBtn}`}
                            title={str.demoBtn}
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span className="hidden lg:inline">{str.demoBtn}</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleClearBlank}
                            className={`inline-flex items-center gap-1 px-2 h-8 rounded-xl text-xs font-bold border whitespace-nowrap transition ${glassBtn}`}
                            title={str.resetBtn}
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={handleCopyShareLink}
                            className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-xl text-xs font-bold border whitespace-nowrap transition ${
                              uiDark
                                ? 'bg-sky-600/35 hover:bg-sky-500/45 border-sky-400/40 text-sky-100'
                                : 'bg-sky-500/15 hover:bg-sky-500/25 border-sky-400/50 text-sky-900'
                            }`}
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">{str.shareBtn}</span>
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={toggleLang}
                        className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 transition ${glassBtn}`}
                        title={str.switchLang}
                      >
                        <Languages className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {onBack && (
                  <button
                    type="button"
                    onClick={onBack}
                    className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 transition ${glassSurface}`}
                    title={str.backHome}
                    aria-label={str.backHome}
                  >
                    <Home className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Mobile Compact World Clock (inside expanded menu or right under top bar) */}
              {menuOpen && (
                <div className={`flex md:hidden items-center gap-0.5 p-1 rounded-2xl border ${glassSurface}`}>
                  {timeOptions.map((opt) => {
                    const Icon = opt.icon;
                    const active = timeOfDay === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectTime(opt.id)}
                        className={`inline-flex items-center gap-1 px-2 h-8 rounded-xl text-[11px] font-bold transition ${
                          active ? 'bg-amber-500 text-white' : ''
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{str.timeLabels[opt.id]}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={handleResumeAutoTime}
                    className={`px-2 h-8 rounded-xl text-[10px] font-bold border ${
                      autoTime ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-500' : glassBtn
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                  </button>
                </div>
              )}

              {/* Ecology Fine-Tuning Popover */}
              {menuOpen && ecoPanelOpen && (
                <div className={`w-60 rounded-2xl border p-3 flex flex-col gap-2 ${glassSurface}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black">{str.ecologyTitle}</span>
                    <button
                      type="button"
                      onClick={handleResetEcology}
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border transition ${glassBtn}`}
                    >
                      {str.ecoDefault}
                    </button>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {ECOLOGY_META.map((row) => {
                      const Icon = row.icon;
                      const val = ecoCounts[row.key] ?? 0;
                      const lim = ECOLOGY_LIMITS[row.key];
                      return (
                        <div key={row.key} className="flex items-center justify-between text-xs font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <Icon className="w-3.5 h-3.5 opacity-75" />
                            <span>{str.ecoRows[row.key]}</span>
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={val <= lim.min}
                              onClick={() => handleStepEcology(row.key, -1)}
                              className={`w-7 h-7 rounded-lg border flex items-center justify-center disabled:opacity-35 ${glassBtn}`}
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-5 text-center font-black tabular-nums">{val}</span>
                            <button
                              type="button"
                              disabled={val >= lim.max}
                              onClick={() => handleStepEcology(row.key, 1)}
                              className={`w-7 h-7 rounded-lg border flex items-center justify-center disabled:opacity-35 ${glassBtn}`}
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ── Toast Notification ── */}
          {toast && (
            <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 max-w-[88vw]">
              <div className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold border text-center ${glassSurface}`}>
                {toast}
              </div>
            </div>
          )}

          {/* ── Right-Side Floating Camera Controls (thumb-friendly on iPad & phones) ── */}
          {!effectiveLocked && (
            <div
              className={`absolute right-[max(0.75rem,env(safe-area-inset-right))] z-20 flex flex-col gap-1.5 ${
                uiMode === 'build' && !drawerCollapsed
                  ? 'bottom-[max(9.5rem,calc(env(safe-area-inset-bottom)+8.75rem))] md:bottom-[max(1.25rem,env(safe-area-inset-bottom))]'
                  : 'bottom-[max(4.75rem,calc(env(safe-area-inset-bottom)+4.25rem))] md:bottom-[max(1.25rem,env(safe-area-inset-bottom))]'
              }`}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className={`flex flex-col gap-1 p-1 rounded-2xl border ${glassSurface}`}>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.rotate90(-1)}
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center transition ${glassBtn}`}
                    title="Q"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.rotate90(1)}
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center transition ${glassBtn}`}
                    title="E"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.zoomBy(1.16)}
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center transition ${glassBtn}`}
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.zoomBy(0.86)}
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center transition ${glassBtn}`}
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => engineRef.current?.resetView()}
                  className={`w-full h-8 rounded-xl border flex items-center justify-center gap-1 text-[11px] font-bold transition ${glassBtn}`}
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{str.fitBtn}</span>
                </button>
              </div>
            </div>
          )}

          {/* ── Left-Side Commercial Builder Dock (iPad Landscape & Desktop md:+) ── */}
          {!effectiveLocked && uiMode === 'build' && !isVisitingShared && (
            <div
              className="hidden md:flex absolute left-[max(0.75rem,env(safe-area-inset-left))] top-16 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 items-start gap-2 pointer-events-none"
              onPointerDown={(e) => e.stopPropagation()}
            >
              {drawerCollapsed ? (
                <button
                  type="button"
                  onClick={() => setDrawerCollapsed(false)}
                  className={`pointer-events-auto inline-flex items-center gap-1.5 px-3 py-2.5 rounded-2xl border font-black text-xs transition ${glassSurface}`}
                >
                  <Hammer className="w-4 h-4 text-emerald-500" />
                  <span>{str.expandBtn}</span>
                </button>
              ) : (
                <div
                  className={`pointer-events-auto w-60 max-h-full flex flex-col rounded-3xl border overflow-hidden ${glassSurface}`}
                >
                  {/* Drawer Header: Undo / Pan / Clear / Collapse / Done */}
                  <div className="flex items-center justify-between gap-1 px-2.5 py-2 border-b border-current/10">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={undoStack.length === 0}
                        onClick={handleUndo}
                        className={`w-8 h-8 rounded-xl border flex items-center justify-center disabled:opacity-35 transition ${glassBtn}`}
                        title={`${str.undoBtn} (Ctrl+Z)`}
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTool((t) => (t === 'pan' ? currentTabObj.tools[0].id : 'pan'))}
                        className={`w-8 h-8 rounded-xl border flex items-center justify-center transition ${
                          activeTool === 'pan' ? 'bg-sky-600 text-white border-sky-500' : glassBtn
                        }`}
                        title={str.panBtn}
                      >
                        <Hand className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTool('erase')}
                        className={`w-8 h-8 rounded-xl border flex items-center justify-center transition ${
                          activeTool === 'erase'
                            ? 'bg-rose-600 text-white border-rose-500'
                            : uiDark
                              ? 'bg-rose-950/60 border-rose-700/50 text-rose-200 hover:bg-rose-900/70'
                              : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                        }`}
                        title={`${str.clearBtn} (X)`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDrawerCollapsed(true)}
                        className={`w-8 h-8 rounded-xl border flex items-center justify-center transition ${glassBtn}`}
                        title={str.collapseBtn}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setUiMode('view')}
                        className="h-8 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1 whitespace-nowrap shrink-0 transition"
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>{str.doneBtn}</span>
                      </button>
                    </div>
                  </div>

                  {/* Category Tabs (4-up compact pill bar) */}
                  <div className="grid grid-cols-4 gap-1 p-2 border-b border-current/10">
                    {TOOL_TABS.map((tab) => {
                      const Icon = tab.icon;
                      const selected = activeTab === tab.id && activeTool !== 'erase' && activeTool !== 'pan';
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(tab.id);
                            if (!tab.tools.some((t) => t.id === activeTool)) {
                              setActiveTool(tab.tools[0].id);
                            }
                          }}
                          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold border transition ${
                            selected
                              ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                              : glassBtn
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{str.tabs[tab.id]}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Scrollable 2-Column Tactile Tool Grid */}
                  <div className="flex-1 overflow-y-auto p-2 grid grid-cols-2 gap-1.5 content-start">
                    {currentTabObj.tools.map((tool) => {
                      const ToolIcon = tool.icon;
                      const selected = activeTool === tool.id;
                      const isLightDot =
                        tool.dot === '#F5F1E6' ||
                        tool.dot === '#FFE082' ||
                        tool.dot === '#FFCA57' ||
                        tool.dot === '#EAB942' ||
                        tool.dot === '#F4B0C0';
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          onClick={() => setActiveTool(tool.id)}
                          className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-1.5 rounded-2xl border transition ${
                            selected
                              ? uiDark
                                ? 'bg-amber-500/25 border-amber-400 text-amber-100 ring-2 ring-amber-400/30'
                                : 'bg-amber-50 border-amber-500 text-amber-950 ring-2 ring-amber-400/35'
                              : glassBtn
                          }`}
                        >
                          <span
                            className="w-8 h-8 rounded-xl flex items-center justify-center shadow-inner border border-black/15"
                            style={{
                              backgroundColor: tool.dot,
                              color: isLightDot ? '#3B2C22' : '#FFFFFF',
                            }}
                          >
                            <ToolIcon className="w-4 h-4" />
                          </span>
                          <span className="text-[11px] font-bold leading-tight text-center">
                            {isEn ? tool.en : tool.zh}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Bottom Bar: Pure View Capsules (All Screens) + Mobile Build Sheet (< md) ── */}
          {!effectiveLocked && (
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
              onPointerDown={(e) => e.stopPropagation()}
            >
              {uiMode === 'view' ? (
                <div className="pointer-events-auto flex items-center gap-2.5">
                  {isVisitingShared ? (
                    <button
                      type="button"
                      onClick={handleReturnToOwnHaven}
                      className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-black text-sm shadow-xl shadow-emerald-900/25 transition"
                    >
                      <Home className="w-4 h-4" />
                      <span>{str.myHavenBtn}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setUiMode('build');
                        setDrawerCollapsed(false);
                        setEcoPanelOpen(false);
                        try { soundEngine.click(); } catch { /* ignore */ }
                      }}
                      className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-black text-sm shadow-xl shadow-emerald-900/25 transition"
                    >
                      <Hammer className="w-4 h-4" />
                      <span>{str.buildBtn}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setUiMode('postcard');
                      setMenuOpen(false);
                      setEcoPanelOpen(false);
                      try { soundEngine.click(); } catch { /* ignore */ }
                    }}
                    className={`inline-flex items-center gap-2 h-11 px-5 rounded-full border font-black text-sm active:scale-[0.98] transition ${glassSurface}`}
                  >
                    <Camera className="w-4 h-4 text-amber-500" />
                    <span>{str.postcardBtn}</span>
                  </button>
                </div>
              ) : (
                /* Mobile Portrait Bottom Sheet (< md only; Desktop/iPad uses sleek Left Dock!) */
                <div className="md:hidden w-full max-w-lg flex justify-center">
                  {drawerCollapsed ? (
                    <div className={`pointer-events-auto flex items-center gap-1.5 p-1.5 rounded-full border ${glassSurface}`}>
                      <button
                        type="button"
                        onClick={() => setDrawerCollapsed(false)}
                        className={`inline-flex items-center gap-1 h-9 px-3 rounded-full border text-xs font-black ${glassBtn}`}
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>{str.expandBtn}</span>
                      </button>
                      <button
                        type="button"
                        disabled={undoStack.length === 0}
                        onClick={handleUndo}
                        className={`w-9 h-9 rounded-full border flex items-center justify-center disabled:opacity-35 ${glassBtn}`}
                      >
                        <Undo2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setUiMode('view')}
                        className="inline-flex items-center gap-1 h-9 px-3.5 rounded-full bg-emerald-600 text-white text-xs font-black"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{str.doneBtn}</span>
                      </button>
                    </div>
                  ) : (
                    <div className={`pointer-events-auto w-full rounded-3xl border p-2 flex flex-col gap-1.5 ${glassSurface}`}>
                      {/* Mobile Row 1 */}
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                          {TOOL_TABS.map((tab) => {
                            const Icon = tab.icon;
                            const selected = activeTab === tab.id && activeTool !== 'erase' && activeTool !== 'pan';
                            return (
                              <button
                                key={tab.id}
                                type="button"
                                onClick={() => {
                                  setActiveTab(tab.id);
                                  if (!tab.tools.some((t) => t.id === activeTool)) {
                                    setActiveTool(tab.tools[0].id);
                                  }
                                }}
                                className={`inline-flex items-center gap-1 h-9 px-2.5 rounded-xl text-[11px] font-bold border whitespace-nowrap ${
                                  selected ? 'bg-emerald-600 text-white border-emerald-500' : glassBtn
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5" />
                                <span>{str.tabs[tab.id]}</span>
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={undoStack.length === 0}
                            onClick={handleUndo}
                            className={`w-9 h-9 rounded-xl border flex items-center justify-center disabled:opacity-35 ${glassBtn}`}
                          >
                            <Undo2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveTool('erase')}
                            className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
                              activeTool === 'erase' ? 'bg-rose-600 text-white border-rose-500' : glassBtn
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDrawerCollapsed(true)}
                            className={`w-9 h-9 rounded-xl border flex items-center justify-center ${glassBtn}`}
                          >
                            <ChevronDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setUiMode('view')}
                            className="h-9 px-2.5 rounded-xl bg-emerald-600 text-white text-xs font-black flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Mobile Row 2: Horizontal Scrollable Tools */}
                      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                        <button
                          type="button"
                          onClick={() => setActiveTool((t) => (t === 'pan' ? currentTabObj.tools[0].id : 'pan'))}
                          className={`shrink-0 h-10 px-3 rounded-xl border flex items-center gap-1.5 text-xs font-bold ${
                            activeTool === 'pan' ? 'bg-sky-600 text-white border-sky-500' : glassBtn
                          }`}
                        >
                          <Hand className="w-4 h-4" />
                          <span>{str.panBtn}</span>
                        </button>
                        {currentTabObj.tools.map((tool) => {
                          const ToolIcon = tool.icon;
                          const selected = activeTool === tool.id;
                          const isLightDot =
                            tool.dot === '#F5F1E6' ||
                            tool.dot === '#FFE082' ||
                            tool.dot === '#FFCA57' ||
                            tool.dot === '#EAB942' ||
                            tool.dot === '#F4B0C0';
                          return (
                            <button
                              key={tool.id}
                              type="button"
                              onClick={() => setActiveTool(tool.id)}
                              className={`shrink-0 h-10 px-2.5 rounded-xl border flex items-center gap-1.5 text-xs font-bold ${
                                selected
                                  ? uiDark
                                    ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                                    : 'bg-amber-50 border-amber-500 text-amber-950'
                                  : glassBtn
                              }`}
                            >
                              <span
                                className="w-6 h-6 rounded-lg flex items-center justify-center border border-black/15"
                                style={{
                                  backgroundColor: tool.dot,
                                  color: isLightDot ? '#3B2C22' : '#FFFFFF',
                                }}
                              >
                                <ToolIcon className="w-3.5 h-3.5" />
                              </span>
                              <span>{isEn ? tool.en : tool.zh}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── Student 20-Coin 24h Day-Pass Gate (shown only when passLocked & not guest) ── */}
          {effectiveLocked && (
            <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/35 backdrop-blur-sm">
              <div className={`w-full max-w-sm rounded-3xl border p-6 flex flex-col items-center text-center gap-4 ${glassSurface}`}>
                <span className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-500 flex items-center justify-center">
                  <Lock className="w-6 h-6" />
                </span>
                <div className="flex flex-col gap-1">
                  <h2 className="text-lg font-black">{str.passModal.title}</h2>
                  <p className="text-xs opacity-75 leading-relaxed">{str.passModal.subtitle}</p>
                </div>

                <div className={`w-full rounded-2xl border px-4 py-3 flex items-center justify-between text-xs font-bold ${glassBtn}`}>
                  <span className="inline-flex items-center gap-1.5">
                    <Coins className="w-4 h-4 text-amber-500" />
                    <span>{str.passModal.costLabel}</span>
                  </span>
                  <span className="opacity-75">
                    {str.passModal.balanceLabel}: {coinBalance}
                  </span>
                </div>

                <div className="w-full flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={buyingPass || coinBalance < passCost}
                    onClick={handleConfirmPass}
                    className="w-full h-11 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-black text-sm shadow-lg shadow-emerald-900/20 transition"
                  >
                    {str.passModal.buyBtn}
                  </button>
                  {coinBalance < passCost && (
                    <span className="text-[11px] font-bold text-rose-500">{str.passModal.notEnough}</span>
                  )}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setGuestOverride(true)}
                      className={`flex-1 h-10 rounded-xl border text-xs font-bold transition ${glassBtn}`}
                    >
                      {str.passModal.guestBtn}
                    </button>
                    {onBack && (
                      <button
                        type="button"
                        onClick={onBack}
                        className={`h-10 px-4 rounded-xl border text-xs font-bold transition ${glassBtn}`}
                      >
                        {str.passModal.backBtn}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ── Postcard Studio Overlay ── */}
      {uiMode === 'postcard' && (
        <PostcardStudioModal
          engineRef={engineRef}
          grid={grid}
          timeOfDay={timeOfDay}
          timeOptions={timeOptions}
          onSelectTimeOfDay={handleSelectTime}
          shareUrl={shareUrl}
          isEn={isEn}
          isDark={uiDark}
          onClose={() => setUiMode('view')}
          onNotify={showToast}
        />
      )}
    </div>
  );
}
