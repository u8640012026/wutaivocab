import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Home,
  RotateCcw,
  RotateCw,
  RefreshCw,
  Share2,
  Sun,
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
} from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import { soundEngine } from '../../services/audio';
import {
  GRID_SIZE,
  LOCAL_STORAGE_KEY,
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
import { WutaiClayDioramaController } from './havenClay3D';

const TOOL_TABS = [
  {
    id: 'terrain',
    icon: Shovel,
    zh: '地形鏟子',
    en: 'Terrain',
    tools: [
      { id: 'raise', zh: '墊高 +1', en: 'Raise +1', dot: '#83B35B', icon: ArrowUp, descZh: '將空地堆高成圓潤山坡（限 ±1）', descEn: 'Raise empty clay land (+1 slope)' },
      { id: 'lower', zh: '挖低 -1', en: 'Lower -1', dot: '#4EC2D4', icon: ArrowDown, descZh: '挖低成透明滴膠溪水（限 ±1）', descEn: 'Dig down to resin stream (-1)' },
      { id: 'level', zh: '整平 0', en: 'Level 0', dot: '#AC7A50', icon: Minus, descZh: '將空地整回平地草坡', descEn: 'Flatten empty tile to 0' },
    ],
  },
  {
    id: 'build',
    icon: Hammer,
    zh: '建築與動線',
    en: 'Build & Path',
    tools: [
      { id: 'floor', zh: '石地板', en: 'Slate Floor', dot: '#73808D', icon: Grid3x3, descZh: '手鋪圓角魯凱石板地基（臨坡自動長小石階）', descEn: 'Lay clay slate flagstones (auto steps at slopes)' },
      { id: 'wall', zh: '石板牆', en: 'Slate Wall', dot: '#596673', icon: Layers, descZh: '相鄰自動連牆補轉角＋自動補原木直橫樑', descEn: 'Auto-connects walls, corners & timber beams' },
      { id: 'door', zh: '門口', en: 'Door', dot: '#B9885A', icon: DoorOpen, descZh: '點在牆上開原木大門（小貓也會從門進出！）', descEn: 'Place wooden doorway on walls (cats walk through!)' },
      { id: 'window', zh: '窗戶', en: 'Window', dot: '#FFCA57', icon: LayoutGrid, descZh: '點在牆上開木百葉窗（傍晚自動發暖黃光）', descEn: 'Place warm glowing window on walls' },
      { id: 'roof', zh: '一鍵屋頂', en: 'Whole Roof', dot: '#6B7987', icon: Home, descZh: '點封閉房間一鍵蓋整座石瓦屋頂（再點移除）', descEn: 'Tap enclosed room to roof whole house' },
      { id: 'bridge', zh: '跨溪木橋', en: 'Wood Bridge', dot: '#A8784C', icon: Waves, descZh: '點在滴膠溪水上自動架起原木小拱橋', descEn: 'Place arched wooden bridge over stream water' },
      { id: 'stepping_stone', zh: '踏石小徑', en: 'Stone Path', dot: '#8694A2', icon: Footprints, descZh: '在草地上鋪出自然不規則圓石踏步小路', descEn: 'Lay organic stepping-stone garden footpath' },
    ],
  },
  {
    id: 'farm',
    icon: Sprout,
    zh: '霧臺農林',
    en: 'Farm & Flora',
    tools: [
      { id: 'fence', zh: '矮木柵欄', en: 'Wood Fence', dot: '#A8784C', icon: Fence, descZh: '圍成封閉區即自動翻耕變成肥沃農地！', descEn: 'Enclose an area to auto-form farmland!' },
      { id: 'taro', zh: '水芋', en: 'Water Taro', dot: '#3F8748', icon: Leaf, descZh: '種在農地上的立體心形黏土水芋葉', descEn: 'Plant sculpted clay water taro on farmland' },
      { id: 'quinoa', zh: '紅藜', en: 'Red Quinoa', dot: '#D9493B', icon: Sparkles, descZh: '種在農地上的紅橘金三色魯凱紅藜果穗', descEn: 'Plant vibrant Formosan red quinoa' },
      { id: 'millet', zh: '小米', en: 'Millet', dot: '#EAB942', icon: Wheat, descZh: '種在農地上的金黃垂穗小米', descEn: 'Plant golden foxtail millet' },
      { id: 'aiyu_trellis', zh: '愛玉棚架', en: 'Aiyu Trellis', dot: '#68AB54', icon: Trees, descZh: '垂吊翠綠愛玉果的霧臺神山木棚架', descEn: 'Shenshan Aiyu jelly fig pergola' },
      { id: 'coffee_bush', zh: '高山咖啡', en: 'Coffee Bush', dot: '#C94438', icon: Coffee, descZh: '結滿紅通通咖啡果的霧臺高山咖啡叢', descEn: 'Wutai highland coffee bush with red cherries' },
      { id: 'millet_rack', zh: '曬小米架', en: 'Millet Rack', dot: '#E0A838', icon: Wheat, descZh: '掛滿金黃曬乾小米束的傳統竹架', descEn: 'Traditional bamboo millet drying rack' },
      { id: 'cherry_tree', zh: '櫻花樹', en: 'Sakura Tree', dot: '#F4B0C0', icon: Flower2, descZh: '曲幹粉嫩的軟陶霧臺櫻花樹', descEn: 'Fluffy pastel clay cherry blossom tree' },
      { id: 'mountain_tree', zh: '山林樹', en: 'Forest Tree', dot: '#78A54C', icon: Trees, descZh: '層疊圓瓣的大武山常綠樹', descEn: 'Tiered mountain evergreen clay tree' },
      { id: 'lily', zh: '野百合', en: 'Wild Lily', dot: '#F5F1E6', icon: Flower2, descZh: '六瓣金蕊的台灣原生野百合', descEn: 'Formosan wild lily cluster' },
      { id: 'fern_rock', zh: '山蘇苔石', en: 'Fern Rock', dot: '#5B9A4C', icon: Leaf, descZh: '點綴溪岸與樹蔭的苔蘚石與山蘇蕨類', descEn: 'Mossy boulder with Bird-nest fern fronds' },
    ],
  },
  {
    id: 'nature',
    icon: Landmark,
    zh: '魯凱庭院',
    en: 'Rukai Yard',
    tools: [
      { id: 'swing', zh: '傳統大鞦韆', en: 'Rukai Swing', dot: '#B58950', icon: Tent, descZh: '霧臺最具代表性的四柱綁藤高挑婚禮大鞦韆', descEn: 'Iconic tall Rukai bamboo ceremonial swing' },
      { id: 'granary', zh: '小米穀倉', en: 'Granary', dot: '#9A693E', icon: Home, descZh: '附防鼠圓木板與石板頂的魯凱高腳穀倉', descEn: 'Stilt millet granary with rat-guard discs' },
      { id: 'slate_table', zh: '石板桌椅', en: 'Slate Table', dot: '#6C7A88', icon: Armchair, descZh: '擺著迷你陶茶壺的圓角石板桌與三張石凳', descEn: 'Courtyard slate table with stone stools' },
      { id: 'totem_stele', zh: '百步蛇石碑', en: 'Viper Stele', dot: '#5D6B78', icon: Landmark, descZh: '立體菱形百步蛇紋與野百合冠的雕刻石板碑', descEn: 'Carved slate stele with viper diamond motifs' },
      { id: 'bamboo_spout', zh: '山泉竹管', en: 'Water Spout', dot: '#689F48', icon: Droplets, descZh: '流淌清澈山泉水進小石盆的翠綠竹筒水渠', descEn: 'Bamboo mountain spring spout & stone basin' },
      { id: 'hearth', zh: '石板火塘', en: 'Slate Hearth', dot: '#FF8C2E', icon: Flame, descZh: '會冒煙泡與橘紅火光的石板火塘', descEn: 'Glowing Rukai slate fire pit with smoke' },
      { id: 'lantern', zh: '石板燈籠', en: 'Slate Lantern', dot: '#FFE082', icon: Lamp, descZh: '傍晚點亮周圍草地的溫馨石板燈籠', descEn: 'Warm glowing Rukai slate lantern' },
      { id: 'totem', zh: '陶壺木墩', en: 'Clay Pot', dot: '#C46745', icon: Landmark, descZh: '原木墩座上的魯凱陶壺與小白百合擺飾', descEn: 'Rukai terracotta clay pot on wood stump' },
    ],
  },
];

const ALL_TOOLS = TOOL_TABS.flatMap((tab) => tab.tools);

function getReasonMessage(reason, isEn) {
  switch (reason) {
    case 'TERRAIN_OCCUPIED':
      return isEn
        ? 'Clear structures, fences or crops on this tile first before shaping terrain.'
        : '上面有建築、柵欄或作物，請先使用「拆除」清除後再更改地貌！';
    case 'NEED_FENCED_FARMLAND':
      return isEn
        ? 'Enclose land with wooden fences first to automatically create farmland!'
        : '請先用「矮木柵欄」圍成封閉空間，內部草地就會自動變成農地喔！';
    case 'NEED_ENCLOSED_WALLS':
      return isEn
        ? 'Enclose a room with slate walls first, then tap to roof the whole building!'
        : '請先用「石板牆」圍出封閉房間，再點一下就能一鍵蓋上一整座屋頂！';
    case 'ON_WATER':
      return isEn
        ? 'Cannot place directly on stream water. Use Bridge or Raise (+1) first.'
        : '溪水上不能直接蓋建物，請改放「跨溪木橋」或先用「墊高 +1」填成平地喔！';
    case 'BRIDGE_NEEDS_WATER':
      return isEn
        ? 'Wooden bridges must be placed over stream water tiles!'
        : '「跨溪木橋」要放在藍綠色的滴膠溪水上喔！';
    case 'MAX_HEIGHT':
      return isEn ? 'Already at max hill elevation (+1).' : '這格已經是最高山坡 (+1) 囉！';
    case 'MIN_HEIGHT':
      return isEn ? 'Already at stream level (-1).' : '這格已經是最低溪谷 (-1) 囉！';
    case 'BLOCKED_BY_BUILDING':
    case 'BLOCKED_BY_STRUCTURE':
      return isEn ? 'Clear the existing structure on this tile first.' : '這格已經有建築物了，請先拆除再放置！';
    default:
      return '';
  }
}

function loadInitialWorld() {
  try {
    const params = new URLSearchParams(window.location.search);
    const shared = params.get('world');
    if (shared) {
      const decoded = decodeWorldFromUrlParam(shared);
      if (decoded) return { grid: decoded, source: 'shared' };
    }
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      const parsed = deserializeWorld(JSON.parse(saved));
      if (parsed) return { grid: parsed, source: 'local' };
    }
  } catch {
    // ignore storage errors
  }
  return { grid: createDemoVillage(GRID_SIZE), source: 'demo' };
}

export default function WutaiHavenLab({ onBack }) {
  const { lang, toggleLang } = useI18n();
  const { isDark, toggleTheme } = useTheme();
  const isEn = lang === 'en';

  const initialData = useMemo(() => loadInitialWorld(), []);
  const [grid, setGrid] = useState(initialData.grid);
  const [isVisitingShared, setIsVisitingShared] = useState(initialData.source === 'shared');
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('build');
  const [activeTool, setActiveTool] = useState('wall');
  const [roofLifted, setRoofLifted] = useState(false);
  const [toast, setToast] = useState(() =>
    initialData.source === 'shared'
      ? (isEn ? 'Read-only visit mode: rotate, zoom & lift roof freely.' : '純參觀欣賞模式：可旋轉、縮放、掀屋頂，不會改動你的家園。')
      : ''
  );

  const viewportRef = useRef(null);
  const engineRef = useRef(null);
  const gridRef = useRef(grid);
  const toolRef = useRef(activeTool);
  const toastTimerRef = useRef(null);

  const pointerStateRef = useRef({
    pointers: new Map(),
    mode: null,
    lastTileKey: null,
    lastX: 0,
    lastY: 0,
    pinchStartDist: 0,
  });

  const farmlandSet = useMemo(() => computeFarmlandSet(grid), [grid]);
  const farmlandRef = useRef(farmlandSet);
  const stats = useMemo(() => computeWorldStats(grid, farmlandSet), [grid, farmlandSet]);

  useEffect(() => { gridRef.current = grid; }, [grid]);
  useEffect(() => { farmlandRef.current = farmlandSet; }, [farmlandSet]);
  useEffect(() => { toolRef.current = activeTool; }, [activeTool]);

  // Auto-save compact blueprint (< 3 KB) to device localStorage (never overwrite while visiting shared link!)
  useEffect(() => {
    if (isVisitingShared) return;
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(serializeWorld(grid)));
    } catch {
      // ignore storage quota errors
    }
  }, [grid, isVisitingShared]);

  // Mount Three.js Handmade Clay Diorama Controller once
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;

    const controller = new WutaiClayDioramaController(el);
    engineRef.current = controller;
    controller.setDarkMode(isDark);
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
    if (engineRef.current) engineRef.current.setDarkMode(isDark);
  }, [isDark]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.setRoofLifted(roofLifted);
  }, [roofLifted]);

  const showToast = useCallback((msg) => {
    if (!msg) return;
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2800);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  // Keyboard shortcuts: Q/E rotate 90°, R lift roof, X clear tool
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.key === 'r' || e.key === 'R') {
        setRoofLifted((v) => !v);
      } else if (e.key === 'q' || e.key === 'Q') {
        engineRef.current?.rotate90(-1);
      } else if (e.key === 'e' || e.key === 'E') {
        engineRef.current?.rotate90(1);
      } else if (e.key === 'x' || e.key === 'X') {
        setActiveTool('erase');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const executeToolOnTile = useCallback((tile, isDrag = false) => {
    if (!tile) return;
    const toolId = toolRef.current;
    if (isDrag && toolId === 'roof') return;

    const prevGrid = gridRef.current;
    const prevFarm = farmlandRef.current;
    const res = applyToolAt(prevGrid, tile.x, tile.y, toolId, prevFarm);

    if (res.ok) {
      const nextFarm = computeFarmlandSet(res.grid);
      setGrid(res.grid);
      try { soundEngine.click(); } catch { /* ignore */ }

      if (toolId === 'fence' && nextFarm.size > prevFarm.size) {
        showToast(
          isEn
            ? `Wooden fence enclosed ${nextFarm.size} fertile farmland tiles! Plant crops now.`
            : `矮木柵欄圍成了 ${nextFarm.size} 格肥沃農地，現在可以種水芋、紅藜或小米了！`
        );
      } else if (toolId === 'roof' && res.action === 'placed') {
        showToast(
          isEn
            ? `Whole clay roof built (${res.tileCount} tiles). Open menu to lift roof.`
            : `已一鍵蓋好一整座黏土石瓦屋頂（${res.tileCount} 格）！可展開右上選單掀開屋頂透視。`
        );
      } else if (toolId === 'roof' && res.action === 'removed') {
        showToast(isEn ? 'Roof removed.' : '已移除整座屋頂。');
      }
    } else if (!isDrag && res.reason && res.reason !== 'UNCHANGED' && res.reason !== 'ALREADY_EMPTY') {
      const msg = getReasonMessage(res.reason, isEn);
      if (msg) showToast(msg);
    }
  }, [isEn, showToast]);

  // ── Pointer & Touch Handlers ──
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

    // Playful easter-egg tap: poking a resting cat / butterfly / fish nudges it to its next spot!
    if (e.button === 0 && eng.pokeCreatureAt(e.clientX, e.clientY)) {
      try { soundEngine.click(); } catch { /* ignore */ }
      return;
    }

    if (isVisitingShared || e.button === 1 || e.button === 2 || e.shiftKey) {
      ps.mode = 'pan';
      ps.lastX = e.clientX;
      ps.lastY = e.clientY;
      return;
    }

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
      eng.panByScreenDelta(e.clientX - ps.lastX, e.clientY - ps.lastY);
      ps.lastX = e.clientX;
      ps.lastY = e.clientY;
      return;
    }

    if (isVisitingShared) {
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
    const ps = pointerStateRef.current;
    ps.pointers.delete(e.pointerId);
    if (ps.pointers.size === 0) {
      ps.mode = null;
      ps.lastTileKey = null;
    }
  };

  const handleWheel = (e) => {
    e.preventDefault();
    engineRef.current?.zoomBy(e.deltaY < 0 ? 1.1 : 0.91);
  };

  const handleLoadDemo = () => {
    setGrid(createDemoVillage(GRID_SIZE));
    setRoofLifted(false);
    try { soundEngine.click(); } catch { /* ignore */ }
    showToast(isEn ? 'Loaded Wutai Clay Demo Village.' : '已載入霧臺軟陶示範家園！');
  };

  const handleClearBlank = () => {
    setGrid(createStarterWorld(GRID_SIZE));
    setRoofLifted(false);
    try { soundEngine.click(); } catch { /* ignore */ }
    showToast(isEn ? 'Reset to clean clay mountain & stream.' : '已重置為乾淨軟陶山地與滴膠溪流。');
  };

  const handleReturnToOwnHaven = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('world');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore history error
    }
    let ownGrid = null;
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) ownGrid = deserializeWorld(JSON.parse(saved));
    } catch {
      // ignore storage error
    }
    setIsVisitingShared(false);
    setGrid(ownGrid || createDemoVillage(GRID_SIZE));
    setRoofLifted(false);
    try { soundEngine.click(); } catch { /* ignore */ }
    showToast(isEn ? 'Returned to your own Wutai Haven.' : '已回到你自己的霧臺軟陶家園！');
  };

  const handleCopyShareLink = async () => {
    const encoded = encodeWorldToUrlParam(grid);
    if (!encoded) return;
    const url = `${window.location.origin}${window.location.pathname}?view=haven-lab&world=${encoded}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(
        isEn
          ? 'Read-only share link copied! Friends can rotate & inspect only.'
          : '已複製純參觀連結！朋友點開只能旋轉欣賞、掀屋頂，不會改動你的家園。'
      );
    } catch {
      showToast(isEn ? 'Copy failed — please copy from address bar.' : '無法存取剪貼簿，請手動複製網址。');
    }
  };

  const currentTabObj = TOOL_TABS.find((t) => t.id === activeTab) || TOOL_TABS[1];
  const activeToolObj = ALL_TOOLS.find((t) => t.id === activeTool);

  const glassPill = isDark
    ? 'bg-slate-900/58 hover:bg-slate-800/72 border-slate-600/45 text-slate-100 shadow-lg shadow-black/25 backdrop-blur-xl'
    : 'bg-white/62 hover:bg-white/80 border-white/70 text-stone-800 shadow-lg shadow-stone-900/10 backdrop-blur-xl';

  const glassBtn = isDark
    ? 'bg-slate-800/65 hover:bg-slate-700/80 border-slate-600/40 text-slate-100'
    : 'bg-white/65 hover:bg-white/90 border-stone-300/60 text-stone-700';

  return (
    <div
      className={`relative h-[100dvh] w-full overflow-hidden select-none ${
        isDark ? 'bg-[#1A2637] text-slate-100' : 'bg-[#F3F0E4] text-stone-800'
      }`}
    >
      {/* ── Full-Bleed 3D Clay Diorama Viewport ── */}
      <div
        ref={viewportRef}
        className={`absolute inset-0 w-full h-full touch-none ${
          isVisitingShared ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => engineRef.current?.setHoverTile(null)}
        onWheel={handleWheel}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* ── Top-Left Minimal Frosted Badge (Title + subtle stats on wider screens, zero emoji) ── */}
      <div
        className="pointer-events-none absolute top-3 left-3 z-20 flex flex-col items-start gap-1.5"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div
          className={`pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl border transition ${glassPill}`}
        >
          <span
            className={`w-6 h-6 rounded-xl flex items-center justify-center ${
              isDark ? 'bg-amber-400/20 text-amber-300' : 'bg-emerald-700/12 text-emerald-800'
            }`}
          >
            {isVisitingShared ? <Binoculars className="w-3.5 h-3.5" /> : <Home className="w-3.5 h-3.5" />}
          </span>
          <span className="font-black text-xs sm:text-sm tracking-tight whitespace-nowrap">
            {isVisitingShared
              ? (isEn ? 'Shared Haven · View Only' : '參觀分享家園 · 唯讀')
              : (isEn ? 'Wutai Clay Haven' : '霧臺軟陶家園')}
          </span>
          <span
            className={`hidden md:inline-flex items-center gap-2.5 pl-2 ml-1 border-l text-[11px] font-semibold ${
              isDark ? 'border-slate-600/50 text-slate-300' : 'border-stone-300/80 text-stone-500'
            }`}
          >
            <span>{isEn ? `Roofs ${stats.houses}` : `石板屋 ${stats.houses}`}</span>
            <span>{isEn ? `Farm ${stats.farmland}` : `農地 ${stats.farmland}`}</span>
            <span>{isEn ? `Crops ${stats.crops}` : `作物 ${stats.crops}`}</span>
          </span>
        </div>

        {/* Active tool hint pill (desktop only, hidden in visit mode & short landscape phone) */}
        {!isVisitingShared && (
          <div
            className={`hidden sm:inline-flex [@media(max-height:500px)]:hidden items-center px-3 py-1 rounded-xl text-[11px] font-medium border backdrop-blur-md ${
              isDark
                ? 'bg-slate-900/52 border-slate-700/50 text-slate-300'
                : 'bg-white/58 border-white/65 text-stone-600'
            }`}
          >
            {activeTool === 'erase' ? (
              <span>
                <strong className="text-rose-500">{isEn ? 'Clear' : '拆除'}</strong>
                {' · '}
                {isEn ? 'Demolish roofs, walls, fences or crops before digging terrain' : '逐層拆除屋頂／牆／柵欄／作物（拆除後才可改地貌）'}
              </span>
            ) : activeToolObj ? (
              <span>
                <strong className={isDark ? 'text-amber-300' : 'text-emerald-800'}>
                  {isEn ? activeToolObj.en : activeToolObj.zh}
                </strong>
                {' · '}
                {isEn ? activeToolObj.descEn : activeToolObj.descZh}
              </span>
            ) : null}
          </div>
        )}
      </div>

      {/* ── Top-Right Frosted Collapsible `<` Action Drawer + Dedicated Frosted Home Return Key ── */}
      <div
        className="absolute top-3 right-3 z-20 flex items-center gap-1.5 max-w-[calc(100vw-24px)]"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Expandable Frosted Toolbar Capsule */}
        <div
          className={`flex items-center gap-1 p-1 rounded-2xl border transition-all duration-200 ${glassPill}`}
        >
          {/* Toggle `<` / `>` Chevron */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className={`w-8 h-8 rounded-xl flex items-center justify-center transition ${
              menuOpen
                ? isDark
                  ? 'bg-amber-500/25 text-amber-200'
                  : 'bg-stone-800/10 text-stone-800'
                : isDark
                  ? 'hover:bg-slate-700/70 text-slate-200'
                  : 'hover:bg-stone-900/8 text-stone-700'
            }`}
            title={menuOpen ? (isEn ? 'Collapse menu' : '收合選單') : (isEn ? 'Expand tools menu' : '展開功能選單')}
            aria-label={menuOpen ? 'Collapse menu' : 'Expand menu'}
          >
            {menuOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          {/* Always-handy compact Roof Lift icon even when collapsed? Keep ONLY when open for max cleanliness — or show active amber indicator on `<`! */}
          {menuOpen && (
            <div className="flex items-center gap-1 pr-0.5 overflow-x-auto max-w-[66vw] sm:max-w-none no-scrollbar">
              <button
                type="button"
                onClick={() => setRoofLifted((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 h-8 rounded-xl text-xs font-bold border whitespace-nowrap transition ${
                  roofLifted
                    ? 'bg-amber-500 text-white border-amber-400 shadow-sm'
                    : glassBtn
                }`}
                title={isEn ? 'Lift roofs to inspect inside (R)' : '掀開屋頂透視室內 (R)'}
              >
                {roofLifted ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">
                  {roofLifted ? (isEn ? 'Lifted' : '已掀屋頂') : (isEn ? 'Lift Roof' : '掀開屋頂')}
                </span>
              </button>

              {isVisitingShared ? (
                <button
                  type="button"
                  onClick={handleReturnToOwnHaven}
                  className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-xl text-xs font-bold border bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-white whitespace-nowrap transition"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>{isEn ? 'My Haven' : '我的家園'}</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleLoadDemo}
                    className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-xl text-xs font-bold border whitespace-nowrap transition ${glassBtn}`}
                    title={isEn ? 'Load Wutai Demo Village' : '載入示範家園'}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">{isEn ? 'Demo' : '示範'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleClearBlank}
                    className={`inline-flex items-center gap-1 px-2 h-8 rounded-xl text-xs font-bold border whitespace-nowrap transition ${glassBtn}`}
                    title={isEn ? 'Reset Blank Mountain' : '清空重蓋'}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span className="hidden lg:inline">{isEn ? 'Reset' : '清空'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-xl text-xs font-bold border whitespace-nowrap transition ${
                      isDark
                        ? 'bg-sky-600/35 hover:bg-sky-500/45 border-sky-400/40 text-sky-100'
                        : 'bg-sky-500/15 hover:bg-sky-500/25 border-sky-400/50 text-sky-900'
                    }`}
                    title={isEn ? 'Copy Read-Only Share Link' : '複製純參觀分享連結'}
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{isEn ? 'Share' : '分享'}</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={toggleTheme}
                className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 transition ${glassBtn}`}
                title={isEn ? 'Toggle Day / Twilight' : '切換白天／傍晚點燈'}
              >
                {isDark ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5 text-amber-600" />}
              </button>

              <button
                type="button"
                onClick={toggleLang}
                className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 transition ${glassBtn}`}
                title={isEn ? 'Switch to 繁體中文' : 'Switch to English'}
              >
                <Languages className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Dedicated Top-Right Frosted House Return Button */}
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 transition ${glassPill}`}
            title={isEn ? 'Return to Portal' : '返回英語學習宇宙首頁'}
            aria-label={isEn ? 'Return to Portal' : '返回首頁'}
          >
            <Home className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* ── Floating Feedback Toast ── */}
      {toast && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-20 max-w-[90vw]">
          <div
            className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold border text-center ${glassPill}`}
          >
            {toast}
          </div>
        </div>
      )}

      {/* ── Right-Side Frosted 90° Rotation & Zoom Cluster ── */}
      <div
        className={`absolute right-3 z-20 flex flex-col gap-1.5 ${
          isVisitingShared
            ? 'bottom-16'
            : 'bottom-28 sm:bottom-28 [@media(max-height:500px)]:bottom-14'
        }`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className={`flex flex-col gap-1 p-1 rounded-2xl border ${glassPill}`}>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => {
                engineRef.current?.rotate90(-1);
                try { soundEngine.click(); } catch { /* ignore */ }
              }}
              className={`w-8 h-8 rounded-xl border flex items-center justify-center transition ${glassBtn}`}
              title={isEn ? 'Rotate Left 90° (Q)' : '左轉 90° (Q)'}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                engineRef.current?.rotate90(1);
                try { soundEngine.click(); } catch { /* ignore */ }
              }}
              className={`w-8 h-8 rounded-xl border flex items-center justify-center transition ${glassBtn}`}
              title={isEn ? 'Rotate Right 90° (E)' : '右轉 90° (E)'}
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => engineRef.current?.zoomBy(1.16)}
              className={`w-8 h-8 rounded-xl border flex items-center justify-center transition ${glassBtn}`}
              title={isEn ? 'Zoom In' : '放大'}
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.zoomBy(0.86)}
              className={`w-8 h-8 rounded-xl border flex items-center justify-center transition ${glassBtn}`}
              title={isEn ? 'Zoom Out' : '縮小'}
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => engineRef.current?.resetView()}
            className={`w-full h-7 rounded-xl border flex items-center justify-center gap-1 text-[11px] font-bold transition ${glassBtn}`}
            title={isEn ? 'Center View' : '重置視角'}
          >
            <Maximize2 className="w-3 h-3" />
            <span>{isEn ? 'Fit' : '置中'}</span>
          </button>
        </div>
      </div>

      {/* ── Bottom Floating Frosted Dock (Visit Mode Pill OR Compact Clay Toolbox) ── */}
      <div
        className="pointer-events-none absolute inset-x-2 sm:inset-x-4 bottom-2.5 [@media(max-height:500px)]:bottom-1.5 z-20 flex justify-center"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {isVisitingShared ? (
          <div
            className={`pointer-events-auto max-w-2xl w-full sm:w-auto flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2 rounded-2xl border text-xs font-bold ${glassPill}`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Binoculars className="w-4 h-4 shrink-0" />
              <span>
                {isEn
                  ? 'Read-Only Visit · Drag to pan, ↺/↻ rotate 90°, tap menu to lift roof'
                  : '純參觀模式（不可改建）· 可拖曳平移、旋轉 90°、展開右上選單掀開屋頂'}
              </span>
            </span>
            <button
              type="button"
              onClick={handleReturnToOwnHaven}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
            >
              <Home className="w-3.5 h-3.5" />
              <span>{isEn ? 'My Haven' : '回到我的家園'}</span>
            </button>
          </div>
        ) : (
          <div
            className={`pointer-events-auto max-w-4xl w-full rounded-2xl border px-2 sm:px-3 py-2 [@media(max-height:500px)]:py-1.5 ${glassPill}`}
          >
            <div className="flex flex-col [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:items-center gap-1.5 sm:gap-2">
              {/* Row 1: Category Tabs + Demolish */}
              <div className="flex items-center justify-between gap-1.5 shrink-0">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {TOOL_TABS.map((tab) => {
                    const Icon = tab.icon;
                    const selected = activeTab === tab.id && activeTool !== 'erase';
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
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition ${
                          selected
                            ? isDark
                              ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                              : 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                            : glassBtn
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span className="[@media(max-height:500px)]:hidden sm:inline">{isEn ? tab.en : tab.zh}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTool('erase')}
                  className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                    activeTool === 'erase'
                      ? 'bg-rose-600 text-white border-rose-500 shadow-sm ring-2 ring-rose-400/50'
                      : isDark
                        ? 'bg-rose-950/60 hover:bg-rose-900/70 border-rose-700/60 text-rose-200'
                        : 'bg-rose-50/85 hover:bg-rose-100 border-rose-300/80 text-rose-700'
                  }`}
                  title={isEn ? 'Clear / Demolish (X)' : '拆除工具 (X)'}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="[@media(max-height:500px)]:hidden sm:inline">{isEn ? 'Clear' : '拆除'}</span>
                </button>
              </div>

              {/* Row 2: Active Category Tools with Clay Swatch + Crisp Lucide Vector Icon */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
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
                      className={`shrink-0 flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-left transition ${
                        selected
                          ? isDark
                            ? 'bg-amber-500/25 border-amber-400 text-amber-100 ring-2 ring-amber-400/35'
                            : 'bg-amber-50/95 border-amber-500 text-amber-950 ring-2 ring-amber-400/40'
                          : glassBtn
                      }`}
                    >
                      <span
                        className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 shadow-inner border border-black/15"
                        style={{
                          backgroundColor: tool.dot,
                          color: isLightDot ? '#3B2C22' : '#FFFFFF',
                        }}
                      >
                        <ToolIcon className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-xs font-bold whitespace-nowrap">
                        {isEn ? tool.en : tool.zh}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
