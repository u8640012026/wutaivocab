import React, { useState, useMemo } from 'react';
import { Button3D } from '../../components/ui/Button3D';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../context/I18nContext';
import { useStudent } from '../../context/StudentContext';
import { speakEnglish, soundEngine } from '../../services/audio';
import { groupInventoryItems } from '../../utils/inventoryHelper';
import { isTeacherRoleStudent } from '../../utils/studentIdHelper';
import { isTeacherSessionVerified } from '../../services/teacherAuthService';
import {
  Package, X, Volume2, Sparkles, Utensils,
  BookOpen, Ticket, Shield, CheckCircle2, Heart, Trash2
} from 'lucide-react';

const CATEGORY_TABS = [
  { id: 'all', label: '全部物品', labelEn: 'All' },
  { id: 'stationery', label: '文具圖書', labelEn: 'Stationery' },
  { id: 'food', label: '美食點心', labelEn: 'Food' },
  { id: 'ticket', label: '交通車票', labelEn: 'Tickets' },
  { id: 'clothing', label: '服飾圖騰', labelEn: 'Clothing' },
  { id: 'special', label: '特殊寶物', labelEn: 'Special' }
];

export const BackpackModal = ({ onClose }) => {
  const { isDark } = useTheme();
  const { lang } = useI18n();
  const isZh = lang === 'zh-TW';
  const { currentStudent, inventory, updateInventory } = useStudent();
  const [activeCategory, setActiveCategory] = useState('all');
  const [useToast, setUseToast] = useState(null);

  const canTeacherDiscard = Boolean(isTeacherRoleStudent(currentStudent) || isTeacherSessionVerified());

  const items = inventory || [];
  
  // 自動聚合摺疊同類道具（同 id 聚合為一格並附帶 count 數量）
  const groupedItems = useMemo(() => groupInventoryItems(items), [items]);

  const filteredItems = useMemo(() => {
    return activeCategory === 'all'
      ? groupedItems
      : groupedItems.filter(it => it.category === activeCategory);
  }, [groupedItems, activeCategory]);

  const handleUseItem = async (item) => {
    soundEngine.correct();
    if (item.nameEn) speakEnglish(item.nameEn);

    // 依類別給予不同趣味反饋
    if (item.category === 'food') {
      setUseToast(isZh ? `😋 你品嘗了香甜的「${item.nameZh}」！充滿了精神與活力！` : `😋 You enjoyed "${item.nameEn}"! Full of energy!`);
    } else if (item.category === 'clothing' || item.category === 'special') {
      setUseToast(isZh ? `✨ 你佩戴上了「${item.nameZh}」！整個人神采奕奕，散發魯凱勇士風采！` : `✨ Equipped "${item.nameEn}"! Looking heroic!`);
    } else if (item.category === 'stationery') {
      setUseToast(isZh ? `📝 你使用「${item.nameZh}」寫下了一句漂亮的英文！` : `📝 You wrote a great English sentence with "${item.nameEn}"!`);
    } else {
      setUseToast(isZh ? `🎫 你拿出了「${item.nameZh}」！隨時準備好出發探險！` : `🎫 Ready to explore with "${item.nameEn}"!`);
    }

    setTimeout(() => setUseToast(null), 3000);
  };

  const handleDiscardOne = async (item) => {
    if (!canTeacherDiscard) return;
    soundEngine.click();
    const list = Array.isArray(inventory) ? [...inventory] : [];
    const idx = list.findIndex((it) => it?.id === item.id);
    if (idx === -1) return;
    list.splice(idx, 1);
    await updateInventory(list);
    setUseToast(isZh ? `🗑️ 教師已從背包丟棄 1 個「${item.nameZh}」。` : `🗑️ Discarded 1 "${item.nameEn}".`);
    setTimeout(() => setUseToast(null), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border-2 border-lime-400 dark:border-lime-600 overflow-hidden relative max-h-[85vh] flex flex-col animate-scaleUp">
        {/* 頂部倉庫橫幅 */}
        <div className="relative p-4 sm:p-5 flex items-center justify-between shrink-0 border-b border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="absolute inset-0 pointer-events-none">
            <img src={isDark ? "/assets/town/bg_home_night.webp" : "/assets/town/bg_home.webp"} alt="" className="w-full h-full object-cover filter brightness-[0.35] contrast-125" />
            <div className="absolute inset-0 bg-emerald-950/70 backdrop-blur-[2px]" />
          </div>

          <div className="relative z-10 flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/90 dark:bg-slate-800/90 shadow-md flex items-center justify-center text-2xl shrink-0 border border-white/20">
              🎒
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-heading font-black text-white">
                  {isZh ? '2D+3D 共用背包 • 探險倉庫' : 'Shared 2D+3D Explorer Backpack'}
                </h3>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-lime-500 text-white shadow-sm">
                  {isZh ? `共 ${items.length} 件（${groupedItems.length} 款）` : `${items.length} items`}
                </span>
              </div>
              <p className="text-xs font-bold text-emerald-200">
                {isZh ? '持有者：' : 'Owner: '}{currentStudent?.nickname || (isZh ? '好學生' : 'Student')} ({currentStudent?.student_id || (isZh ? '訪客' : 'Guest')})
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="relative z-10 w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors cursor-pointer border border-white/20"
            title={isZh ? '關閉背包' : 'Close Backpack'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 道具使用提示 */}
        {useToast && (
          <div className="mx-4 mt-3 p-3 rounded-2xl bg-lime-600 text-white font-black text-xs flex items-center gap-2 shadow-md animate-fadeIn">
            <Sparkles className="w-4 h-4 shrink-0 animate-bounce" />
            <span>{useToast}</span>
          </div>
        )}

        {/* 分類標籤切換 */}
        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
          {CATEGORY_TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                soundEngine.click();
                setActiveCategory(tab.id);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
                activeCategory === tab.id
                  ? 'bg-lime-500 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
              }`}
            >
              {isZh ? tab.label : tab.labelEn}
            </button>
          ))}
        </div>

        {/* 道具物品清單 */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {filteredItems.length === 0 ? (
            <div className="py-16 text-center text-slate-400 font-bold space-y-2">
              <Package className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600" />
              <p className="text-sm">{isZh ? '這個分類目前空空如也！' : 'No items in this category yet!'}</p>
              <p className="text-xs text-slate-400">
                {isZh ? '快去小鎮上的黑熊超市、雲豹書局或集會所，使用金幣採買精彩的道具吧！' : 'Visit shops around Wutai Town to collect items!'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {filteredItems.map((item, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col justify-between hover:border-lime-400 dark:hover:border-lime-500 transition-all shadow-sm"
                >
                  <div className="flex items-start gap-3 mb-2">
                    <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-700 flex items-center justify-center text-2xl shadow-inner shrink-0">
                      {item.icon}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-sm font-black text-slate-800 dark:text-slate-100 font-heading">
                          {item.nameZh}
                        </h4>
                        {item.count > 1 && (
                          <span className="px-2 py-0.2 rounded-full bg-amber-400 text-stone-950 text-[10px] font-mono font-black shadow-sm">
                            x{item.count}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => speakEnglish(item.nameEn)}
                          className="text-slate-400 hover:text-emerald-500"
                          title="朗讀英文單字"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 font-mono">
                        {item.nameEn}
                      </span>
                      <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        {isZh ? item.description : (item.descriptionEn || item.description)}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono text-slate-400">
                      {isZh ? `類別: ${item.category}${item.count > 1 ? ` • 持有 ${item.count} 件` : ''}` : `${item.category}${item.count > 1 ? ` • x${item.count}` : ''}`}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {canTeacherDiscard && (
                        <button
                          type="button"
                          onClick={() => handleDiscardOne(item)}
                          className="p-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 hover:bg-rose-100 cursor-pointer"
                          title={isZh ? '教師清理：丟棄 1 個此道具' : 'Teacher: Discard 1 item'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <Button3D
                        variant="emerald"
                        size="sm"
                        onClick={() => handleUseItem(item, idx)}
                      >
                        {item.category === 'food' ? (isZh ? '享用美味 🍴' : 'Enjoy 🍴') : (isZh ? '佩戴 / 使用 ✨' : 'Use ✨')}
                      </Button3D>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 底部按鈕 */}
        <div className="p-3 sm:p-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 text-center shrink-0">
          <Button3D variant="slate" size="sm" onClick={onClose} className="w-full sm:w-auto">
            {isZh ? '返回小鎮地圖' : 'Back to Town'}
          </Button3D>
        </div>
      </div>
    </div>
  );
};
