import React, { useState, useEffect, useRef } from 'react';
import { GlassCard } from './ui/GlassCard';
import { Button3D } from './ui/Button3D';
import { Lock, KeyRound, X, AlertCircle, Eye, EyeOff, Shield } from 'lucide-react';
import { useI18n } from '../context/I18nContext';
import { soundEngine } from '../services/audio';
import { useStudent } from '../context/StudentContext';
import { verifyTeacherPasscode, clearTeacherVerification } from '../services/teacherAuthService';
import { listPublicTeacherAccounts } from '../services/teacherAccountService';

export const TeacherAuthModal = ({ isOpen, onClose, onSuccess, mode = 'teacher' }) => {
  const { lang } = useI18n();
  const isZh = lang === 'zh-TW';
  const isSuperGate = mode === 'superuser';
  const { currentStudent, loginStudent } = useStudent();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [teacherAccounts, setTeacherAccounts] = useState([
    { accountId: '980001', displayName: '共用教師帳號', tier: 'basic' }
  ]);
  const [selectedAccountId, setSelectedAccountId] = useState('980001');
  const [openHubAfter, setOpenHubAfter] = useState(true);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setPassword('');
    setErrorMsg('');
    setShowPassword(false);
    setIsVerifying(false);
    setOpenHubAfter(true);

    if (!isSuperGate) {
      const sid = String(currentStudent?.student_id || '');
      const initialAcc = (sid.startsWith('98') && sid !== '980000') ? sid : '980001';
      setSelectedAccountId(initialAcc);
      listPublicTeacherAccounts().then((res) => {
        if (res?.ok && Array.isArray(res.accounts) && res.accounts.length > 0) {
          setTeacherAccounts(res.accounts);
        }
      });
    }
    setTimeout(() => inputRef.current?.focus(), 100);
  }, [isOpen, isSuperGate, currentStudent?.student_id]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!password) {
      setErrorMsg(isZh ? '請輸入通行密碼' : 'Please enter password');
      soundEngine.wrong();
      return;
    }

    setIsVerifying(true);
    try {
      const targetAcc = isSuperGate
        ? null
        : (selectedAccountId && selectedAccountId !== '980001' ? selectedAccountId : null);
      const res = await verifyTeacherPasscode(password, { accountId: targetAcc });
      if (!res.success) {
        soundEngine.wrong();
        setErrorMsg(isZh ? (res.error || '密碼錯誤，請重新輸入') : 'Incorrect password');
        setPassword('');
        inputRef.current?.focus();
        return;
      }

      if (isSuperGate) {
        const allowInitBootstrap = Boolean(res.superuserNeedsInit || res.schemaPending);
        if (res.tier !== 'superuser' && !allowInitBootstrap) {
          clearTeacherVerification();
          soundEngine.wrong();
          setErrorMsg(isZh ? '此為 980000 專屬通道，請輸入最高管理密碼' : '980000 Superuser passcode required');
          setPassword('');
          inputRef.current?.focus();
          return;
        }
        if (res.tier === 'superuser') {
          await loginStudent({
            grade: '98',
            classNum: '00',
            seat: '00',
            nickname: res.displayName || '超級使用者',
            explicitStudentId: '980000'
          });
        }
        soundEngine.correct();
        onSuccess({ ...res, openHub: openHubAfter });
        return;
      }

      // 一般教師入口嚴格拒絕 980000 密碼，落實 980000 與其他教師完全分流
      if (res.tier === 'superuser') {
        clearTeacherVerification();
        soundEngine.wrong();
        setErrorMsg(isZh ? '請改由首頁最下方開發團隊文字或 Ctrl+Shift+A 進入 980000' : 'Please sign in to 980000 via Ctrl+Shift+A or home footer');
        setPassword('');
        inputRef.current?.focus();
        return;
      }

      const finalId = selectedAccountId || '980001';
      if (String(currentStudent?.student_id || '') !== finalId) {
        const matched = teacherAccounts.find((a) => a.accountId === finalId);
        await loginStudent({
          grade: '98',
          classNum: finalId.slice(2, 4),
          seat: finalId.slice(4, 6),
          nickname: res.displayName || matched?.displayName || (finalId === '980001' ? '共用教師' : '教師'),
          explicitStudentId: finalId
        });
      }
      soundEngine.correct();
      onSuccess({ ...res, openHub: true });
    } catch (err) {
      soundEngine.wrong();
      setErrorMsg(isZh ? '驗證異常，請重試' : 'Authentication error');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
      <GlassCard className={`w-full max-w-sm p-5 sm:p-6 relative overflow-hidden shadow-2xl border-2 bg-white/95 dark:bg-slate-900/95 ${
        isSuperGate
          ? 'border-amber-400 dark:border-amber-600/70'
          : 'border-indigo-300 dark:border-indigo-700/60'
      }`}>
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4 pr-6">
          <div className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shrink-0 ${
            isSuperGate
              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
              : 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-400'
          }`}>
            {isSuperGate ? <Shield className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-black text-slate-800 dark:text-slate-100 font-heading truncate">
              {isSuperGate
                ? (isZh ? '980000 超級使用者入口' : '980000 Superuser Gate')
                : (isZh ? '教師工作台驗證' : 'Teacher Access')}
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-bold">
              {isSuperGate
                ? (isZh ? '請輸入 980000 最高管理密碼以切換身分' : 'Enter 980000 passcode to switch profile')
                : (isZh ? '選擇教師帳號並輸入密碼進入工作台' : 'Select teacher account & enter passcode')}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {!isSuperGate && (
            <div>
              <label className="block text-[11px] font-black text-slate-500 dark:text-slate-400 mb-1">
                {isZh ? '教師帳號 (980001 共用 / 980002+ 個人)' : 'Teacher Account'}
              </label>
              <select
                value={selectedAccountId}
                onChange={(e) => {
                  setSelectedAccountId(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                className="w-full px-3 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500"
              >
                {teacherAccounts.map((acc) => (
                  <option key={acc.accountId} value={acc.accountId}>
                    {acc.accountId} ・ {acc.displayName} {acc.accountId === '980001' ? (isZh ? '(共用預設)' : '(Shared)') : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="relative">
            <input
              ref={inputRef}
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder={
                isSuperGate
                  ? (isZh ? '請輸入 980000 專屬密碼...' : 'Enter 980000 passcode...')
                  : (isZh ? '請輸入教師通行密碼...' : 'Enter teacher passcode...')
              }
              className="w-full px-4 py-3 pr-11 rounded-2xl bg-slate-100 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 text-slate-800 dark:text-white font-mono text-base font-bold outline-none transition-all placeholder:text-slate-400"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {isSuperGate && (
            <label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={openHubAfter}
                onChange={(e) => setOpenHubAfter(e.target.checked)}
                className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
              />
              <span>{isZh ? '登入後直接開啟統一教師後台' : 'Open Teacher Hub right after login'}</span>
            </label>
          )}

          {errorMsg && (
            <div className="flex items-center gap-1.5 text-xs text-rose-500 font-black animate-shake">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <Button3D
              type="submit"
              variant={isSuperGate ? 'amber' : 'blue'}
              size="md"
              icon={KeyRound}
              className="flex-1"
              disabled={isVerifying}
            >
              {isVerifying
                ? (isZh ? '驗證中...' : 'Verifying...')
                : (isSuperGate ? (isZh ? '進入 980000' : 'Unlock 980000') : (isZh ? '確認登入' : 'Verify'))}
            </Button3D>
            <Button3D
              type="button"
              variant="slate"
              size="md"
              onClick={onClose}
            >
              {isZh ? '取消' : 'Cancel'}
            </Button3D>
          </div>
        </form>
      </GlassCard>
    </div>
  );
};
