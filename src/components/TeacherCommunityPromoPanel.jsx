import React, { useState, useEffect, useCallback } from 'react';
import {
  teacherFetchCommunityBoard,
  teacherReplyCommunityMessage,
  teacherModerateCommunityMessage,
  teacherFetchActivityStats,
  teacherSavePromoConfig,
  getWeekNumber
} from '../services/supabase';
import { POPULAR_ACTIVITY_CATALOG, POPULAR_ACTIVITY_MAP } from '../utils/popularActivitiesHelper';
import { getTeacherRpcToken } from '../services/teacherAuthService';
import {
  MessageSquareText,
  Flame,
  Lock,
  Globe,
  Reply,
  Eye,
  EyeOff,
  Trash2,
  Save,
  RotateCw,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

export const TeacherCommunityPromoPanel = ({ mode = 'promo', isZh = true }) => {
  const [boardFilter, setBoardFilter] = useState('all'); // 'all' | 'private' | 'public'
  const [boardItems, setBoardItems] = useState([]);
  const [isLoadingBoard, setIsLoadingBoard] = useState(false);
  const [replyingId, setReplyingId] = useState(null);
  const [replyText, setReplyText] = useState('');

  const [activityStats, setActivityStats] = useState([]);
  const [promoSlot4, setPromoSlot4] = useState('');
  const [promoSlot5, setPromoSlot5] = useState('');
  const [allowGuestPost, setAllowGuestPost] = useState(true);
  const [isLoadingPromo, setIsLoadingPromo] = useState(false);
  const [isSavingPromo, setIsSavingPromo] = useState(false);

  const [toast, setToast] = useState(null);
  const currentWeek = getWeekNumber();

  const loadBoard = useCallback(async () => {
    setIsLoadingBoard(true);
    try {
      const items = await teacherFetchCommunityBoard(boardFilter, 100, getTeacherRpcToken());
      setBoardItems(items);
    } catch (err) {
      setToast({ type: 'error', text: err?.message || '讀取留言失敗' });
    } finally {
      setIsLoadingBoard(false);
    }
  }, [boardFilter]);

  const loadPromo = useCallback(async () => {
    setIsLoadingPromo(true);
    try {
      const res = await teacherFetchActivityStats(currentWeek, getTeacherRpcToken());
      setActivityStats(res.stats || []);
      setPromoSlot4(res.promoSlot4 || '');
      setPromoSlot5(res.promoSlot5 || '');
      setAllowGuestPost(res.allowGuestPost !== false);
    } catch (err) {
      setToast({ type: 'error', text: err?.message || '讀取活動統計失敗' });
    } finally {
      setIsLoadingPromo(false);
    }
  }, [currentWeek]);

  useEffect(() => {
    setToast(null);
    if (mode === 'community') {
      loadBoard();
    } else {
      loadPromo();
    }
  }, [mode, loadBoard, loadPromo]);

  const handleReplySend = async (parentId) => {
    const trimmed = replyText.trim();
    if (!trimmed) return;
    try {
      await teacherReplyCommunityMessage(parentId, trimmed, isZh ? '老師' : 'Teacher', getTeacherRpcToken());
      setReplyText('');
      setReplyingId(null);
      setToast({ type: 'ok', text: isZh ? '已送出老師回覆！' : 'Reply sent!' });
      await loadBoard();
    } catch (err) {
      setToast({ type: 'error', text: err?.message || '回覆失敗' });
    }
  };

  const handleModerate = async (id, action) => {
    try {
      await teacherModerateCommunityMessage(id, action, getTeacherRpcToken());
      setToast({
        type: 'ok',
        text: action === 'delete' ? (isZh ? '已刪除留言' : 'Deleted') : (isZh ? '已更新顯示狀態' : 'Updated')
      });
      await loadBoard();
    } catch (err) {
      setToast({ type: 'error', text: err?.message || '操作失敗' });
    }
  };

  const handleTogglePromoCheckbox = (activityId) => {
    if (promoSlot4 === activityId) {
      setPromoSlot4('');
      return;
    }
    if (promoSlot5 === activityId) {
      setPromoSlot5('');
      return;
    }
    if (!promoSlot4) {
      setPromoSlot4(activityId);
      return;
    }
    if (!promoSlot5) {
      setPromoSlot5(activityId);
      return;
    }
    // 若已選滿 2 個，替換第 5 名卡位
    setPromoSlot5(activityId);
  };

  const handleSavePromo = async () => {
    setIsSavingPromo(true);
    setToast(null);
    try {
      await teacherSavePromoConfig(
        {
          slot4: promoSlot4 || null,
          slot5: promoSlot5 || null,
          allowGuestPost
        },
        getTeacherRpcToken()
      );
      setToast({ type: 'ok', text: isZh ? '已儲存 Promo 卡位與留言設定！' : 'Promo & board settings saved!' });
    } catch (err) {
      setToast({ type: 'error', text: err?.message || '儲存失敗' });
    } finally {
      setIsSavingPromo(false);
    }
  };

  const rootMessages = boardItems.filter((m) => !m.parent_id);
  const repliesByParent = boardItems
    .filter((m) => m.parent_id)
    .reduce((acc, cur) => {
      if (!acc[cur.parent_id]) acc[cur.parent_id] = [];
      acc[cur.parent_id].push(cur);
      return acc;
    }, {});

  return (
    <div className="space-y-4">
      {toast && (
        <div
          className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-black flex items-center gap-2 border ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
              : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
          }`}
        >
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{toast.text}</span>
        </div>
      )}

      {mode === 'promo' ? (
        <div className="space-y-5">
          {/* 隱藏 Promo 卡位設定區 */}
          <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                  <Flame className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-800 dark:text-slate-100">
                    {isZh ? '隱藏 Promo 導流設定（固定卡位 Top 4 / Top 5）' : 'Hidden Promo Slots (Top 4 / Top 5)'}
                  </h3>
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    {isZh
                      ? '不影響真實前 3 名；若勾選活動掉出前 3，將自動空降第 4 或第 5 名引導學生遊玩（最多勾選 2 項）。'
                      : 'Top 1–3 stay organic. Selected activities outside Top 3 are pinned to #4 / #5.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSavePromo}
                disabled={isSavingPromo}
                className="px-4 py-2 rounded-2xl bg-orange-600 hover:bg-orange-500 disabled:bg-slate-400 text-white text-xs sm:text-sm font-black flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingPromo ? (isZh ? '儲存中...' : 'Saving...') : (isZh ? '儲存設定' : 'Save Config')}</span>
              </button>
            </div>

            {/* 目前卡位預覽 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800/50 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-black text-orange-700 dark:text-orange-300 block">
                    {isZh ? '固定卡位 Top 4' : 'Pinned Slot #4'}
                  </span>
                  <span className="text-sm font-black text-slate-800 dark:text-slate-100">
                    {promoSlot4 && POPULAR_ACTIVITY_MAP[promoSlot4]
                      ? (isZh ? POPULAR_ACTIVITY_MAP[promoSlot4].nameZh : POPULAR_ACTIVITY_MAP[promoSlot4].nameEn)
                      : (isZh ? '未指定（自然排序）' : 'None (Organic)')}
                  </span>
                </div>
                {promoSlot4 && (
                  <button
                    type="button"
                    onClick={() => setPromoSlot4('')}
                    className="text-xs font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
                  >
                    {isZh ? '清除' : 'Clear'}
                  </button>
                )}
              </div>

              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-black text-amber-700 dark:text-amber-300 block">
                    {isZh ? '固定卡位 Top 5' : 'Pinned Slot #5'}
                  </span>
                  <span className="text-sm font-black text-slate-800 dark:text-slate-100">
                    {promoSlot5 && POPULAR_ACTIVITY_MAP[promoSlot5]
                      ? (isZh ? POPULAR_ACTIVITY_MAP[promoSlot5].nameZh : POPULAR_ACTIVITY_MAP[promoSlot5].nameEn)
                      : (isZh ? '未指定（自然排序）' : 'None (Organic)')}
                  </span>
                </div>
                {promoSlot5 && (
                  <button
                    type="button"
                    onClick={() => setPromoSlot5('')}
                    className="text-xs font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
                  >
                    {isZh ? '清除' : 'Clear'}
                  </button>
                )}
              </div>
            </div>

            {/* 勾選活動種類清單 */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {POPULAR_ACTIVITY_CATALOG.map((act) => {
                const isSlot4 = promoSlot4 === act.id;
                const isSlot5 = promoSlot5 === act.id;
                const checked = isSlot4 || isSlot5;
                return (
                  <label
                    key={act.id}
                    onClick={() => handleTogglePromoCheckbox(act.id)}
                    className={`p-2.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-1.5 cursor-pointer transition-all select-none ${
                      checked
                        ? 'bg-orange-600 text-white border-orange-500 shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-orange-400'
                    }`}
                  >
                    <span className="truncate">{isZh ? act.nameZh : act.nameEn}</span>
                    <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-md shrink-0 ${
                      checked ? 'bg-black/25 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
                    }`}>
                      {isSlot4 ? '#4' : isSlot5 ? '#5' : `×${act.weight}`}
                    </span>
                  </label>
                );
              })}
            </div>

            {/* 訪客留言權限開關 */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <span className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 block">
                  {isZh ? '允許未登入訪客於留言板發言（每日限 1 則）' : 'Allow guest posts on Campus Board (1/day)'}
                </span>
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {isZh ? '關閉後僅限校內登入學生可留言與回覆' : 'When off, only signed-in students can post.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAllowGuestPost((prev) => !prev)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer shrink-0 ${
                  allowGuestPost
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                {allowGuestPost ? (isZh ? '已開放訪客' : 'Guests Allowed') : (isZh ? '僅限登入學生' : 'Students Only')}
              </button>
            </div>
          </div>

          {/* 教師專用：本週真實活動熱度數據 */}
          <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm sm:text-base font-black text-slate-800 dark:text-slate-100">
                {isZh ? `第 ${currentWeek} 週真實活動熱度統計（僅教師可見）` : `Week ${currentWeek} Activity Stats (Teacher Only)`}
              </h4>
              <button
                type="button"
                onClick={loadPromo}
                disabled={isLoadingPromo}
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <RotateCw className={`w-4 h-4 ${isLoadingPromo ? 'animate-spin' : ''}`} />
              </button>
            </div>
            {activityStats.length === 0 ? (
              <p className="text-xs font-bold text-slate-400 py-4 text-center">
                {isZh ? '本週尚無活動完賽統計紀錄' : 'No completed activity stats this week yet.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {activityStats.map((st, idx) => {
                  const meta = POPULAR_ACTIVITY_MAP[st.feature_id];
                  return (
                    <div
                      key={st.feature_id}
                      className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-black text-slate-800 dark:text-slate-100 truncate block">
                          #{idx + 1} {meta ? (isZh ? meta.nameZh : meta.nameEn) : st.feature_id}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">
                          {isZh ? `完賽 ${st.raw_plays} 次` : `${st.raw_plays} plays`}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 font-mono font-black shrink-0">
                        {st.weighted_score} pt
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* 留言板管理區 */
        <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquareText className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-base sm:text-lg font-black text-slate-800 dark:text-slate-100">
                {isZh ? '校園留言板管理與回覆' : 'Campus Board Moderation'}
              </h3>
            </div>

            <div className="flex items-center gap-1.5">
              {[
                { id: 'all', zh: '全部', en: 'All' },
                { id: 'private', zh: '給管理者的話', en: 'To Admin' },
                { id: 'public', zh: '公開互動牆', en: 'Public' }
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setBoardFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                    boardFilter === f.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {isZh ? f.zh : f.en}
                </button>
              ))}
              <button
                type="button"
                onClick={loadBoard}
                disabled={isLoadingBoard}
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <RotateCw className={`w-4 h-4 ${isLoadingBoard ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {rootMessages.length === 0 ? (
            <p className="text-xs font-bold text-slate-400 py-8 text-center">
              {isZh ? '目前沒有符合條件的留言' : 'No messages found.'}
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">
              {rootMessages.map((msg) => {
                const reps = repliesByParent[msg.id] || [];
                const isHidden = msg.status === 'hidden';
                return (
                  <div
                    key={msg.id}
                    className={`p-3 rounded-2xl border space-y-2 ${
                      isHidden
                        ? 'bg-slate-100/70 dark:bg-slate-800/40 border-slate-300 dark:border-slate-700 opacity-70'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black flex items-center gap-0.5 ${
                          msg.visibility === 'private'
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                            : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        }`}>
                          {msg.visibility === 'private' ? <Lock className="w-2.5 h-2.5" /> : <Globe className="w-2.5 h-2.5" />}
                          <span>{msg.visibility === 'private' ? (isZh ? '給管理者' : 'Private') : (isZh ? '公開' : 'Public')}</span>
                        </span>
                        <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                          {msg.author_name}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          ({msg.author_id})
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingId(msg.id);
                            setReplyText('');
                          }}
                          className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
                        >
                          <Reply className="w-3 h-3" />
                          <span>{isZh ? '回覆' : 'Reply'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleModerate(msg.id, isHidden ? 'unhide' : 'hide')}
                          className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                          title={isHidden ? '顯示' : '隱藏'}
                        >
                          {isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleModerate(msg.id, 'delete')}
                          className="p-1.5 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 cursor-pointer"
                          title="刪除"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 break-words">
                      {msg.content}
                    </p>

                    {reps.length > 0 && (
                      <div className="pl-3 border-l-2 border-emerald-400/60 space-y-1">
                        {reps.map((r) => (
                          <div key={r.id} className="text-xs flex items-center justify-between gap-2 bg-white dark:bg-slate-900 p-2 rounded-xl">
                            <span className="font-bold text-slate-700 dark:text-slate-200 break-words">
                              <strong className="text-emerald-600 dark:text-emerald-400">{r.author_name}: </strong>
                              {r.content}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleModerate(r.id, 'delete')}
                              className="text-rose-500 hover:text-rose-700 shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {replyingId === msg.id && (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value.slice(0, 100))}
                          maxLength={100}
                          placeholder={isZh ? '輸入老師回覆（限 100 字）...' : 'Teacher reply (max 100 chars)...'}
                          className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          onClick={() => handleReplySend(msg.id)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer"
                        >
                          {isZh ? '送出' : 'Send'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
