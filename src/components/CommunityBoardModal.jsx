import React, { useState, useEffect, useCallback } from 'react';
import { useI18n } from '../context/I18nContext';
import { useStudent } from '../context/StudentContext';
import { formatStudentBadge, isGuestStudent } from '../utils/studentIdHelper';
import {
  fetchCommunitySettings,
  fetchPublicCommunityBoard,
  fetchPrivateBoardMessages,
  postCommunityMessage,
  teacherFetchCommunityBoard,
  teacherReplyCommunityMessage
} from '../services/supabase';
import { isSuperuserSession, getTeacherRpcToken } from '../services/teacherAuthService';
import { soundEngine } from '../services/audio';
import {
  MessageSquareText,
  Lock,
  Globe,
  Send,
  RotateCw,
  X,
  Reply,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  User
} from 'lucide-react';

const formatTimeAgo = (isoStr, lang) => {
  if (!isoStr) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoStr).getTime()) / 1000));
  if (diffSec < 60) return lang === 'zh-TW' ? '剛剛' : 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return lang === 'zh-TW' ? `${diffMin} 分鐘前` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return lang === 'zh-TW' ? `${diffHr} 小時前` : `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return lang === 'zh-TW' ? `${diffDay} 天前` : `${diffDay}d ago`;
};

export const CommunityBoardModal = ({ isOpen, onClose }) => {
  const { lang, t } = useI18n();
  const { currentStudent, isLoggedIn, openModal } = useStudent();

  const [activeTab, setActiveTab] = useState('public'); // 'public' | 'private'
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [allowGuestPost, setAllowGuestPost] = useState(true);

  const [draft, setDraft] = useState('');
  const [replyingToId, setReplyingToId] = useState(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'error' | 'ok', text: string }

  const isAdminStudentId = String(currentStudent?.student_id || '') === '980000';
  const teacherRpcToken = getTeacherRpcToken();
  const canManagePrivateBoard = Boolean(isSuperuserSession() && teacherRpcToken);

  const isRegularStudent = Boolean(isLoggedIn && currentStudent && !isGuestStudent(currentStudent));
  const authorId = isRegularStudent
    ? String(currentStudent.student_id || currentStudent.id || '')
    : '';
  const authorName = isRegularStudent
    ? `${currentStudent.nickname || currentStudent.name || '同學'} ${formatStudentBadge(currentStudent, lang)}`.trim()
    : (currentStudent?.nickname || (lang === 'zh-TW' ? '訪客同學' : 'Guest'));
  const authorRole = isRegularStudent ? 'student' : 'guest';

  const loadBoard = useCallback(async (tab = activeTab) => {
    setIsLoading(true);
    try {
      const token = getTeacherRpcToken();
      const useAdminPrivate = tab === 'private' && Boolean(isSuperuserSession() && token);
      const [settings, rows] = await Promise.all([
        fetchCommunitySettings(),
        useAdminPrivate
          ? teacherFetchCommunityBoard('private', 100, token)
          : tab === 'private'
            ? fetchPrivateBoardMessages(authorId)
            : fetchPublicCommunityBoard(30)
      ]);
      setAllowGuestPost(settings.allowGuestPost);
      setItems(rows);
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'zh-TW' ? '載入留言失敗，請稍後重整' : 'Failed to load messages.'
      });
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, authorId, lang]);

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);
    setReplyingToId(null);
    setReplyDraft('');
    loadBoard(activeTab);
  }, [isOpen, activeTab, loadBoard]);

  if (!isOpen) return null;

  const canPost = isRegularStudent || allowGuestPost;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || !canPost) return;
    const trimmed = draft.trim();
    if (!trimmed) return;

    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await postCommunityMessage({
        parentId: null,
        visibility: activeTab,
        authorId,
        authorName,
        authorRole,
        content: trimmed
      });
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error });
        return;
      }
      soundEngine.click();
      setDraft('');
      setFeedback({ type: 'ok', text: t.communitySentOk });
      await loadBoard(activeTab);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReplySubmit = async (parentId) => {
    const trimmed = replyDraft.trim();
    if (isSubmitting || !trimmed) return;
    const useAdminReply = activeTab === 'private' && canManagePrivateBoard;
    if (!useAdminReply && !canPost) return;

    setIsSubmitting(true);
    setFeedback(null);
    try {
      if (useAdminReply) {
        await teacherReplyCommunityMessage(
          parentId,
          trimmed,
          lang === 'zh-TW' ? '管理者' : 'Admin',
          getTeacherRpcToken()
        );
      } else {
        const res = await postCommunityMessage({
          parentId,
          visibility: activeTab,
          authorId,
          authorName,
          authorRole,
          content: trimmed
        });
        if (!res.ok) {
          setFeedback({ type: 'error', text: res.error });
          return;
        }
      }
      soundEngine.click();
      setReplyDraft('');
      setReplyingToId(null);
      setFeedback({ type: 'ok', text: t.communitySentOk });
      await loadBoard(activeTab);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || (lang === 'zh-TW' ? '回覆失敗，請稍後再試' : 'Reply failed.')
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/65 backdrop-blur-sm animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[88dvh] flex flex-col rounded-3xl bg-white dark:bg-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 頂部標題列 */}
        <div className="px-4 py-3 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 dark:from-slate-800 dark:via-emerald-950 dark:to-slate-800 text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <MessageSquareText className="w-5 h-5 text-emerald-100" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black font-heading truncate">
                {t.communityBoardTitle}
              </h2>
              <p className="hidden sm:block text-[11px] font-bold text-emerald-100/90 truncate">
                {t.communityBoardSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                loadBoard(activeTab);
              }}
              disabled={isLoading}
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-all cursor-pointer active:scale-95"
              title={t.communityRefreshBtn}
            >
              <RotateCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                onClose();
              }}
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-all cursor-pointer active:scale-95"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 雙分頁切換：公開互動牆 / 給管理者的話 */}
        <div className="px-3 sm:px-4 pt-3 pb-2 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 shrink-0 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                setActiveTab('public');
              }}
              className={`py-2 px-3 rounded-2xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                activeTab === 'public'
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-500/20'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Globe className="w-4 h-4 shrink-0" />
              <span className="truncate">{t.communityPublicTab}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.click();
                setActiveTab('private');
              }}
              className={`py-2 px-3 rounded-2xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                activeTab === 'private'
                  ? 'bg-amber-600 text-white border-amber-500 shadow-md shadow-amber-500/20'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span className="truncate">{t.communityPrivateTab}</span>
            </button>
          </div>
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 text-center">
            {activeTab === 'public'
              ? t.communityPublicHint
              : canManagePrivateBoard
                ? (lang === 'zh-TW' ? '管理者收件匣模式：顯示所有給管理者的私訊，可直接回覆' : 'Admin inbox: showing all private messages.')
                : t.communityPrivateHint}
          </p>
          {activeTab === 'private' && isAdminStudentId && !canManagePrivateBoard && (
            <div className="px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-[11px] font-bold text-amber-800 dark:text-amber-200 text-center">
              {lang === 'zh-TW'
                ? '已登入 980000 管理者帳號；請先完成「教師工作台」後台驗證，才能安全讀取所有人的私訊。'
                : 'Signed in as 980000. Complete Teacher Hub password verification to view all private messages.'}
            </div>
          )}
        </div>

        {/* 留言輸入區（管理者檢視私訊收件匣時隱藏輸入框，留給閱讀與逐則回覆） */}
        {!(activeTab === 'private' && canManagePrivateBoard) && (
        <form
          onSubmit={handleSubmit}
          className="px-3 sm:px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0 space-y-2"
        >
          {!isRegularStudent && (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-[11px] font-bold text-amber-800 dark:text-amber-200">
              <span className="truncate">
                {allowGuestPost ? t.communityLoginHint : t.communityGuestBlocked}
              </span>
              {openModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openModal();
                  }}
                  className="px-2 py-0.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-black shrink-0 flex items-center gap-1 cursor-pointer"
                >
                  <User className="w-3 h-3" />
                  <span>{lang === 'zh-TW' ? '登入' : 'Sign In'}</span>
                </button>
              )}
            </div>
          )}

          <div className="flex items-end gap-2">
            <div className="flex-1 relative">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value.slice(0, 100))}
                maxLength={100}
                rows={2}
                disabled={!canPost || isSubmitting}
                placeholder={activeTab === 'public' ? t.communityPlaceholderPublic : t.communityPlaceholderPrivate}
                className="w-full px-3 py-2 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none disabled:opacity-60"
              />
              <span className="absolute right-2.5 bottom-1.5 text-[10px] font-mono font-bold text-slate-400">
                {draft.length}/100
              </span>
            </div>
            <button
              type="submit"
              disabled={!canPost || isSubmitting || !draft.trim()}
              className="px-3.5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white text-xs sm:text-sm font-black flex items-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>{t.communitySendBtn}</span>
            </button>
          </div>

          {feedback && (
            <div
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                feedback.type === 'error'
                  ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                  : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
              }`}
            >
              {feedback.type === 'error' ? <AlertCircle className="w-3.5 h-3.5 shrink-0" /> : <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
              <span>{feedback.text}</span>
            </div>
          )}
        </form>
        )}

        {activeTab === 'private' && canManagePrivateBoard && feedback && (
          <div className="px-3 sm:px-4 pt-2.5 bg-slate-50/70 dark:bg-slate-950/40 shrink-0">
            <div
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                feedback.type === 'error'
                  ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                  : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
              }`}
            >
              {feedback.type === 'error' ? <AlertCircle className="w-3.5 h-3.5 shrink-0" /> : <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
              <span>{feedback.text}</span>
            </div>
          </div>
        )}

        {/* 留言列表區 */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5 bg-slate-50/70 dark:bg-slate-950/40">
          {isLoading ? (
            <div className="py-10 text-center text-xs font-bold text-slate-400">
              {lang === 'zh-TW' ? '載入留言中...' : 'Loading messages...'}
            </div>
          ) : items.length === 0 ? (
            <div className="py-10 text-center text-xs sm:text-sm font-bold text-slate-400 dark:text-slate-500">
              {activeTab === 'public'
                ? t.communityEmptyPublic
                : canManagePrivateBoard
                  ? (lang === 'zh-TW' ? '目前還沒有任何給管理者的話' : 'No private messages yet.')
                  : t.communityEmptyPrivate}
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-black text-slate-800 dark:text-slate-100 truncate">
                      {item.author_name}
                    </span>
                    {item.visibility === 'private' && (
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[10px] font-black shrink-0 flex items-center gap-0.5">
                        <Lock className="w-2.5 h-2.5" />
                        <span>{lang === 'zh-TW' ? '給老師' : 'Admin'}</span>
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 shrink-0">
                    {formatTimeAgo(item.created_at, lang)}
                  </span>
                </div>

                <p className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 break-words leading-relaxed">
                  {item.content}
                </p>

                {/* 回覆列表 */}
                {Array.isArray(item.replies) && item.replies.length > 0 && (
                  <div className="pl-3 border-l-2 border-emerald-400/60 dark:border-emerald-600/60 space-y-1.5 pt-1">
                    {item.replies.map((rep) => (
                      <div
                        key={rep.id}
                        className={`p-2 rounded-xl text-xs space-y-0.5 ${
                          rep.author_role === 'teacher'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60'
                            : 'bg-slate-50 dark:bg-slate-800/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                            {rep.author_role === 'teacher' && <ShieldCheck className="w-3.5 h-3.5 shrink-0" />}
                            <span>{rep.author_name}</span>
                          </span>
                          <span className="text-[10px] text-slate-400">{formatTimeAgo(rep.created_at, lang)}</span>
                        </div>
                        <p className="font-bold text-slate-700 dark:text-slate-200 break-words">
                          {rep.content}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* 公開留言回覆 或 管理者直接回覆私訊 */}
                {((activeTab === 'public' && canPost) || (activeTab === 'private' && canManagePrivateBoard)) && (
                  <div>
                    {replyingToId === item.id ? (
                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          value={replyDraft}
                          onChange={(e) => setReplyDraft(e.target.value.slice(0, 100))}
                          maxLength={100}
                          placeholder={t.communityReplyPlaceholder}
                          className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                        <button
                          type="button"
                          onClick={() => handleReplySubmit(item.id)}
                          disabled={isSubmitting || !replyDraft.trim()}
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-400 text-white text-xs font-black cursor-pointer shrink-0"
                        >
                          {t.communitySendBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingToId(null);
                            setReplyDraft('');
                          }}
                          className="px-2 py-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.click();
                          setReplyingToId(item.id);
                          setReplyDraft('');
                        }}
                        className="text-[11px] font-black text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center gap-1 cursor-pointer"
                      >
                        <Reply className="w-3 h-3" />
                        <span>{t.communityReplyBtn}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
