import React, { useEffect, useRef } from 'react';
import { ArrowRight, GraduationCap, SkipForward, Volume2 } from 'lucide-react';
import { speakChinese, speakEnglish, stopSpeech } from '../../services/audio';

export const SrpgTutorialCoach = ({
  introStep,
  onNextIntro,
  onSkipTutorial,
  battleState,
  activeUnit,
  isEn
}) => {
  const isIntro = introStep < 3;

  const getGuideContent = () => {
    if (introStep === 0) {
      return {
        badge: isEn ? 'UI 1/3 • Turn Order' : '介面 1/3 • 順序區',
        title: isEn ? 'Top Turn Order Bar' : '看上方「行動順序條」',
        desc: isEn
          ? 'The portrait on the far left acts right now! Faster SPD units act more often.'
          : '最左邊發亮的頭像就是這回合的主角！初動值 (SPD) 越高越快輪到。'
      };
    }
    if (introStep === 1) {
      return {
        badge: isEn ? 'UI 2/3 • Move Grid' : '介面 2/3 • 移動區',
        title: isEn ? 'Blue Tiles = Movement Range' : '戰場藍色格子＝可移動範圍',
        desc: isEn
          ? 'Click any blue tile to move (no timer pressure during movement!).'
          : '藍格是角色能走到的位置，走位完全不限時間，想好再按！'
      };
    }
    if (introStep === 2) {
      return {
        badge: isEn ? 'UI 3/3 • Quiz & Action' : '介面 3/3 • 作答與行動結果',
        title: isEn ? 'Answer English to Strike or Heal!' : '右側作答區：答對就發動行動！',
        desc: isEn
          ? 'After moving, answer 1 English question in 20s to attack or heal (wrong = rest in place). Let us start!'
          : '走位後在右側答對 1 題英文就能攻擊或補血（答錯會原地休息）。現在開始實戰演練！'
      };
    }

    const phase = battleState?.phase;
    const tplId = activeUnit?.templateId;
    const turn = battleState?.turnNumber || 1;

    if (tplId === 'blade' && turn <= 2) {
      if (phase === 'move') {
        return {
          badge: isEn ? 'Drill A • Front/Side & Counter' : '演練 A • 正面／側面攻擊與反擊',
          title: isEn ? 'Move to the Frog’s front or side!' : '先走到樹蛙的「正面」或「側面」',
          desc: isEn
            ? 'Tap the blue tile right in front of the frog (3,3) or beside it to test a direct clash.'
            : '點擊樹蛙正前方 (3,3) 或側邊藍格！注意：打正面或側面會被近戰反擊喔！'
        };
      }
      if (phase === 'quiz') {
        return {
          badge: isEn ? 'Drill A • English Quiz' : '演練 A • 英文作答',
          title: isEn ? 'Pick the matching English/Chinese!' : '在右側選出正確答案！',
          desc: isEn
            ? 'Answer correctly to unlock your sword attack!'
            : '答對題目就能揮刀發動攻擊！'
        };
      }
      if (phase === 'target') {
        return {
          badge: isEn ? 'Drill A • Strike!' : '演練 A • 發動攻擊',
          title: isEn ? 'Tap the Frog to attack!' : '點擊場上的「湖畔樹蛙」攻擊！',
          desc: isEn
            ? 'Watch closely: hitting Front or Side triggers an enemy counterattack!'
            : '注意看：攻擊正面與側面時，敵人會立刻反擊扣你血量！'
        };
      }
      if (phase === 'facing') {
        return {
          badge: isEn ? 'Choose Facing' : '選擇朝向',
          title: isEn ? 'Pick a direction to finish turn' : '點擊「朝向按鈕」結束本回合',
          desc: isEn
            ? 'Try to face the enemy so they cannot backstab you!'
            : '盡量面向敵人，避免把背面留給對手！'
        };
      }
    }

    if (tplId === 'singer') {
      if (phase === 'move') {
        return {
          badge: isEn ? 'Drill B • Healing Ally' : '演練 B • 補血救援',
          title: isEn ? 'Move Chanter near Warrior!' : '移動「青年吟唱者」靠近勇士！',
          desc: isEn
            ? 'Warrior took counter damage! Move within 2 tiles of Warrior to heal him.'
            : '勇士剛才被反擊受傷了！走到離勇士 2 格內的藍格準備幫他補血。'
        };
      }
      if (phase === 'quiz') {
        return {
          badge: isEn ? 'Drill B • English Quiz' : '演練 B • 英文作答',
          title: isEn ? 'Answer to cast Heal!' : '答對英文施放治療術！',
          desc: isEn
            ? 'Answer the question on the right to empower your chant.'
            : '在右側答對英文題目，就能準備治療！'
        };
      }
      if (phase === 'target') {
        return {
          badge: isEn ? 'Drill B • Heal Ally!' : '演練 B • 執行補血',
          title: isEn ? 'Switch to Heal & tap Warrior!' : '點右側「✨ 治療」並點擊勇士補血！',
          desc: isEn
            ? 'Tap the green Heal button or click directly on Rukai Warrior to restore HP!'
            : '點擊右側綠色「治療」鈕（或直接點場上的勇士），立即回復大量生命值！'
        };
      }
      if (phase === 'facing') {
        return {
          badge: isEn ? 'Choose Facing' : '選擇朝向',
          title: isEn ? 'Pick a direction to finish turn' : '選擇朝向結束吟唱者回合',
          desc: isEn
            ? 'Next up: Warrior will strike from behind!'
            : '接下來換勇士繞背收尾囉！'
        };
      }
    }

    if (tplId === 'blade' && turn >= 3) {
      if (phase === 'move') {
        return {
          badge: isEn ? 'Drill C • Backstab (+50%)' : '演練 C • 背後擊（＋50% 免反擊）',
          title: isEn ? 'Move behind the Frog (3,1)!' : '繞到樹蛙正後方 (3,1) 的格子！',
          desc: isEn
            ? 'The frog faces bottom-left, so its back is at (3,1). Backstab deals +50% DMG with NO counter!'
            : '樹蛙朝向左下，背後就是正上方 (3,1)！走到背後攻擊可享 ＋50% 傷害且完全不會被反擊！'
        };
      }
      if (phase === 'target') {
        return {
          badge: isEn ? 'Drill C • Backstab Finish!' : '演練 C • 背後必殺！',
          title: isEn ? 'Tap the Frog for a Backstab!' : '點擊樹蛙打出背後擊！',
          desc: isEn
            ? 'Backstabs deal +50% bonus damage and cannot be countered!'
            : '感受一下背後擊 ＋50% 傷害且敵人無法反擊的威力吧！'
        };
      }
    }

    return {
      badge: isEn ? 'Training Camp' : '神山訓練營',
      title: isEn ? 'Follow the action prompt!' : '依提示完成操作！',
      desc: isEn
        ? 'Front/Side = Countered • Backstab/Magic = No Counter • Chanter can Heal!'
        : '記住口訣：打正/側面會被反擊、背後擊＋50%且免反擊、吟唱者可補血！'
    };
  };

  const guide = getGuideContent();
  const speechKey = `${introStep}:${battleState?.phase || ''}:${activeUnit?.templateId || ''}:${battleState?.turnNumber || 1}:${isEn ? 'en' : 'zh'}`;
  const lastSpokenKeyRef = useRef('');
  const guideSpeechText = `${guide.title}。${guide.desc}`;

  useEffect(() => {
    // Do not interrupt English question TTS when quiz is active
    if (!isIntro && battleState?.phase === 'quiz') return;
    if (battleState?.phase === 'ai_acting') return;
    if (lastSpokenKeyRef.current === speechKey) return;
    lastSpokenKeyRef.current = speechKey;
    if (isEn) {
      speakEnglish(`${guide.title}. ${guide.desc}`);
    } else {
      speakChinese(guideSpeechText);
    }
  }, [speechKey, isIntro, battleState?.phase, isEn, guide.title, guide.desc, guideSpeechText]);

  useEffect(() => () => stopSpeech(), []);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-12 sm:top-14 z-30 flex justify-center px-2.5 sm:px-4">
      <div className="pointer-events-auto w-full max-w-2xl rounded-2xl bg-slate-950/92 border-2 border-emerald-400/80 px-3 py-2 sm:px-4 sm:py-2.5 shadow-2xl backdrop-blur-md flex items-center justify-between gap-2.5">
        <div className="flex items-start gap-2 min-w-0 flex-1">
          <GraduationCap className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 text-[10px] font-black">
                {guide.badge}
              </span>
              <span className="text-xs sm:text-sm font-black text-white">{guide.title}</span>
            </div>
            <p className="text-[11px] sm:text-xs text-stone-200 mt-0.5 leading-snug">
              {guide.desc}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => (isEn ? speakEnglish(`${guide.title}. ${guide.desc}`) : speakChinese(guideSpeechText))}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-emerald-300 cursor-pointer"
            title={isEn ? 'Replay Voice' : '重聽語音引導'}
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>
          {isIntro && (
            <button
              type="button"
              onClick={onNextIntro}
              className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1 cursor-pointer shadow"
            >
              <span>{introStep === 2 ? (isEn ? 'Start!' : '開始演練') : (isEn ? 'Next' : '下一步')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onSkipTutorial}
            className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-stone-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            title={isEn ? 'Skip Tutorial' : '跳過教學'}
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isEn ? 'Skip' : '跳過'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
