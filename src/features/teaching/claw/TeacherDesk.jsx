import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, X, Settings2, ClipboardList, Users, Gamepad2, Plus, Pencil, Trash2 } from 'lucide-react';
import { getUnitsForBook } from '../data/curriculumUnits';
import { clawQuestionBank } from './clawQuestions';
import { layoutLabel } from './clawText';
import { TEAMS } from './clawRules';

const presets = [
  {read:10,seconds:45,blanks:6,copies:2,threshold:.4,buzz:false},
  {read:7,seconds:30,blanks:14,copies:2,threshold:.55,buzz:false},
  {read:5,seconds:20,blanks:18,copies:1,threshold:.7,buzz:true},
];
const libraryKey = 'wv-claw-saved-decks-v3';
function savedDecks(){
  try { return JSON.parse(localStorage.getItem(libraryKey)) || []; }
  catch { return []; }
}

function QuestionTools({ L, state, card, index, first, mode = 'edit', send, words, course, close }) {
  const [book,setBook] = useState(Number(course?.book) || 1);
  const [unit,setUnit] = useState(String(course?.unit ?? 'all'));
  const [kind,setKind] = useState('mix');
  const [custom,setCustom] = useState(null);
  const [repeat,setRepeat] = useState(false);
  const [chosen,setChosen] = useState(0);
  const [saved,setSaved] = useState(savedDecks);
  const [storageError,setStorageError] = useState(false);
  const grade = book < 0 ? -book : Math.floor((book-1)/2)+3;
  const bank=useMemo(()=>clawQuestionBank({grade,book,unit,kind,words}),[book,unit,kind,grade,words]);
  const available = bank[chosen] || bank[0];
  const isAddMode = mode === 'add';
  const remaining = Math.max(1, state.total - first);
  const edit=(op,data,targetIdx = index)=>{
    send('edit',{op,index:targetIdx,...data});close();
  };
  function change(question, op, targetIdx = index) {
    const base = card || { grade: 1 };
    const item = {
      ...base,
      ...question,
      zh: question.zh,
      en: question.en || question.zh,
      grade,
      direction: !!question.direction,
    };
    edit(op,{card:item},targetIdx);
  }
  function storeDeck(){
    const name=window.prompt(L('題單名稱','Deck name'));
    if(!name?.trim()) return;
    const list=[{name:name.trim().slice(0,40), deck:state.deck},...saved.filter(item=>item.name!==name.trim())].slice(0,15);
    try {localStorage.setItem(libraryKey,JSON.stringify(list));setSaved(list)}
    catch { setStorageError(true); }
  }
  const target=custom || available;
  const valid=target && target.zh.trim() && target.options.every(word=>word.trim() && layoutLabel(word))
    && new Set(target.options.map(word=>word.trim().toLowerCase())).size===4;
  return <section className="cr-editor">
    <div className="cr-row"><strong>{isAddMode ? L('新增題目','Add question') : `#${index+1} · ${L('編輯或替換','Edit or replace')}`}</strong><button onClick={close}>{L('返回','Back')}</button></div>
    <div className="cr-row">
      <select aria-label={L('冊次','Book')} value={book} onChange={e=>{setBook(+e.target.value);setUnit('all');setKind('mix');setChosen(0);setCustom(null)}}>
        {[-1,-2,1,2,3,4,5,6,7,8].map(n=><option key={n} value={n}>{n<0?'G'+(-n):L('第 '+n+' 冊','Book '+n)}</option>)}
      </select>
      {book>0 && <select aria-label={L('單元','Unit')} value={unit} onChange={e=>{setUnit(e.target.value);setChosen(0);setCustom(null)}}>
        <option value="all">{L('全冊','All')}</option>{getUnitsForBook(book).map(u=><option key={u.id} value={u.unit}>Unit {u.unit}</option>)}
      </select>}
      {book>0 && <select aria-label={L('題型','Type')} value={kind} onChange={e=>{setKind(e.target.value);setChosen(0);setCustom(null)}}>
        {['mix','word','sentence','zh-en','en-zh'].map((k,i)=><option key={k} value={k}>{[L('混合','Mixed'),L('單字','Words'),L('句型','Sentences'),L('中選英','ZH → EN'),L('英選中','EN → ZH')][i]}</option>)}
      </select>}
    </div>
    <div className="cr-row">
      <select aria-label={L('候選題','Question')} value={chosen} onChange={e=>{setChosen(+e.target.value);setCustom(null)}}>
        {bank.map((q,i)=><option key={i} value={i}>{i+1}. {q.zh}</option>)}
      </select>
      <button onClick={()=>setCustom(custom?null:{zh:card?.zh||'',en:card?.en||'',options:card?.options?[...card.options]:['','','',''],answer:card?.answer??0})}>{custom?L('返回題庫','From bank'):L('手動布題','Edit manually')}</button>
    </div>
    {custom ? <div className="cr-form"><label>{L('題目','Prompt')}<input maxLength={150} value={custom.zh} onChange={e=>setCustom({...custom,zh:e.target.value})}/></label>
      <small>{L('勾選正解，選項最多兩行','Mark the correct option. Two lines maximum.')}</small>
      {custom.options.map((value,i)=><label className="cr-row" key={i}><input type="radio" name="right" checked={custom.answer===i} onChange={()=>setCustom({...custom,answer:i})}/>
        <input maxLength={24} value={value} aria-label={'ABCD'[i]} onChange={e=>setCustom({...custom,options:custom.options.map((v,k)=>k===i?e.target.value:v)})}/></label>)}
    </div> : available && <p>{available.zh}<br/>{available.options.join(' · ')} ✓ {available.options[available.answer]}</p>}
    {!valid && <small>{L('題庫不足，或有重複、過長、空白選項。','Check the bank, duplicates and label lengths.')}</small>}
    <div className="cr-row">
      {!isAddMode && <button disabled={!valid||index<first} onClick={()=>change(custom?{...custom,en:custom.en||custom.zh}:available,'replace',index)}>{L('替換這題','Replace')}</button>}
      <button disabled={!valid||state.total>=60} onClick={()=>change(custom?{...custom,en:custom.en||custom.zh}:available,'insert',isAddMode?first:index)}>{isAddMode?L('插到下一題','Insert next'):L('插在此題前','Insert before')}</button>
      <button disabled={!valid||state.total>=60} onClick={()=>change(custom?{...custom,en:custom.en||custom.zh}:available,'insert',state.total)}>{L('加到最後','Append end')}</button>
      {!isAddMode && <button disabled={state.total<=1||index<first} onClick={()=>{if(window.confirm(L('刪除這題？','Remove this question?')))edit('remove',{},index)}}>{L('刪除','Delete')}</button>}
    </div>
    {!custom && <>
      <label className="cr-repeat"><input type="checkbox" checked={repeat} onChange={e=>setRepeat(e.target.checked)}/>{L('允許重複練習','Allow repeats')}</label>
      <button disabled={!bank.length||(!repeat&&bank.length<remaining)} onClick={()=>{
        if(window.confirm(L('替換待出題單？','Replace the remaining questions?')))edit('bank',{deck:Array.from({length:remaining},(_,i)=>({...(state.deck[first+i]||card),...bank[(i+chosen)%bank.length],grade}))},first);
      }}>{L('從待出題起重新抽題','Redraw upcoming')} · {bank.length} / {remaining}</button>
    </>}
    <button onClick={storeDeck}>{L('儲存整份題單到此裝置','Save on this device')}</button>
    {storageError && <small>{L('無法存取裝置儲存空間','Storage unavailable')}</small>}
    {saved.map(item=><button key={item.name} onClick={()=>{if(window.confirm(L('載入這份題單並覆蓋待出題？','Load this deck into upcoming questions?')))edit('bank',{deck:item.deck},first)}}>{L('載入','Load')} · {item.name}</button>)}
  </section>
}

function Rules({L, card, index, send}) {
  const [all,setAll]=useState(false);
  function update(rules,batch=all) {send('edit',{op:'rules',index,rules,all:batch})}
  const one=(key,label,values,unit='',names=null)=><label key={key}>{label}
    <select value={card[key]} disabled={card.frenzy&&['read','blanks','copies'].includes(key)} onChange={e=>update({[key]:+e.target.value},key==='weight'?false:all)}>
      {values.map((v,i)=><option key={v} value={v}>{names?names[i]:v+unit}</option>)}
    </select></label>;
  const toggle=(key,label,disabled=false)=><label>{label}<input type="checkbox" checked={!!card[key]&&!disabled} disabled={disabled} onChange={e=>update({[key]:e.target.checked},key==='buzz'&&all)}/></label>
  const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>i+a);
  return <div className="cr-form">
    <div className="cr-bonus">
      {toggle('double',L('雙倍得分 ×2','Double points ×2'))}
      {toggle('frenzy',L('Frenzy 自由搶球','Frenzy'))}
      {card.frenzy&&<small>{L('3 秒後開抓。22 顆無字球，投進己方出口最多者獲勝。','3-second countdown. Collect the most of 22 blank balls in your own chute.')}</small>}
      {one('weight',L('本題基礎分','Base points'),[1,2,3])}
    </div>
    <label>{L('以下設定套用至後續各題','Apply settings below to later rounds')}<input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/></label>
    <div className="cr-row">{presets.map((p,i)=><button key={i} onClick={()=>update(p)}>{[L('低年級','Easy'),L('一般','Standard'),L('競技','Hard')][i]}</button>)}</div>
    {one('seconds',L('抓球秒數','Grab time'),range(10,90),' s')}
    {one('threshold',L('抓取門檻','Min. overlap'),[.4,.55,.7],'',['40%','55%','70%'])}
    {!card.frenzy&&<>
      {one('read',L('讀題秒數','Reading'),range(3,15),' s')}
      {one('blanks',L('無字干擾球','Blank balls'),range(0,18))}
      {one('copies',L('每種答案球數','Each answer'),[1,2])}
      {toggle('buzz',L('讀題滿 2 秒可搶答','Buzz after 2 s'))}
    </>}
  </div>;
}

function Lineup({state,send,t,L}){
  const reorder=['lobby','ready','result'].includes(state.phase);
  const count=state.total-state.index-(state.phase==='result'?1:0);
  const waiting=TEAMS.reduce((n,team)=>n+Math.max(0,state.queue[team].filter(p=>!p.turns).length-count),0);
  return <>
    {waiting>0&&<p className="cr-alert">{L('可能輪不到的學生','Students who may miss a turn')} · {waiting}</p>}
    {TEAMS.map(team=><section className={'cr-list '+team} key={team}>
      <strong>{t(team)} · {state.count[team]}</strong>
      {state.queue[team].map((p,i)=>{
        const action=(type,to)=>send(type,{team,id:p.id,to});
        return <div className="cr-row" key={p.id} draggable={reorder} onDragStart={e=>e.dataTransfer.setData('text/plain',team+':'+p.id)}
          onDragOver={e=>e.preventDefault()} onDrop={e=>{const [side,id]=e.dataTransfer.getData('text/plain').split(':');if(reorder&&side===team)send('line',{team,id,to:i})}}>
          <span><b>{i+1} {p.name}</b><small>{p.online?t('online'):t('offline')} · {p.turns} {L('次','turns')}</small></span>
          {reorder&&<>
            <button disabled={!i} aria-label={L('上移','Move up')} onClick={()=>action('line',i-1)}><ArrowUp size={15}/></button>
            <button disabled={i===state.queue[team].length-1} aria-label={L('下移','Move down')} onClick={()=>action('line',i+1)}><ArrowDown size={15}/></button>
            {i>0&&<button onClick={()=>action('line',0)}>{t('swap')}</button>}
            <button onClick={()=>action('moveTeam')}>{t('move')}</button>
          </>}
          {!reorder&&p.online&&state.activeIds[team]!==p.id&&state.phase!=='finished'&&<button onClick={()=>{if(window.confirm(t('restart')))action('swap')}}>{t('swap')}</button>}
        </div>
      })}
    </section>)}
  </>
}

export function TeacherDesk({state,send,t,english,remote,close,words,course,origin,onReset,quick,connected}){
  const L=(zh,en)=>english?en:zh;
  const [tab,setTab]=useState(remote?'deck':'control');
  const [reveal,setReveal]=useState(remote);
  const [editingMode,setEditingMode]=useState(null); // null | 'edit' | 'add'
  const [selected,setSelected]=useState(-1);
  const first=state.index+(['lobby','ready'].includes(state.phase)?0:1);
  const index=Math.max(first,Math.min(state.total-1,selected));
  const card=state.deck?.[index];
  const finished=state.phase==='finished';
  const active=['reading','play','settling'].includes(state.phase);
  const viewer=origin+'/?'+new URLSearchParams({view:'claw',room:state.code,screen:state.viewer});
  const missed=state.history?.filter(h=>!h.frenzy&&!h.skipped&&!h.winners.length)||[];
  const warning=state.expireSoon && state.expires<state.hardLimit;
  const deckRow=(q,i)=>{
    const move=(to)=>{send('edit',{op:'order',index:i,to});if(index===i)setSelected(to);};
    return <div key={`${i}-${q.zh}`} className={'cr-q'+(index===i?' selected':'')} draggable={i>=first}
      onDragStart={e=>e.dataTransfer.setData('text/plain',String(i))}
      onDragOver={e=>e.preventDefault()} onDrop={e=>{
        const from=Number(e.dataTransfer.getData('text/plain'));
        if(i>=first && Number.isInteger(from) && from>=first && from!==i){send('edit',{op:'order',index:from,to:i});setSelected(i);}
      }}>
      <button className="cr-question" disabled={i<first} onClick={()=>setSelected(i)}>
        <b>{i+1}. {q.frenzy?'Frenzy':reveal?(english?q.en:q.zh):L('題目已隱藏','Hidden')}</b>
        <small>{i<first?L('已鎖定 · ','Locked · '):i===state.index?L('本題 · ','Now · '):''}{q.weight*(q.double?2:1)} {L('分','pt')} · {q.seconds}s {reveal&&!q.frenzy?' · ✓ '+q.options[q.answer]:''}</small>
        {reveal&&!q.frenzy&&index===i&&<span>{q.options.join(' / ')}</span>}
      </button>
      {i>=first&&<>
        <button aria-label={L('上移','Move up')} title={L('上移','Move up')} disabled={i===first} onClick={()=>move(i-1)}><ArrowUp size={15}/></button>
        <button aria-label={L('下移','Move down')} title={L('下移','Move down')} disabled={i+1===state.total} onClick={()=>move(i+1)}><ArrowDown size={15}/></button>
        <button aria-label={L('編輯','Edit')} title={L('編輯','Edit')} onClick={()=>{setSelected(i);setEditingMode('edit');}}><Pencil size={14}/></button>
        <button aria-label={L('刪除','Delete')} title={L('刪除','Delete')} disabled={state.total<=1} onClick={()=>{if(window.confirm(L(`刪除第 ${i+1} 題？`,`Delete question #${i+1}?`)))send('edit',{op:'remove',index:i});}}><Trash2 size={14}/></button>
      </>}
    </div>
  }
  return <aside className={'cr-desk '+(remote?'remote':'local')} aria-label={t('gear')}>
    <header><div><strong>{L('教師機','Teacher')}</strong><small>{remote?L('僅自己可見','Private'):L('大屏同步顯示','Visible to class')}</small></div>
      <b>{state.index+1} / {state.total}</b>
      {!remote&&<button onClick={close} aria-label={L('關閉','Close')}><X size={20}/></button>}
    </header>
    <nav>{[['deck',L('題單','Deck'),ClipboardList],['rules',L('玩法','Rules'),Settings2],['queue',L('隊列','Teams'),Users],['control',L('控場','Host'),Gamepad2]].map(([id,label,Icon])=>
      <button key={id} aria-pressed={tab===id} onClick={()=>{setTab(id);setEditingMode(null);if(id==='rules')setSelected(-1)}}><Icon size={16}/>{label}</button>)}</nav>
    <section className="cr-content" key={tab}>
      {!connected&&<p className="cr-alert">{t('offline')}</p>}
      {tab==='deck'&&<>
        {!remote&&<label className="cr-repeat"><input type="checkbox" checked={reveal} onChange={e=>setReveal(e.target.checked)}/>{L('在大屏顯示題目及答案','Show questions and answers publicly')}</label>}
        {editingMode&&!finished?<QuestionTools key={`${editingMode}-${index}`} {...{L,state,card,index,first,mode:editingMode,send,words,course}} close={()=>setEditingMode(null)}/>:
          <>
            {!finished&&<div className="cr-row cr-tools">
              <button disabled={state.total>=60} onClick={()=>setEditingMode('add')}><Plus size={14}/> {L('新增題目','Add Question')}</button>
              {card&&<button onClick={()=>setTab('rules')}>#{index+1} · {L('玩法與分數','Rules')}</button>}
              {card&&<button onClick={()=>setEditingMode('edit')}>{L('選題庫／編輯','Bank / Edit')}</button>}
            </div>}
            {state.deck?.map(deckRow)}
          </>}
      </>}
      {tab==='rules'&&(card&&!finished?<><div className="cr-row">
        <strong>{L('設定題號','Round')}</strong>
        <select aria-label={L('設定題號','Round')} value={index} onChange={e=>setSelected(+e.target.value)}>
          {state.deck.map((q,i)=>i>=first&&<option key={i} value={i}>#{i+1}{i===state.index?L(' 本題',' Current'):''}</option>)}
        </select></div>
        <Rules {...{L,card,index,send}} key={index}/>
      </>:<p>{L('目前已無待出題目','No upcoming questions')}</p>)}
      {tab==='queue'&&<Lineup {...{state,send,t,L}}/>}
      {tab==='control'&&<>
        <div className="cr-form">
          {!remote&&<a href={viewer} target="_blank" rel="noreferrer">{t('screen')} ↗</a>}
          {!finished&&<>
            <button onClick={()=>send('auto')}>{state.auto?L('停止自動推進','Stop autoplay'):L('自動進下一題','Enable autoplay')}</button>
            <button onClick={()=>send('lock')}>{t(state.locked?'unlock':'lock')}</button>
            {state.phase==='play'&&<button onClick={()=>send('add')}>{t('extra')}</button>}
            {active&&<button onClick={()=>{if(window.confirm(t('restart')))send('restart')}}>{t('restart')}</button>}
            {(active||state.phase==='ready')&&<button onClick={()=>{if(window.confirm(t('skip')))send('skip')}}>{t('skip')}</button>}
            <button className="cr-danger" onClick={()=>{if(window.confirm(t('finish')))send('end')}}>{t('finish')}</button>
          </>}
          {finished&&<button onClick={onReset}>{t('reset')}</button>}
        </div>
        {!finished&&Object.entries(state?.invites||state?.projectorInvites||{}).length>0&&!state.locked&&(
          <div className="cr-record">
            <b>{L('臨時加入連結（直接排隊尾）','Late-join QR (end of queue)')}</b>
            {Object.entries(state.invites||state.projectorInvites||{}).map(([team,token])=>{
              const joinUrl=`${origin}/?${new URLSearchParams({view:'claw',room:state.code,clawJoin:token})}`;
              return (
                <div className="cr-row" key={token}>
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(joinUrl)}`}
                    alt={L('臨時加入 QR','Late-join QR')}
                    width={84}
                    height={84}
                    style={{borderRadius:'8px',background:'#fff',padding:'4px'}}
                  />
                  <small style={{flex:1}}>
                    {team==='random'?L('單 QR 自動分隊','Balanced random team'):t(team)}
                    <br/>
                    {L('用手機掃碼點「我是老師」即可接手遙控教師機。','Scan and tap "I\'m the teacher" to use a phone remote.')}
                  </small>
                </div>
              );
            })}
          </div>
        )}
        <strong>{L('課堂回顧','Review')} · {L('未得分','Unscored')} {missed.length}</strong>
        {state.history?.map(h=><div className="cr-record" key={h.index}>
          <b>#{h.index+1} {h.frenzy?'Frenzy':h.answer} · {h.skipped?t('skipped'):h.winners.map(t).join(' + ')||t(h.frenzy?'tie':'none')}</b>
          {h.wrong.length>0&&<small>{L('錯投','Wrong deliveries')} · {h.wrong.map(w=>t(w.team)+' '+w.label).join(' / ')}</small>}
          {!h.frenzy&&!h.skipped&&!h.wrong.length&&!h.winners.length&&<small>{L('未投進答案球','No answers delivered')}</small>}
        </div>)}
        {finished&&missed.length>0&&<button onClick={()=>{if(window.confirm(L('保留隊列，比分歸零並重練未得分題目？','Reset scores and practise missed questions?')))send('retry')}}>{L('重練未得分題','Retry missed questions')}</button>}
      </>}
    </section>
    <footer>
      {warning&&!finished&&<button onClick={()=>send('keep')}>{L('即將清房，點此延長','Room expiring · Extend')}</button>}
      <div className="cr-row"><b>{t('red')} {state.score.red} {t('blue')} {state.score.blue}</b>
        <span>{state.frenzy?'Frenzy '+state.tally.red+' – '+state.tally.blue:state.points+' '+L('分','pt')} {active?' · '+Math.ceil(state.remaining/1000)+'s':''}</span></div>
      {state.auto&&<small>{L('自動推進中','Auto advance')} {state.autoSeconds||''}</small>}
      {quick}
      <small><Check size={13}/> {L('設定同步至房間','Room settings synced')}</small>
    </footer>
  </aside>
}
