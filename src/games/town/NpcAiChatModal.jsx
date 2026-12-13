import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import { useStudent } from '../../context/StudentContext';
import { speakEnglish, stopSpeech, soundEngine } from '../../services/audio';
import {
  consumeLocalAiChatQuota,
  getDailyAiChatLimit,
  getNpcPersona,
  getRemainingAiChatsToday,
  isGuestAiStudent,
  sendNpcAiChat,
} from './npcAiCatalog';

export function NpcAiChatModal({ npcId, onClose }) {
  const { lang } = useI18n();
  const { currentStudent, studentGrade, activeDailyAdventure, completeDailyAdventureTask } = useStudent();
  const [dailyChatBanner, setDailyChatBanner] = useState(null);
  const isZh = lang === 'zh-TW';
  const studentId = currentStudent?.student_id || 'guest';
  const dailyLimit = getDailyAiChatLimit(studentId);
  const isGuestUser = isGuestAiStudent(studentId);
  const persona = useMemo(() => getNpcPersona(npcId), [npcId]);

  const [messages, setMessages] = useState(() => [
    {
      id: 'welcome',
      role: 'assistant',
      en: persona.greetingEn,
      zh: persona.greetingZh,
      showZh: false,
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [remainingQuota, setRemainingQuota] = useState(() =>
    getRemainingAiChatsToday(studentId)
  );
  const [defaultShowZh, setDefaultShowZh] = useState(false);

  const listEndRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    speakEnglish(persona.greetingEn, persona.id);
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      try {
        recognitionRef.current?.stop?.();
      } catch {
        // Ignore speech recognition stop error
      }
      stopSpeech();
    };
  }, [onClose, persona.greetingEn, persona.id]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const handleSend = async (overrideText = null) => {
    const text = String(overrideText ?? inputText).trim();
    if (!text || isSending) return;
    if (remainingQuota <= 0) {
      setMessages((prev) => [
        ...prev,
        {
          id: `limit-${Date.now()}`,
          role: 'assistant',
          en: isGuestUser
            ? `Explorer trial limit reached (${dailyLimit}/${dailyLimit}). Log in with your school student ID for 20 chats/day!`
            : "You practiced a lot today! Let's chat again tomorrow!",
          zh: isGuestUser
            ? `校外探索體驗對話已達上限（${dailyLimit}/${dailyLimit}），明天再來或登入本校學生座號即可解鎖每日 20 次喔！`
            : `今日免費 AI 對話已達上限（${dailyLimit} 次），明天再來找我聊天喔！`,
          showZh: true,
        },
      ]);
      return;
    }

    soundEngine.click();
    if (!overrideText) setInputText('');

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      en: text,
      zh: '',
    };
    const nextHistory = [...messages, userMsg]
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.en }));

    setMessages((prev) => [...prev, userMsg]);
    setIsSending(true);

    const res = await sendNpcAiChat({
      npcId: persona.id,
      userMessage: text,
      history: nextHistory,
      studentId,
      studentGrade,
    });

    if (!(res?.rateLimited && res?.rateLimitReason === 'burst')) {
      consumeLocalAiChatQuota(studentId);
    }
    setRemainingQuota(getRemainingAiChatsToday(studentId));
    setIsSending(false);

    const aiMsg = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      en: res.replyEn,
      zh: res.replyZh || '',
      showZh: defaultShowZh,
      provider: res.provider,
    };
    setMessages((prev) => [...prev, aiMsg]);
    speakEnglish(res.replyEn, persona.id);

    if (activeDailyAdventure?.task?.id === 'adv_town_ai_chat') {
      completeDailyAdventureTask('adv_town_ai_chat', { skipDurationCheck: true }).then((result) => {
        if (result?.ok) {
          setDailyChatBanner(
            result.isGuestDemo
              ? (isZh ? '🎉 今日冒險體驗完成！登入座號即可領取 +5 金幣！' : '🎉 Daily Adventure demo done! Sign in to earn +5 Coins!')
              : result.alreadyCompleted
                ? null
                : (isZh
                    ? `🎉 今日冒險任務達成！獲得 +${result.earnedCoins} 宇宙金幣${result.allClearBonusGranted ? '（含全達成加碼 +10！）' : ''}`
                    : `🎉 Daily Adventure Cleared! +${result.earnedCoins} Coins!`)
          );
        }
      }).catch(() => {});
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;

    if (isListening) {
      try {
        recognitionRef.current?.stop?.();
      } catch {}
      setIsListening(false);
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (e) => {
        const transcript = e?.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const toggleMessageZh = (msgId) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, showZh: !m.showZh } : m))
    );
  };

  const hasSpeechRec =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  return (
    <div
      className="fixed inset-0 z-[90] pointer-events-auto bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-3xl bg-white dark:bg-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-3.5 py-2.5 sm:px-4 sm:py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-2xl shrink-0">{persona.avatar}</span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm sm:text-base font-black truncate">
                  {isZh ? persona.nameZh : persona.nameEn}
                </h3>
                <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px] font-black flex items-center gap-0.5 shrink-0">
                  <Sparkles className="w-2.5 h-2.5" /> AI
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-emerald-100 truncate">
                {isZh ? `話題：${persona.topicZh}` : `Topic: ${persona.topicEn}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setDefaultShowZh((v) => !v)}
              className="px-2 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-[11px] font-black flex items-center gap-1 cursor-pointer"
              title={isZh ? '切換預設顯示中文翻譯' : 'Toggle default Chinese translation'}
            >
              {defaultShowZh ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span className="hidden sm:inline">{isZh ? '預設翻譯' : 'Auto ZH'}</span>
            </button>
            <span className="px-2 py-1 rounded-xl bg-black/25 text-[10px] font-black tabular-nums">
              {remainingQuota}/{dailyLimit}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-rose-500 transition cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-3 bg-slate-50 dark:bg-slate-950/60">
          {messages.map((m) => {
            const isUser = m.role === 'user';
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm shadow-sm ${
                    isUser
                      ? 'bg-emerald-600 text-white rounded-br-sm font-bold'
                      : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-sm'
                  }`}
                >
                  <p className="font-bold leading-relaxed">{m.en}</p>
                  {!isUser && m.zh && m.showZh && (
                    <p className="mt-1 pt-1 border-t border-slate-200 dark:border-slate-700 text-xs font-bold text-amber-600 dark:text-amber-300">
                      {m.zh}
                    </p>
                  )}
                  {!isUser && (
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] font-black">
                      <button
                        type="button"
                        onClick={() => speakEnglish(m.en, persona.id)}
                        className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>{isZh ? '朗讀' : 'Speak'}</span>
                      </button>
                      {m.zh && (
                        <button
                          type="button"
                          onClick={() => toggleMessageZh(m.id)}
                          className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300 hover:underline cursor-pointer"
                        >
                          {m.showZh ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                          <span>{m.showZh ? (isZh ? '隱藏中文' : 'Hide ZH') : (isZh ? '看中文' : 'Translate')}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {isSending && (
            <div className="flex items-start">
              <div className="px-3.5 py-2 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-500 dark:text-slate-400 animate-pulse">
                {isZh ? '思考回覆中…' : 'Thinking…'}
              </div>
            </div>
          )}
          {dailyChatBanner && (
            <div className="px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500/20 to-emerald-500/20 border-2 border-amber-400 text-amber-800 dark:text-amber-200 text-xs font-black">
              {dailyChatBanner}
            </div>
          )}
          <div ref={listEndRef} />
        </div>

        {/* Starter Quick Chips */}
        <div className="px-3 pt-2 pb-1 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {persona.starters.map((st, idx) => (
            <button
              key={idx}
              type="button"
              disabled={isSending}
              onClick={() => handleSend(st.en)}
              className="px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 border border-emerald-300 dark:border-emerald-700 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0 cursor-pointer transition"
              title={st.zh}
            >
              {st.en}
            </button>
          ))}
        </div>

        {/* Input Row */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-2.5 sm:p-3 bg-white dark:bg-slate-900 flex items-center gap-2 shrink-0"
        >
          {hasSpeechRec && (
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`p-2.5 rounded-xl border transition cursor-pointer shrink-0 ${
                isListening
                  ? 'bg-rose-500 border-rose-400 text-white animate-pulse'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
              title={isZh ? '語音輸入英文' : 'Voice input'}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          )}
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            maxLength={200}
            placeholder={
              isZh
                ? '輸入英文或中英夾雜（例：I want an apple!）'
                : 'Type in English or ask about WutaiVocab...'
            }
            className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="submit"
            disabled={isSending || !inputText.trim()}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-xs sm:text-sm flex items-center gap-1 cursor-pointer shrink-0 transition"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{isZh ? '送出' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
