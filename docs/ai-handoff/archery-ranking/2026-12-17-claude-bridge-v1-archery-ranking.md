# 霧臺射箭 Bridge v1.0 交接（2026-12-17 Muse，最新版）

> **本包取代舊版** `archery-ranking-bridge-package.zip`（2026-12-16 只有個人排名賽＋2 張圖）。
> 本包是唯一準據：個人排名賽＋團體淘汰賽（單人 AI 團賽）、2026-12-17 平衡校準後、
> 小波六步引導教學、六首 160kbps BGM 延遲載入、單人／AI 團賽中斷續玩、
> 部落加油團橫幅、正式單淘汰樹狀圖、全黑決賽 intro、獲勝音樂。
> **2026-12-17 晚間學生回報修訂（本版新增，Antigravity 直接覆蓋整包即可，
> 切換邏輯已寫好、不需自己猜怎麼換圖）**：女生版玩家立圖＋選關切換記住、
> 靶列落地（支架腳錨定草地地平線、瞄準取景下移）、70m 飛行拉長約 1.8 秒、
> 箭不留改留洞（各射各靶洞在各自靶上；線上共用靶三色洞預留）、
> 選關頁文字清理（玩過一局小字自動隱藏）、隊友日式漫畫對話框
> （大頭＋橢圓框輕晃、著靶後依分數講話、約 2.6 秒消失、瞄準立即收）。
> 風偏不加大、黑熊不加新規則、平衡數值不動。
> **公開試玩網址目前仍是平衡校準前（輾壓版）**，不要用它判斷玩法與數值；
> 以本包 `index.html` 為準。公開網址是否同步由陳陳克決定，不在本包範圍。

交接方式照定案：**iframe 原型直嵌＋Bridge v1.0**。不要把玩法、美術、數值重寫成
React 元件；React 只做 IframeGameShell 外殼（金幣、排行榜、八星秘典、今日冒險、
錯題紀錄、訪客 999999 隔離）。橋接層已由 Muse 照規格補好並以假外殼驗證，
Antigravity 不需自己硬接遊戲內訊息，只要外殼照第 3 節收發即可。

---

## 1. 包內容與部署對應

```
archery-ranking-bridge-package/
├─ HANDOFF-PRINCIPLE.md                  交接原則（陳陳克定案）
├─ docs-ai-handoff-archery-ranking/
│  └─ 2026-12-17-claude-bridge-v1-archery-ranking.md   本文件
│     （放進 repo 的 docs/ai-handoff/ 共同留言板）
└─ public/games/archery-ranking/
   ├─ index.html                          完整可部署原型（單檔，含 Bridge 層）
   └─ assets/                             22 個獨立資產檔（16 webp＋6 mp3）
```

部署步驟：

1. 把 `public/games/archery-ranking/` 整個目錄原樣放進專案同路徑
   （`index.html`＋`assets/` 相對路徑，不要改名、不要拆散）。
2. React 外殼以 IframeGameShell 全版嵌入：
   `<iframe src="/games/archery-ranking/index.html">`，寬高填滿遊戲區。
3. 外殼**先掛好 `message` listener 再載入 iframe**，收到 `WUTAI_GAME_READY`
   後送 `WUTAI_INIT`（見第 3 節）。400ms 內沒收到 INIT 遊戲會用內建題庫保底，
   遲到 INIT 仍接得上，但正式站請即時送，避免學生先看到保底暱稱／年級。
4. 本文件放 `docs/ai-handoff/`。
5. Cloudflare Pages 建置後約需 **3 分鐘**才會換成新版；太早驗收會看到舊版，
   請等部署完成、全新載入（必要時清快取）再驗，不要誤判未嵌入。

外部依賴只有 Google Fonts（Caveat 700＋Permanent Marker，決賽 intro 手寫字
「V.S.／Ready? Shoot!」用）。若正式站 CSP 擋 `fonts.googleapis.com`，
請自架這兩個字型或放行；擋住時會 fallback 到 cursive 手寫字，玩法不受影響，
但 intro 氣勢會打折。遊戲本身不打 Supabase、不需座號、不讀寫任何外部 API。

資產總量約 16MB（mp3 約 13MB），但**延遲載入**：首屏只載選關曲
`menu-story.mp3`，其餘進對應模式／階段才載（見第 6 節），首屏不會一次抓 16MB。

## 2. 玩法總覽（驗收對照用，數值勿改）

### 個人排名賽
- 你＋7 位 AI 各射各的靶，共 12 箭，滿分 120（X 環算 10 分）。
- 進關自由選距離 10／30／70 公尺（不鎖關）、年級決定英文難度
  （lower 聽音／middle 拼字／upper 句型），兩者分開自由搭配。
- 每箭先答英文題：答對瞄準圈變小、答錯變大，但都射得到靶心；
  連對逐步微縮瞄準圈（×0.95→0.90→0.85→0.80 封底），連對 3 題該箭無風。
- 瞄準每箭 30 秒：1 秒收緊、穩定到 10 秒、10 秒後圈放大到 1.2 倍封頂；
  可放下重瞄（時間不重置、風連續小幅變化），逾時以當下瞄準自動放箭。
- 觸控：手指點下瞄準框才出現在手指左上角（不被手指擋住），拖曳移動；
  滑鼠／鍵盤（方向鍵＋空白放箭、R 放下、1–4 答題）亦可。
- 計分板即時跳名次；手機底部 1–8 號靶位固定累積不跳動，右側排名瞄準時收起。
- 結算：名次、落點圖、錯題複習（點字聽發音）；第 1 名放獲勝音樂＋歡呼。

### 團體淘汰賽（單人 AI 團賽）
- 學生自選 2 位動物隊友（八隻可重複選），3v3 局數制：每局每人 2 箭、
  隊伍 6 箭比總分、贏局 2 分平手各 1 分；八強／四強先搶 3 分、
  決賽先搶 5 分，2:2／4:4 加射每人 1 箭、再平比最接近靶心。
- 八隊全部跑模擬決定晉級（不寫死三熊進決賽）；正式單淘汰樹狀圖
  （八隊在底部、勝方沿線晉級、冠軍在最上方，輸方黑白紅叉）。
- 單淘汰：輸了就結束，下次從八強重新參賽，不重打該輪、不打 3–8 名。
- 八強、四強勝後各拉霸抽一個道具（四道具不重複抽兩個帶進決賽）：
  力量戒指（風偏大幅降低、飛行變快、著箭聲變大）、
  神準披風（瞄準圈縮小＋內紅框）、
  部落加油團（答錯觸發該局三人全 10 分箭並延續 combo，未觸發最後一局觸發；
  下方整條橫幅演出，見第 5 節）、
  百合花環（連對 2 題即全隊該局無風；一般為連對 3 題）。
- 決賽全黑 intro（約 10 秒、可點跳過）：對手三人依序飛入＋戰績三格
  （16 強／八強／四強）→整隊左撤→本隊自右飛入＋真實戰績與道具→
  左右半邊對峙→紅色手寫 V.S. 砸下→Ready? Shoot! 進正賽。
- 奪冠才出三人慶祝圖（玩家居中振臂、獎盃前景遮下半身不遮臉）＋You Win；
  輸了不出圖，正向三行「恭喜這次進入八強／四強／決賽！再接再厲，
  下次一定捧回金盃！」＋淘汰圖＋錯題複習。
- 隊友依個性跳日式漫畫對話框（動物大頭＋似橢圓圓角矩形貼螢幕邊，
  以中心左右約 1.5 度輕晃像講話）：著靶後依分數出來說話
  （9 分以上鼓勵、7–8 分好笑中段台詞、5–6 分打氣、4 分以下打氣或
  決賽偶爾對手垃圾話），台詞以會心一笑為主、不嘲笑答錯英文；
  約 2.6 秒自動消失、不擋答題，瞄準開始立即收起。

### 2026-12-17 晚間修訂（學生實測回報，照此驗收）

- **女生版玩家**：選關頁「選射手」男生／女生切換（附頭像預覽），
  存 `wutai-archery-ranking:gender:v1`、下次自動用上次的。女生同畫風
  同款魯凱服飾、馬尾、無公主裙。切換同步三處：站立射箭立圖
  （`archer-girl.webp`，canvas `currentArcherImg()`）、決賽 intro 隊長圖、
  奪冠團照（`player-celebrate-girl.webp`）。教學小波與動物隊友不換。
- **靶列落地**：舊版以靶心高度錨定、支架腳懸在背景草地地平線上方
  （70m 支架最短、腳最高、最浮），答題畫面腳下還是樹林山景。
  新版 `nearGeometry()` 以支架腳錨定背景草地地平線
  （`bgHorizonY()`，原圖小靶腳落點 y≈.712），整排下移＋接觸陰影＋
  靶線；背景圖原有小靶列以柔邊樹籬草地遮住（`coverPaintedTargets()`，
  離屏畫布＋漸層遮罩），不雙排。瞄準畫面靶心依距離下移
  （10/30/70m = .43/.45/.47 H）、背景取景往下（`DIST.bgFocusY`
  .74/.73/.72），靶後是樹線草地不是山、不是抬頭看靶。
  靶大小、瞄準框、風偏、平衡數值全不動。
- **70m 飛行約 1.8 秒**（`DIST[70].flight = 1.80`）：真實大人反曲弓
  70m 約 1.1–1.3 秒，學生弓力較小、箭速慢一點所以飛久一點；
  力量戒指加速（`flightFactor`）與著靶聲變大（`thudBoost`）保留。
  風偏擬真不加大（怕學生打不過三黑熊），黑熊 9.3–9.5 已夠高、
  不加任何新加成規則。
- **箭不留、只留洞**（比照正式賽）：著靶瞬間箭短暫震動約 0.45 秒
  就消失，只留淡淡小洞＋彩色細圈分人（自己紅、隊友綠、對手藍），
  不擋瞄準；結算落點圖保留。個人排名賽與單人團賽**各射各靶、
  洞留各自靶上**（鄰靶洞依公布進度出現，AI 洞位置依分數環帶生成、
  `makeHole()`／`holesForPlayer()`，隨 progress 快照保存）。
  **線上三人共用一靶**時三人洞同靶不同色：`HOLE_COLORS`
  （紅／綠／藍依三人順序）＋`sharedTargetHoles(shooters)` 已預留，
  連線版由外殼餵入真人落點後把回傳陣列傳給 `drawTarget` 的
  `opts.holes` 即可，規則與呈現已對齊、不用再設計。
- **選關頁文字清理**：刪 92 字段長說明與真人組隊預留長段，
  模式卡只留一行（個人「12 箭比總分」／團體「3v3 八強單淘汰」）。
  框內小字（距離／年級／隊友個性等 `hint-small`）第一次玩保留，
  玩過一局後自動隱藏（`played` key，見第 7 節），只留模式名與關鍵字；
  完整長文仍在「玩法說明」收折區，點開才看。

### 共用
- 小波六步引導教學（首次自動出現）：工作人員小波大頭＋箭頭高亮，
  螢幕只顯示關鍵字、裝置中文 TTS 完整播報，帶完選距離／年級、輸入稱呼、
  熱身答題、瞄準放箭一箭；可隨時跳過，選關頁「新手導覽」可重看。
- 中斷續玩：個人排名賽與 AI 團賽進度存 localStorage，中斷回來先問
  繼續或重新開始，續玩當前箭重新計時（見第 7 節）。連線模式不續玩。
- 喇叭鈕只關背景音樂（含獲勝持續歡呼墊底）；題目／教學語音與一般音效保留。
- 日夜模式：外殼同步或遊戲內日夜鈕切換；靶面與瞄準框夜間保持可讀。
- 彈窗一頁原則：主要內容與按鈕一頁顯示盡量不捲動；選關玩法說明預設收折。
  手機預設極簡（次要資訊收起）。

## 3. Bridge v1.0 訊息清單（已實作，照此接外殼）

傳輸：`window.parent.postMessage(msg, location.origin)`。
遊戲只接受 **parent 且同源** 的訊息（驗 `ev.source === window.parent`，
origin 可驗時必須等於 `location.origin`；file／沙盒 opaque origin 時靠 source 把關）。

### 遊戲 → 外殼

| type | payload | 時機 |
|---|---|---|
| `WUTAI_GAME_READY` | `{version:'1.0'}` | 載入完成、listener 已掛好，準備收 INIT |
| `WUTAI_REQUEST_QUESTIONS` | `{count:30}` | 外殼題包抽乾，請求補題 |
| `WUTAI_REQUEST_QUESTIONS` | `{count:30, gradeBand}` | 開始畫面切換年級，請求該年級題包（收到後 replace 佇列） |
| `WUTAI_TOGGLE_THEME` | — | 玩家按遊戲內日夜鈕，請外殼同步全站日夜 |
| `WUTAI_GAME_COMPLETE` | 見下 | 結算畫面出現時送**一次** |
| `WUTAI_EXIT_GAME` | — | 玩家按「回大廳」 |
| `WUTAI_NET_SEND` | 自訂 | 連線預留；1p 版不送（見第 4 節） |

`WUTAI_GAME_COMPLETE.payload = {won, score, correctCount, totalCount, durationSec, wrongItems:[{en,zh}]}`

分數定義（兩模式共用同一訊息，外殼若要分模式統計請自行記入口模式，
或之後協調加欄位，不要改既有欄位語意）：

- **個人排名賽**：`won` = 是否第 1 名；`score` = 12 箭總分（滿分 120，
  X 環算 10）；`correctCount/totalCount` = 答對題數／12；
  `wrongItems` = 答錯單字（去重）。
- **團體淘汰賽**：`won` = 是否奪冠；`score` = **學生本人全程箭分總和**
  （不是全隊總分；三輪累計全隊滿分 360 是演出數字，不進 payload）；
  `correctCount/totalCount` = 全程答對題數／總答題數；
  `wrongItems` 同上。奪冠或淘汰結算時送一次；**中途主動離開也送
  `won:false`**（已答過題才送），外殼收到即可結算金幣／錯題，不要等第二封。

### 外殼 → 遊戲

| type | payload | 說明 |
|---|---|---|
| `WUTAI_INIT` | `{nickname, isNight, lang, gradeBand, book, practiceOnly, mode, roomId, questions:[50題]}` | 收到 READY 後送 |
| `WUTAI_QUESTIONS` | `{questions:[...]}` | 補題包；一般補入佇列，年級切換後的第一包 replace |
| `WUTAI_THEME_CHANGE` | `{isNight}` | 日夜即時同步 |
| `WUTAI_LANG_CHANGE` | `{lang}` | 語系即時同步（目前題目 badge/prompt 切換） |
| `WUTAI_HONOR_RESULT` | `{coinsDelta, rankText}` | 有送才顯示在結算卡（團賽同時寫奪冠圖與淘汰結算） |
| `WUTAI_NET_RECV` | 自訂 | 連線預留；1p 版只存 `Bridge.netLast` 不處理 |

INIT 欄位語意：

- `nickname`：顯示在計分板玩家 4 號靶位與結算（截 8 字）；遊戲不需座號。
  提醒學生用暱稱、不用真實姓名是外殼／站方政策，遊戲不驗證。
- `isNight`：套用夜間場景。`lang`：`'en'` 時題目用 badgeEn/promptEn，
  其餘用中文欄位。`gradeBand`：`'lower'|'middle'|'upper'`
  （也接受 `'low'|'mid'|'high'`），決定英文難度，與距離自由選分開；
  未指定預設 lower，開始畫面高亮與實際出題一致。
- `book`、`practiceOnly`：存下備用（`Bridge.book`／`Bridge.practiceOnly`），
  目前玩法不依此改變；practiceOnly 若要「不計金幣／不入排行榜」由外殼
  在收到 GAME_COMPLETE 時判斷，遊戲照常送。
- `mode`：`'1p'` 為本版；非 `'1p'` 視為連線（不續玩、收掉教學與續玩詢問）。
  `roomId`：存下備用。
- 比賽進行中再送 INIT：視為補題包補入佇列，暱稱／夜間／年級即時套用，
  不中斷本場。獨立開啟或 400ms 未收 INIT：內建題庫＋預設暱稱
  「雲豹小勇士」保底照常可玩。

### 題庫導入介面（Antigravity 處理題庫來源，遊戲只吃這個格式）

```js
questions[i] = {
  id,            // 任意，遊戲不依賴
  qType,         // 任意，遊戲不依賴（外殼自己分類用）
  badgeZh, badgeEn,     // 題型標籤，如「聽音選意思」/ "Listen & Choose"
  promptZh, promptEn,   // 題幹
  hintText,             // 答錯時顯示的提示（可空字串）
  ttsText,              // 慢速發音文字（en-US, rate 0.82）；缺省用 vocabWord.en
  options: [/* 4 個字串 */],
  answerIndex,          // 正解在 options 的索引
  vocabWord: { en, zh } // 答錯顯示「en = zh」，並進 wrongItems
}
```

- 驗證規則（遊戲端 `bridgeValidQuestions`）：`options` 至少 2 個非空字串、
  `answerIndex` 在範圍內，不合格的題直接丟棄，不會當機。
  請外殼仍給滿 4 選項，畫面版式以 4 選項設計。
- 遊戲洗牌出題、選項洗牌；答錯顯示「vocabWord.en = vocabWord.zh」＋hintText，
  並以 ttsText 慢速發音。lower 年級自動發音（聽音）。
- 首包建議 50 題；抽乾送 `WUTAI_REQUEST_QUESTIONS {count:30}`，
  外殼回 `WUTAI_QUESTIONS` 補 30 題；等待期間先用內建題不中斷。
- 年級切換的 REQUEST 帶 `gradeBand`，請回該年級題包；一般補題不帶，
  照目前年級給即可。

外殼接法範例（示意，依 IframeGameShell 現有寫法調整）：

```js
window.addEventListener('message', (ev) => {
  if (ev.origin !== location.origin) return;
  const msg = ev.data || {};
  if (msg.type === 'WUTAI_GAME_READY') {
    iframe.contentWindow.postMessage({ type: 'WUTAI_INIT', payload: {
      nickname, isNight, lang, gradeBand, book, practiceOnly,
      mode: '1p', roomId: null, questions: first50 } }, location.origin);
  }
  if (msg.type === 'WUTAI_REQUEST_QUESTIONS') { /* 查題庫後回 WUTAI_QUESTIONS */ }
  if (msg.type === 'WUTAI_GAME_COMPLETE') { /* 金幣/排行榜/錯題，之後可回 HONOR_RESULT */ }
  if (msg.type === 'WUTAI_TOGGLE_THEME') { /* 切全站日夜，再回 THEME_CHANGE 確認 */ }
  if (msg.type === 'WUTAI_EXIT_GAME') { /* 回大廳 */ }
});
```

## 4. 真人連線預留介面（Antigravity 處理，本版未開放、不要假裝可玩）

已實作的預留（現況，明寫不誇大）：

- INIT 的 `mode`／`roomId` 存入 `Bridge.mode`／`Bridge.roomId`；
  `mode !== '1p'` 時停用中斷續玩與自動教學。
- `bridgeNetSend(payload)` 輔助函式存在：非 1p 時送
  `{type:'WUTAI_NET_SEND', payload}`；**目前沒有呼叫點**，1p 版不送。
- `WUTAI_NET_RECV` 只存 `Bridge.netLast`，不處理。
- 團賽核心已抽射手來源 `SHOOTER_SOURCES`：`'ai'` 本機模擬可用；
  `'human'` 為預留 stub（`makeSet` 回 null），設計是真人箭分由外殼房間
  系統經 NET_RECV 餵入，核心規則（3v3 局數制、計分板、對話、結算）不改。

尚未實作、連線版要補的（由 Antigravity 與 Muse 再協調 payload 細節）：
`side`／`seed` 欄位（INIT 傳了會被忽略）、房間同步協定
（答題／瞄準／放箭／箭分廣播格式）、斷線補 AI 的切換時機。

連線靶位規則定案（2026-12-17 補）：線上三人**共用一靶**，
三人的洞留在同一靶、用不同顏色分（`HOLE_COLORS` 紅／綠／藍＋
`sharedTargetHoles()` 已在原型預留呈現）；單人團賽則各射各靶、
洞留各自靶上。箭一律不留在靶上、只留洞，比照正式賽。

連線規則定案（之後實作照此）：2–6 位真實玩家系統隨機分兩隊，
缺額與斷線一律補黑熊等級 AI（mean 約 9.05，名字隨機動物名、不用都叫黑熊，
程式已有 `fillAiDef()`）；每局限時 90 秒、加射 45 秒，逾時未射的箭以
當下瞄準自動放箭、未答題的箭 0 分；連線只有勝場數、無實質獎勵，
斷線者該場什麼都沒有、不計勝場（不需防故意斷線洗勝場）。

## 5. 資產清單（22 檔，逐項核對；程式繪製部件明列）

圖檔（webp，水彩繪本風）：

| 檔案 | 尺寸 | 用途 |
|---|---|---|
| `assets/range.webp` | 2048×1152 | 靶場背景（鏡頭推拉裁切） |
| `assets/archer.webp` | 1000×1646 | 男生射手立姿（去背） |
| `assets/archer-girl.webp` | 992×1632 | 女生射手立姿（去背，馬尾同款魯凱服飾） |
| `assets/mate-bear.webp` | 537×527 | 黑熊隊友半身（去背） |
| `assets/mate-boar.webp` | 542×519 | 山豬隊友半身 |
| `assets/mate-deer.webp` | 458×769 | 水鹿隊友半身 |
| `assets/mate-frog.webp` | 464×520 | 青蛙隊友半身 |
| `assets/mate-leopard.webp` | 456×483 | 雲豹隊友半身 |
| `assets/mate-rabbit.webp` | 427×603 | 山兔隊友半身 |
| `assets/mate-snake.webp` | 345×502 | 百步蛇隊友半身 |
| `assets/mate-squirrel.webp` | 475×510 | 飛鼠隊友半身（小波教學大頭亦用此圖） |
| `assets/player-celebrate.webp` | 646×765 | 男生振臂歡呼（奪冠圖／intro 隊長） |
| `assets/player-celebrate-girl.webp` | 646×767 | 女生振臂歡呼（奪冠圖／intro 隊長） |
| `assets/stone-slate.webp` | 827×457 | 石板墊腳石（小隻隊友站高對齊視線） |
| `assets/trophy-lily.webp` | 489×676 | 百合獎盃（奪冠圖前景） |
| `assets/cheer-crowd.webp` | 4608×384 | 部落加油團整條橫幅（胸上簇擁，依螢幕寬裁切） |

音檔見第 6 節（6 首 mp3）。

**canvas 程式繪製、無圖檔**（不要另外找圖）：靶面與靶墊、靶架三腳架地釘、
號碼牌、靶頂紅風旗、鄰靶、擋箭網、草地車道線、瞄準框與紅框、箭與飛行、
風向牌、箭洞與接觸陰影、背景小靶列樹籬遮罩、淘汰樹狀圖線條、intro 通用配件（紅頭巾／百合／背心色疊圖）、
彩帶與禮炮粒子。

## 6. 音樂與音效

### BGM 六首（160kbps mp3，延遲載入）

首屏只載選關曲；`main` 進比賽、`cheer` 抽到加油團、`final` 晉級決賽、
`victory` 單人後段／決賽階段才載。雙 deck 交叉淡化、段落循環接點無縫；
瞄準時 duck、答題恢復、TTS 發音再 duck；喇叭鈕只關 BGM。
段落參數在 `index.html` 的 `BGM_TRACKS`（start/loopStart/loopEnd/vol/fade），
切點依波形 RMS 分析，勿任意改。

| 檔案 | 用途 | 曲名／作者 | 時長 |
|---|---|---|---|
| `assets/menu-story.mp3` | 選關／選模式、戰敗結算 | Confident Corporate Story — echoes_of_lumen | 2:54 |
| `assets/main-calm.mp3` | 正常非決賽、個人排名賽 | Inspiring Trip (Acoustic Folk) — PineAppleMusic | 2:51 |
| `assets/cheer-hype.mp3` | 抽到加油團後那一場（最多一場，決賽不放） | Quick Cut Hype Loop — BackgroundMusicMaster | 0:45 |
| `assets/final-drums-b.mp3` | 決賽 intro（60.5s 高潮段起） | Jungle Chase (Action Tribal Drums) — VasilYatsevich | 1:55 |
| `assets/final-drums-a.mp3` | 決賽正賽（平淡→堆疊→高潮分段） | Tribal Drums Epic Action — Stereo_Color | 1:52 |
| `assets/victory-fanfare.mp3` | 獲勝結算（奪冠／單人第 1 名）＋合成歡呼墊底約 22 秒淡出 | Majestic Brass Fanfare — Luis_Humanoide | 0:51 |

授權：六首皆 **Pixabay Content License**，2026-12-16 下載時逐首檢查
頁面**未顯示 Content ID 盾牌**（無盾牌＝可安心使用，不會被 Content ID 認領）。
來源連結（與 index.html 檔頭註解一致）：

- Majestic Brass Fanfare: https://pixabay.com/music/marching-band-majestic-brass-fanfare-293125/
- Confident Corporate Story: https://pixabay.com/music/corporate-confident-corporate-story-576627/
- Quick Cut Hype Loop: https://pixabay.com/music/pop-quick-cut-hype-loop-515240/
- Inspiring Trip (Acoustic Folk): https://pixabay.com/music/acoustic-group-inspiring-trip-acoustic-folk-159723/
- Tribal Drums Epic Action: https://pixabay.com/music/percussion-tribal-drums-epic-action-493732/
- Jungle Chase (Action Tribal Drums): https://pixabay.com/music/chase-scene-jungle-chase-action-tribal-drums-596656/

檔案為原曲轉 160kbps mp3（陳陳克定案：96k 太差、320k 不必要、160k 折衷，
總量約 13MB 可接受）。若正式站要換曲，保留 `BGM_TRACKS` 段落結構重新量切點。

### 合成音效（Web Audio，無外部音檔；可照抄程式碼都在 index.html）

| 音效 | 函式 | 合成參數摘要 |
|---|---|---|
| 上靶聲 | `thud(pan, vol)` | sine 150→58Hz（0.16s）＋lowpass 700Hz 噪聲 0.09s，StereoPanner 依靶位 pan；力量戒指加大 vol |
| 破空聲 | `whoosh(dur)` | bandpass 噪聲 Q=1.2，頻率 500→2600→700Hz，長度跟飛行時間（10m 0.45s／30m 0.8s／70m 1.8s 小孩弓力） |
| 提示音 | `tone(freq, dur, vol, delay)` | triangle 波；答對 784+1047Hz、答錯 220Hz、倒數 880Hz、9 分以上 1047Hz 等 |
| 鼓／鑼／布條／歡呼／禮炮 | `drumHit`／`gongHit`／`clothSound`／`cheerSound(kind)`／`cheerConfettiBurst` | 加油團演出全合成：鼓（sine 降頻＋噪聲）、鑼（多泛音衰減）、布條（bandpass 噪聲掃頻）、群眾歡呼（濾波噪聲包絡） |
| 獲勝持續歡呼 | `victoryCheerTick/Stop` | 濾波噪聲墊底約 22 秒淡出，跟 BGM 一起受喇叭鈕與 duck 控制 |
| 英文發音 | `speak(word)` | 裝置 TTS en-US rate 0.82，發音時 BGM duck |
| 教學播報 | `speakZh(text)` | 裝置 TTS zh-TW rate 0.94 pitch 1.04，優先 zh-TW 語音；無 onend 裝置有字數逾時保底 |

主音量 `masterGain = 0.9`；AudioContext 在第一次 pointerdown／keydown 才 resume
（瀏覽器自動播放限制），這是正常行為不是 bug。

## 7. localStorage（教學／續玩／射手選擇／小字收起）

| key | 值 | 行為 |
|---|---|---|
| `wutai-archery-ranking:tutorial-seen:v1` | `"1"` | 完成或跳過教學後寫入；之後不再自動顯示，選關頁「新手導覽」可重看（重看不影響記錄） |
| `wutai-archery-ranking:progress:v1` | JSON 快照（version:1） | 個人／AI 團賽在安全點（答題、待瞄準、放箭、局間、賽程圖、抽道具）存檔；重開先問繼續或重新開始，續玩當前箭重新計時；結算或主動離開後清除 |
| `wutai-archery-ranking:gender:v1` | `"boy"`／`"girl"` | 選關頁選射手切換時寫入；下次開啟自動用上次的（立圖／intro／團照同步） |
| `wutai-archery-ranking:played:v1` | `"1"` | 打完一局（個人結算或團賽一場結束）寫入；之後選關頁框內小字自動隱藏，完整說明按「玩法說明」展開 |

- key 加遊戲前綴，不會與外殼或其他遊戲互覆。iframe 同源嵌入時
  localStorage 屬於正式站 origin，換裝置／清瀏覽器資料就不見，屬預期。
- 儲存被封鎖（無痕等）時只略過續玩與教學記憶，不影響本場遊玩。
- 連線模式（`mode !== '1p'`）不存、不續。
- 訪客 999999 隔離由外殼處理；遊戲端進度是本機單份，不分座號。
  若外殼要依學生隔離，需另協調（例如 INIT 傳 key 後綴），目前未實作。

## 8. 平衡設計說明（隱藏數值不向學生說明，勿改）

設計原意（陳陳克定案）：**蛙兔光靠成長打不贏三熊，道具只補齊最後差距
到決賽約八成勝率，不是輾壓。** 帶蛙兔（前期難、道具星級高）與帶熊豹
（前期輕鬆、道具星級低）兩條路決賽勝率接近，選誰看喜好不看強弱。
**其他七隊沒有道具**，只有成長升級；道具是給玩家的保險，
不用擔心選到豬隊友就打不贏。八隻動物沒有個別特性，只有準度階級差異
（對話個性是演出，不影響分數）。

- 動物星等／基礎值：蛙 1／75、兔 2／80、鹿 3／83、鼠 4／85、豬 5／87、
  蛇 6／89、豹 7／92、熊 8／95。隊友合計 2–16 分。
- 成長公式（隊友與對手共用）：每過一輪補一半與 95 的差距，
  `value = 95 - (95 - base) / 2^round`（熊不成長）。
  隊友每箭均分 `mateMean = 3.15 + 0.06 × value`
  （八強蛙 7.65、熊 8.85；決賽蛙已長到 90→8.55，低星幾乎追平）。
- 對手均分 `oppMean` 依輪次封頂（八強 cap 7.6、四強 8.62、決賽 8.88，
  偏態分布後決賽實際約 8.99 分／箭）。所以決賽對手不管長什麼樣
  （三熊、熊兔兔、豹蛇蛙都有可能，組隊打散、八隊模擬晉級），
  強度都約 9.0 分／箭，物種主要是外觀差異；黑熊隊進決賽約七成，
  黑馬約三成，不另外拉高三熊機率（陳陳克已決定維持）。
- 道具倍率依隊友合計：2 分約 3.2 倍、10 分約 2.2 倍、16 分約 1.4 倍
  線性內插（`itemMultiplier`）；道具星級 2–5 分 5 星、6–9 分 4 星、
  10–12 分 3 星、13–14 分 2 星、15–16 分 1 星（`itemStars`）。
  每件道具小幅隊友光環 `mateBoost = (0.125 + 0.09 × 倍率) × 件數`
  （兩件約 +0.53~+0.83，弱隊友提升多）。加油團價值在觸發局全隊
  10 分箭，不常駐大幅提升／壓制對手。
- 團賽箭分偏態分布：原始值 >9 再推 +0.24（`aiShooterScores`），
  10 分率像真實強隊、7 分以下稀少。個人排名賽 AI 不受影響
  （2 弱 3 中 1 強 1 菁英、非菁英總分上限 110、全場最多一位破 110）。

2026-12-17 校準模擬（用出貨程式碼實跑，弱弱／中中／強強／弱強 ×
六種兩道具組合，對決賽對手）：

- 學生 8.5 分／箭：決賽勝率平均 **81.4%**（各道具組合 72–91%）
- 學生 9.0 分／箭：92.7%；9.5 分／箭：97.5%
- 隊友均分 9.40–9.48、10 分率 58–60%（含加油團觸發局與無風局）
- 我方三輪累計總分中位約 **330**（滿分 360，不貼滿分）
- 決賽對手約 8.99 分／箭、7 分以下約 1.5%

校準前 bug（勿回退）：舊版只有加油團常駐把隊友均分最高推高 +1.66
又壓對手 −0.58，抽到加油團勝率 98.6–100%、沒抽到只剩 1.3–5.9%，
隊友幾乎每箭 10 分、總分常 350 以上。intro 戰績數字已對齊實際量級
（四強約 248–260），不要再吹過頭。

## 9. 驗證記錄（本包出貨前，Muse 自行檢查）

- 2026-12-17 晚間修訂驗證（Muse 探針實玩桌面寬＋手機直立）：
  女生切換後站立立圖換馬尾女生版、重載後記住選擇；團賽 70m
  答題畫面靶列腳踩草地地平線＋接觸陰影、無雙排小靶；瞄準畫面
  靶心下移、靶後樹線草地；射箭著靶後飛鼠大頭＋漫畫對話框在
  螢幕邊出現（依分數台詞）、約 2.6 秒自動消失進下一局；
  各靶只留彩色細圈小洞、無插箭，隊友／對手洞在各自靶上。
  真實 iPad 橫向尺寸以桌面寬等比驗證＋幾何錨定計算，
  真機觸控與 TTS 聲音未驗（見下）。
- 資產核對：`index.html` 引用的每個 `assets/...` 檔案都在包內（22/22），
  無引用缺檔、無多餘孤兒檔；六首 mp3 皆 160kbps（ffprobe 實測）。
- zip 完整性：`unzip -t` 通過；解壓後本機靜態伺服器開啟可玩。
- Bridge 假外殼（2026-12-17 本包實跑）：本機靜態伺服器＋iframe 假外殼
  打完個人排名賽 12 箭——READY 送出、INIT 套用（暱稱「測試小勇士」／
  gradeBand middle／50 題入佇列且首題出自外殼題包）、教學跳過寫入
  tutorial-seen、THEME／LANG 同步、結算送一次 GAME_COMPLETE
  （score=12 箭總分、correctCount/totalCount=12/12、wrongItems 去重）、
  HONOR_RESULT 顯示在結算卡、結算後 progress 清除、全程無資產 404。
  註：驗證環境為 jsdom（canvas 以 stub 代替、入站訊息以帶 parent source
  的 MessageEvent 派送，因 jsdom postMessage 不設定 ev.source；真瀏覽器
  會自動設定）。同一份 index.html 亦經 Muse audit 在桌面／手機寬度
  實渲染（選關＋教學畫面、無 console error、無破圖）。
- 未驗（需真機）：iPad 橫向觸控瞄準手感、中文 TTS 實際聲音、
  BGM／歡呼音量平衡。請上線後以訪客 999999 在 iPad 實測一場個人＋一場團賽。

## 10. 驗收清單（Antigravity 上線後逐項對照，Muse 以訪客 999999 複驗）

部署與橋接：
- [ ] `public/games/archery-ranking/index.html`＋`assets/` 22 檔原樣上線，
      路徑與檔名未改；等 Cloudflare 部署約 3 分鐘後全新載入再驗。
- [ ] 外殼先掛 listener、收到 READY 送 INIT；暱稱、年級高亮與實際出題、
      日夜與站上同步（遊戲內日夜鈕也會回 TOGGLE_THEME）。
- [ ] 站上題庫出題（答錯顯示 en = zh＋hint、慢速發音）；抽乾補題、
      切年級換題包不中斷。
- [ ] 個人結算與團賽結算各送一次 GAME_COMPLETE，金幣／排行榜／錯題
      由外殼入帳，HONOR_RESULT 顯示在結算卡；回大廳正常。
- [ ] 訪客 999999 隔離：不污染正式學生資料。

玩法（偏離玩法才必修，呈現差異可接受）：
- [ ] 個人：12 箭、10／30／70m 自由選、答對圈小答錯圈大、連對縮圈與
      連對 3 無風、30 秒瞄準逾時自動放箭、即時排名、結算落點圖與錯題。
- [ ] 團賽：自選隊友、八強→四強→決賽單淘汰、淘汰樹狀圖、勝後抽道具、
      加油團橫幅與觸發局、決賽全黑 intro 可跳過、奪冠慶祝圖／
      輸了正向三行、獲勝音樂。
- [ ] 教學首次自動出現、完成／跳過後不再自動跳、選關可重看；
      中斷重開跳續玩詢問、續玩當前箭重新計時。
- [ ] 喇叭鈕只關 BGM，題目發音與音效保留；BGM 分工與 duck 正常，
      首屏不一次載全部音樂。
- [ ] iPad 橫向與手機直立都能玩完一場，彈窗一頁不需捲動主要按鈕。
- [ ] 選射手女生版：立圖／決賽 intro 隊長／奪冠團照都是女生，
      重開記住選擇；教學小波與動物隊友不變。
- [ ] 70m 答題與瞄準畫面靶列落地（腳踩草地、不漂浮、無雙排小靶），
      靶後樹線草地；70m 箭飛行約 1.8 秒，力量戒指更快、著靶聲更大。
- [ ] 箭不留只留洞：自己／隊友／對手洞在各自靶上、顏色可分、
      不擋瞄準；結算落點圖正常。
- [ ] 隊友漫畫對話框：著靶後大頭＋橢圓框輕晃出現、約 2.6 秒消失、
      瞄準中不出現、不擋答題。
- [ ] 選關頁無長段說明；玩過一局後小字自動隱藏，「玩法說明」可展開長文。
