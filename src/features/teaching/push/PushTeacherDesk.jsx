import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ClipboardList,
  Lock,
  Pause,
  Pencil,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  Save,
  Settings2,
  SkipForward,
  Sparkles,
  Trash2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { getUnitsForBook } from '../data/curriculumUnits';
import { buildPushQuestionBank, parseManualSentence, parseManualWord } from './pushQuestions';

const SAVED_DECK_KEY = 'wv-push-saved-decks-v1';

function loadSavedDecks() {
  try {
    return JSON.parse(localStorage.getItem(SAVED_DECK_KEY)) || [];
  } catch {
    return [];
  }
}

export function PushTeacherDesk({
  open,
  onClose,
  isZh,
  state,
  words,
  sentences,
  course,
  teacherQrUrl,
  isRemoteTeacher = false,
  onCommand,
  onLeaveRoom,
  onReclaim,
}) {
  const [tab, setTab] = useState('rules');
  const [book, setBook] = useState(Number(course?.book) || 5);
  const [unit, setUnit] = useState(String(course?.unit ?? 'all'));
  const [deckMode, setDeckMode] = useState('sentence');
  const [manualZh, setManualZh] = useState('');
  const [manualEn, setManualEn] = useState('');
  const [manualDist, setManualDist] = useState('');
  const [editingIdx, setEditingIdx] = useState(null);
  const [editZh, setEditZh] = useState('');
  const [editEn, setEditEn] = useState('');
  const [editDist, setEditDist] = useState('');
  const [savedDecks, setSavedDecks] = useState(loadSavedDecks);
  const [statusMsg, setStatusMsg] = useState('');

  const availableBank = useMemo(
    () =>
      buildPushQuestionBank({
        book,
        unit,
        mode: deckMode,
        words,
        sentences: unit === String(course?.unit ?? 'all') && book === (Number(course?.book) || 5) ? sentences : null,
      }),
    [book, unit, deckMode, words, sentences, course?.book, course?.unit],
  );

  if (!open || !state) return null;

  const L = (zh, en) => (isZh ? zh : en);
  const deck = Array.isArray(state.deck) ? state.deck : [];
  const queues = state.queues || { red: [], blue: [] };
  const activeIds = state.activeIds || { red: [], blue: [] };
  const biomeMode = state.biomeMode || state.biome || 'arctic';
  const effectsEnabled = state.effectsEnabled !== false;
  const waitingAssistEnabled = state.waitingAssistEnabled !== false;
  const distractorCount = Number(state.distractorCount) || 0;
  const playersPerTeam = Number(state.playersPerTeam) || 3;
  const durationSec = Math.round(Number(state.duration) || (Number(state.durationMs) || 90000) / 1000);
  const curIdx = Number.isInteger(state.index) ? state.index : 0;
  const firstEditable = state.code === 'DEMO' || ['lobby', 'ready'].includes(state.phase) ? 0 : curIdx + 1;

  const flash = (msg) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(''), 2200);
  };

  const handleAddManual = (insertAt = deck.length) => {
    const item = deckMode === 'word-letters'
      ? parseManualWord(manualZh, manualEn, manualDist)
      : parseManualSentence(manualZh, manualEn, manualDist);
    if (!item) {
      flash(L('請輸入有效內容（2～10 個字詞／字母）', 'Enter a valid item (2-10 words/letters)'));
      return;
    }
    const clampedAt = Math.max(firstEditable, Math.min(deck.length, insertAt));
    onCommand('edit', { op: 'insert', index: clampedAt, card: item });
    setManualZh('');
    setManualEn('');
    setManualDist('');
    flash(clampedAt === firstEditable ? L('已插到下一題！', 'Inserted next!') : L('已加到最後！', 'Appended to end!'));
  };

  const startEditRow = (idx, item) => {
    setEditingIdx(idx);
    setEditZh(item.zh || '');
    setEditEn(item.en || (item.tokens || []).join(item.mode === 'word' ? '' : ' '));
    setEditDist((item.distractors || []).join(', '));
  };

  const saveEditRow = (idx, origItem) => {
    const isWord = origItem.mode === 'word';
    const parsed = isWord
      ? parseManualWord(editZh, editEn, editDist)
      : parseManualSentence(editZh, editEn, editDist);
    if (!parsed) {
      flash(L('修改內容無效（須含 2～10 個字詞／字母）', 'Invalid edit (2-10 words/letters required)'));
      return;
    }
    onCommand('edit', { op: 'replace', index: idx, card: parsed });
    setEditingIdx(null);
    flash(L('已更新題目！', 'Question updated!'));
  };

  const handleLoadBank = () => {
    if (!availableBank.length) {
      flash(L('此範圍目前沒有可用題目', 'No questions available in this range'));
      return;
    }
    onCommand('edit', { op: 'bank', deck: availableBank.slice(0, 20) });
    flash(L(`已載入 ${Math.min(20, availableBank.length)} 題`, `Loaded ${Math.min(20, availableBank.length)} items`));
  };

  const handleSaveDeck = () => {
    if (!deck.length) return;
    const name = window.prompt(L('請輸入題單名稱', 'Deck name'));
    if (!name?.trim()) return;
    const nextList = [
      { name: name.trim().slice(0, 36), deck },
      ...savedDecks.filter((d) => d.name !== name.trim()),
    ].slice(0, 12);
    try {
      localStorage.setItem(SAVED_DECK_KEY, JSON.stringify(nextList));
      setSavedDecks(nextList);
      flash(L('題單已儲存到此裝置', 'Deck saved on this device'));
    } catch {
      flash(L('裝置儲存空間無法使用', 'Storage unavailable'));
    }
  };

  const handleMoveDeck = (idx, dir) => {
    const target = idx + dir;
    if (idx < firstEditable || target < firstEditable || target >= deck.length) return;
    onCommand('edit', { op: 'order', index: idx, to: target });
    flash(L('已調整題序', 'Reordered'));
  };

  return (
    <div className="wp-backdrop" role="dialog" aria-modal="true" aria-label={L('教師設定與控場', 'Teacher desk')}>
      <div className="wp-modal">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <Settings2 className="size-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-black sm:text-lg">
              {isRemoteTeacher ? L('教師機控場台', 'Teacher Phone') : L('教師設定與控場', 'Teacher Settings')}
            </h2>
            {state.code && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                #{state.code}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label={L('關閉', 'Close')}
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/70">
          {[
            { id: 'rules', icon: Sparkles, zh: '玩法與特效', en: 'Rules' },
            { id: 'deck', icon: ClipboardList, zh: '字句庫', en: 'Deck' },
            { id: 'members', icon: Users, zh: '成員與輪值', en: 'Members' },
            { id: 'teacher-qr', icon: QrCode, zh: '教師機', en: 'Teacher QR' },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition sm:text-sm ${
                  active
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="size-4" />
                {L(item.zh, item.en)}
              </button>
            );
          })}
        </div>

        {/* Quick Action Strip */}
        <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-slate-200 bg-white px-4 py-2 dark:border-slate-700 dark:bg-slate-900">
          {state.phase === 'lobby' || state.phase === 'ready' ? (
            <button
              type="button"
              onClick={() => {
                onCommand('start');
                onClose();
              }}
              className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-700"
            >
              <Play className="size-3.5" /> {L('開始本題', 'Start Round')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onCommand(state.paused ? 'resume' : 'pause')}
              className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-amber-600"
            >
              {state.paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
              {state.paused ? L('繼續', 'Resume') : L('暫停', 'Pause')}
            </button>
          )}
          <button
            type="button"
            onClick={() => onCommand('restart')}
            className="flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
          >
            <RotateCcw className="size-3.5" /> {L('重開本題', 'Replay')}
          </button>
          <button
            type="button"
            onClick={() => onCommand('skip')}
            className="flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
          >
            <SkipForward className="size-3.5" /> {L('跳題', 'Skip')}
          </button>
          <button
            type="button"
            onClick={() => onCommand('lock', { locked: !state.locked })}
            className="flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
          >
            {state.locked ? <Lock className="size-3.5" /> : <Unlock className="size-3.5" />}
            {state.locked ? L('已鎖定入場', 'Locked') : L('開放掃碼', 'Open')}
          </button>
          {onLeaveRoom && (
            <button
              type="button"
              onClick={onLeaveRoom}
              className="flex items-center gap-1 rounded-lg border border-rose-300 px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/40"
            >
              {L('結束連線房', 'Close Room')}
            </button>
          )}
          {statusMsg && (
            <span className="ml-auto rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
              {statusMsg}
            </span>
          )}
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 text-sm">
          {tab === 'rules' && (
            <div className="space-y-4">
              {/* Biome selector */}
              <div>
                <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {L('場景主題', 'Scene Theme')}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'arctic', zh: '北極冰原', en: 'Arctic Ice' },
                    { id: 'savanna', zh: '非洲大草原', en: 'Savanna' },
                    { id: 'random', zh: '每題隨機', en: 'Random' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onCommand('settings', { biomeMode: opt.id })}
                      className={`rounded-xl border-2 px-3 py-2.5 text-xs font-black transition sm:text-sm ${
                        biomeMode === opt.id
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200'
                          : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                      }`}
                    >
                      {L(opt.zh, opt.en)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Effects Toggle (Pure Mode) */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                <div>
                  <p className="font-extrabold">{L('場景特效（滑冰／強風／犀牛大象）', 'Scene Effects (Slide / Wind / Stampede)')}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {effectsEnabled
                      ? L('目前開啟：冰原慣性與強風、草原犀牛大象衝鋒', 'Active: Ice glide & wind, savanna stampedes')
                      : L('已關閉（純淨教學模式：無滑、無風、無動物）', 'Off (Pure Mode: no slide, wind, or animals)')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onCommand('settings', { effectsEnabled: !effectsEnabled })}
                  className={`relative h-8 w-14 shrink-0 rounded-full transition ${
                    effectsEnabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                  }`}
                  aria-label={L('切換場景特效', 'Toggle scene effects')}
                >
                  <span
                    className={`absolute left-0 top-1 size-6 rounded-full bg-white shadow transition-transform ${
                      effectsEnabled ? 'translate-x-7' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Waiting Bench Hint Squad Toggle */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                <div>
                  <p className="font-extrabold">{L('待機智囊團支援（拖曳解鎖大屏提示）', 'Bench Hint Squad (Drag to Unlock Hints)')}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {waitingAssistEnabled
                      ? L('開啟：待機平板拖曳排句，達半數送出後於該隊凹槽顯示全部答對字槽半透明提示', 'On: Waiting iPads drag sentences; ≥50% submitted unlocks consensus hints on that team’s strip')
                      : L('已關閉：待機平板維持靜止候場（零互動）', 'Off: Waiting iPads stay in static standby')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onCommand('settings', { waitingAssistEnabled: !waitingAssistEnabled })}
                  className={`relative h-8 w-14 shrink-0 rounded-full transition ${
                    waitingAssistEnabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                  }`}
                  aria-label={L('切換待機智囊團支援', 'Toggle bench hint squad')}
                >
                  <span
                    className={`absolute left-0 top-1 size-6 rounded-full bg-white shadow transition-transform ${
                      waitingAssistEnabled ? 'translate-x-7' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Players per team */}
              <div>
                <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {L('每隊每次上場人數（排隊自動輪替）', 'Players Per Team (Batch Queue Rotation)')}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onCommand('settings', { playersPerTeam: n })}
                      className={`rounded-xl border-2 px-3 py-2 text-xs font-black transition sm:text-sm ${
                        playersPerTeam === n
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {L(`${n}v${n}（每批 ${n} 人）`, `${n}v${n} (${n}/batch)`)}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {L('例：隊伍排隊 1~6 號、每批 3 人 → 依序 1,2,3 → 4,5,6 自動循環。', 'Example: queue 1-6 with 3/batch rotates 1,2,3 → 4,5,6.')}
                </p>
              </div>

              {/* Distractor blocks & duration */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-xs font-extrabold text-slate-500 dark:text-slate-400">
                    {L('干擾字磚數量', 'Distractor Blocks')}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {[0, 1, 2].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => onCommand('settings', { distractorCount: d })}
                        className={`rounded-lg border-2 py-1.5 text-xs font-black ${
                          distractorCount === d
                            ? 'border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {d === 0 ? L('無', 'Off') : `+${d}`}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-slate-500 dark:text-slate-400">
                    {L(`每題作答時間：${durationSec} 秒`, `Round Timer: ${durationSec}s`)}
                  </label>
                  <input
                    type="range"
                    min={30}
                    max={180}
                    step={10}
                    value={durationSec}
                    onChange={(e) => onCommand('settings', { duration: Number(e.target.value) })}
                    className="w-full accent-indigo-600"
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'deck' && (
            <div className="space-y-4">
              {/* Curriculum loader */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                <p className="mb-2 text-xs font-extrabold text-slate-600 dark:text-slate-300">
                  {L('從課本字句庫載入', 'Load From Curriculum Bank')}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={book}
                    onChange={(e) => {
                      setBook(Number(e.target.value));
                      setUnit('all');
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold dark:border-slate-600 dark:bg-slate-900"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((b) => (
                      <option key={b} value={b}>{L(`第 ${b} 冊`, `Book ${b}`)}</option>
                    ))}
                  </select>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold dark:border-slate-600 dark:bg-slate-900"
                  >
                    <option value="all">{L('全冊', 'All units')}</option>
                    {getUnitsForBook(book).map((u) => (
                      <option key={u.id} value={u.unit}>U{u.unit}</option>
                    ))}
                  </select>
                  <select
                    value={deckMode}
                    onChange={(e) => setDeckMode(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold dark:border-slate-600 dark:bg-slate-900"
                  >
                    <option value="sentence">{L('單字拼句型', 'Sentences')}</option>
                    <option value="word-letters">{L('字母拼單字', 'Letters')}</option>
                  </select>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {L(`可用 ${availableBank.length} 題`, `${availableBank.length} available`)}
                  </span>
                  <button
                    type="button"
                    onClick={handleLoadBank}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-indigo-700"
                  >
                    {L('套用課本題庫', 'Apply Bank')}
                  </button>
                </div>
              </div>

              {/* Manual add */}
              <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <p className="mb-2 text-xs font-extrabold text-slate-600 dark:text-slate-300">
                  {L('手動新增句子／單字', 'Add Custom Sentence / Word')}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    value={manualZh}
                    onChange={(e) => setManualZh(e.target.value)}
                    placeholder={L('中文提示（例如：你空閒做什麼？）', 'Prompt / Chinese meaning')}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-900"
                  />
                  <input
                    value={manualEn}
                    onChange={(e) => setManualEn(e.target.value)}
                    placeholder={deckMode === 'word-letters' ? 'supermarket' : 'What do you do in your free time?'}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-900"
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <input
                    value={manualDist}
                    onChange={(e) => setManualDist(e.target.value)}
                    placeholder={L('干擾字（選填，空白或逗號分隔）', 'Optional distractors (comma-separated)')}
                    className="min-w-[160px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddManual(firstEditable)}
                    className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-indigo-700"
                  >
                    <Plus className="size-3.5" /> {L('插到下一題', 'Insert next')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddManual(deck.length)}
                    className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-700"
                  >
                    <Plus className="size-3.5" /> {L('加到最後', 'Append end')}
                  </button>
                </div>
              </div>

              {/* Current deck list */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
                    {L(`目前題單（${deck.length} 題）`, `Current Deck (${deck.length})`)}
                  </p>
                  <button
                    type="button"
                    onClick={handleSaveDeck}
                    className="flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
                  >
                    <Save className="size-3.5" /> {L('儲存題單', 'Save Deck')}
                  </button>
                </div>
                {savedDecks.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pb-1">
                    {savedDecks.map((sd) => (
                      <button
                        key={sd.name}
                        type="button"
                        onClick={() => onCommand('edit', { op: 'bank', deck: sd.deck })}
                        className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                      >
                        {L('載入', 'Load')}: {sd.name}
                      </button>
                    ))}
                  </div>
                )}
                {deck.map((item, idx) => {
                  const locked = idx < firstEditable;
                  const isEditing = editingIdx === idx;
                  return (
                    <div
                      key={item.id || `${idx}-${item.zh}`}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                        idx === curIdx
                          ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40'
                          : locked
                            ? 'border-slate-200/70 bg-slate-50/60 opacity-70 dark:border-slate-800 dark:bg-slate-900/50'
                            : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {isEditing ? (
                        <div className="space-y-2 py-1">
                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            <input
                              value={editZh}
                              onChange={(e) => setEditZh(e.target.value)}
                              placeholder={L('中文提示', 'Prompt')}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-600 dark:bg-slate-900"
                            />
                            <input
                              value={editEn}
                              onChange={(e) => setEditEn(e.target.value)}
                              placeholder={L('英文句子／單字', 'English')}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-600 dark:bg-slate-900"
                            />
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            <input
                              value={editDist}
                              onChange={(e) => setEditDist(e.target.value)}
                              placeholder={L('干擾字（選填）', 'Distractors')}
                              className="min-w-[140px] flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-600 dark:bg-slate-900"
                            />
                            <button
                              type="button"
                              onClick={() => saveEditRow(idx, item)}
                              className="flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 font-extrabold text-white hover:bg-emerald-700"
                            >
                              <Check className="size-3.5" /> {L('儲存', 'Save')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingIdx(null)}
                              className="rounded border border-slate-300 px-2.5 py-1 font-bold dark:border-slate-600"
                            >
                              {L('取消', 'Cancel')}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <span className="mr-1.5 font-black text-indigo-600 dark:text-indigo-400">#{idx + 1}</span>
                            {locked && (
                              <span className="mr-1 rounded bg-slate-200 px-1 py-0.5 text-[10px] font-black text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                                {idx === curIdx ? L('本題', 'Now') : L('已出', 'Played')}
                              </span>
                            )}
                            <span className="font-bold">{item.zh}</span>
                            <span className="ml-2 text-slate-500 dark:text-slate-400">{(item.tokens || []).join(' ')}</span>
                          </div>
                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              disabled={locked || idx === firstEditable}
                              title={locked ? L('已出題鎖定', 'Locked') : L('上移', 'Move up')}
                              onClick={() => handleMoveDeck(idx, -1)}
                              className="rounded p-1 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-slate-700"
                            >
                              <ArrowUp className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={locked || idx === deck.length - 1}
                              title={locked ? L('已出題鎖定', 'Locked') : L('下移', 'Move down')}
                              onClick={() => handleMoveDeck(idx, 1)}
                              className="rounded p-1 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-slate-700"
                            >
                              <ArrowDown className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={locked}
                              title={locked ? L('已出題鎖定', 'Locked') : L('編輯', 'Edit')}
                              onClick={() => startEditRow(idx, item)}
                              className="rounded p-1 text-indigo-600 hover:bg-indigo-50 disabled:opacity-30 dark:text-indigo-300 dark:hover:bg-indigo-950/40"
                            >
                              <Pencil className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={locked || deck.length <= 1}
                              title={locked ? L('已出題鎖定', 'Locked') : L('刪除', 'Delete')}
                              onClick={() => {
                                if (window.confirm(L(`刪除第 ${idx + 1} 題？`, `Delete question #${idx + 1}?`))) {
                                  onCommand('edit', { op: 'remove', index: idx });
                                }
                              }}
                              className="rounded p-1 text-rose-600 hover:bg-rose-50 disabled:opacity-30 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'members' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {['red', 'blue'].map((team) => {
                const list = queues[team] || [];
                const activeSet = new Set(activeIds[team] || []);
                return (
                  <div
                    key={team}
                    className={`rounded-xl border-2 p-3 ${
                      team === 'red'
                        ? 'border-rose-300 bg-rose-50/50 dark:border-rose-800 dark:bg-rose-950/20'
                        : 'border-sky-300 bg-sky-50/50 dark:border-sky-800 dark:bg-sky-950/20'
                    }`}
                  >
                    <h3 className="mb-2 text-sm font-black">
                      {team === 'red' ? L('紅隊隊列', 'Red Queue') : L('藍隊隊列', 'Blue Queue')} ({list.length})
                    </h3>
                    {list.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-500">{L('尚無學生加入', 'No players joined yet')}</p>
                    ) : (
                      <div className="space-y-1.5">
                        {list.map((p, idx) => {
                          const isActive = activeSet.has(p.id);
                          return (
                            <div
                              key={p.id}
                              className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs shadow-sm dark:bg-slate-900"
                            >
                              <div className="min-w-0 flex-1">
                                <span className="mr-1 font-black text-slate-400">{idx + 1}.</span>
                                <span className={`font-extrabold ${!p.online ? 'opacity-45 line-through' : ''}`}>{p.name}</span>
                                {isActive && (
                                  <span className="ml-1.5 rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-black text-white">
                                    {L('上場中', 'ON')}
                                  </span>
                                )}
                              </div>
                              <div className="flex shrink-0 gap-1">
                                <button
                                  type="button"
                                  onClick={() => onCommand('member', { op: 'moveTeam', id: p.id })}
                                  className="rounded border border-slate-200 px-1.5 py-0.5 font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                                >
                                  {L('換隊', 'Swap')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onCommand('member', { op: 'kick', id: p.id })}
                                  className="rounded border border-rose-200 px-1.5 py-0.5 font-bold text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:hover:bg-rose-950/40"
                                >
                                  {L('移出', 'Kick')}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'teacher-qr' && (
            <div className="flex flex-col items-center gap-3 py-2 text-center">
              <p className="max-w-md text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
                {L(
                  '用老師的手機或平板掃描下方 QR，驗證教師身分後即可接手控場、私密檢視題庫、關閉特效與管理隊列；大螢幕會自動保持純淨投影。',
                  'Scan with your phone/tablet to take over as a private Teacher Phone. Verify with your teacher account or room PIN to control rules, deck, and queues.'
                )}
              </p>
              {teacherQrUrl ? (
                <div className="rounded-2xl border-2 border-indigo-200 bg-white p-3 shadow">
                  <img src={teacherQrUrl} alt={L('教師機 QR', 'Teacher Phone QR')} className="size-48" />
                </div>
              ) : (
                <div className="flex size-48 items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-600">
                  {L('目前為本機單機試玩模式；建立連線房間後即可顯示教師機 QR。', 'Start a live room to generate a Teacher Phone takeover QR.')}
                </div>
              )}
              {!state.control && onReclaim && (
                <button
                  type="button"
                  onClick={onReclaim}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-black text-white hover:bg-indigo-700"
                >
                  {L('在大螢幕收回控制權', 'Reclaim control on this screen')}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
