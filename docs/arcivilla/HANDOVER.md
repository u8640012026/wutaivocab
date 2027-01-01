# ArciVilla — 獨立專案交接與商轉規範總手冊

> **專案代號**：`arcivilla`（簡稱 **`ArcV`**；文件與程式命名**不使用** `AV`）  
> **目前英文名**：**ArciVilla**（暫定／A 開頭好排序；待西語母語者最終確認後可隨時一鍵替換）  
> **目前中文名**：**陶境**（正簡體 100% 同形；典出陶淵明〈飲酒・其五〉「結廬在人境」＋《桃花源記》）  
> **目前寄生位置**：`wutaivocab` 倉庫內獨立模組（`?view=haven-lab`）  
> **未來獨立目標**：獨立 GitHub Repository ＋ Cloudflare Pages ＋ Supabase（零跨站耦合，可整包搬遷商轉）  
> **最後更新**：2027-01-01

---

## 一、 不可妥協的商轉鐵律（Commercial-Safe Guardrails）

1. **100% 免費可商用素材（Zero License Debt）**：
   - 所有進入 ArciVilla 的 **3D 模型、貼圖、字型、背景音樂（BGM）、音效（SFX）、圖示與套件**，都必須為：
     - **自製原創**（如 Blender 自行雕刻建模、程序化 Canvas/GLSL 貼圖、Web Audio 合成音效），或
     - **明確免費可商用授權**（`CC0`、`MIT`、`ISC`、`SIL OFL`、`Apache-2.0` 等，且優先選**免強制署名**）。
   - **嚴禁**混入 `CC-BY-NC`（非商業）、不明來源網路音效、或未授權商業字型。
   - 新增任何外部素材前，必須同步登記於 [`ASSETS_LICENSE.md`](./ASSETS_LICENSE.md)。
2. **模組完全解耦（Ready to Spin Off）**：
   - 核心程式集中於 `src/games/haven/`（未來搬遷時更名為 `src/arcivilla/` 或新專案根目錄），3D 模型集中於 `public/assets/haven3d/`，文件集中於 `docs/arcivilla/`。
   - **不依賴**主站 `StudentContext`、排行榜、金幣、課本題庫或 Supabase 學生資料表。
   - **與主站日夜主題（`useTheme().isDark`）脫鉤**：ArciVilla 擁有自己獨立的世界時間與光影引擎。
3. **純前端優先、零不必要伺服器成本**：
   - 存檔先走 `localStorage` ＋ URL 參數唯讀分享（`?world=...`）。
   - 明信片合成、手繪塗鴉、QR Code 產生全部於瀏覽器 Canvas 完成。
   - 未來商轉獨立站再視需求接入自己的 Supabase（帳號、作品展示架、付費造型包等）。

---

## 二、 檔案與模組邊界（搬遷清單）

未來從 `wutaivocab` 拆分至獨立 Repo 時，只需搬移下列範圍：

| 類型 | 路徑 | 說明 |
| :--- | :--- | :--- |
| React 入口與 UI | `src/games/haven/WutaiHavenLab.jsx` | 模式分離（純觀賞／建造／拍照）、Undo、生態微調、工具列 |
| 3D 軟陶引擎 | `src/games/haven/havenClay3D.js` | Three.js 正交微縮景、5 時段光影、柔光暈、BFS 貓咪尋路、縮圖擷取 |
| 純資料邏輯 | `src/games/haven/havenEngine.js` | 14×14 網格、自動連牆、一鍵屋頂、農地圍籬判定、序列化與 URL 分享編碼 |
| 明信片工坊 | `src/games/haven/PostcardStudioModal.jsx` | 4 構圖縮圖、SIL OFL 留字、5 色粉彩塗鴉、QR Code、PNG 下載／分享 |
| 3D 模型資產 | `public/assets/haven3d/*.glb` | 19 件 Blender 5.2 自製軟陶模型 |
| 獨立文件區 | `docs/arcivilla/` | 本手冊與 [`ASSETS_LICENSE.md`](./ASSETS_LICENSE.md) |

**外部依賴（需移至新 Repo 的 `package.json`）**：
- `react` / `react-dom`
- `three`（3D 引擎）
- `lucide-react`（ISC 授權向量圖示）
- `qrcode`（MIT 授權純前端 QR 產生器）
- `tailwindcss`（介面樣式）

> **移除主站依賴待辦（獨立搬遷時處理）**：目前 `WutaiHavenLab.jsx` 僅借用主站的 `I18nContext`、`ThemeContext` 與 `soundEngine.click()`；拆分時換成 ArciVilla 內建的輕量 i18n Hook 與 Web Audio 音效模組即可 100% 獨立運作。

---

## 三、 已定案進度與開發路線圖

### ✅ Phase 1（已完成，2027-01-01）
1. **模式分離與工具列重構**：預設純觀賞模式（隱藏底部建造列、左鍵／單指拖曳安全平移、點擊純互動戳動物）；底部僅留「建造小鎮」與「拍明信片」兩顆膠囊。點「建造小鎮」展開雙層可收合工具抽屜（附收合、完成、30 步 Undo／`Ctrl+Z`、移動視角）。
2. **5 時段光影＋柔光暈**：支援 `dawn / day / golden / evening / deep_night`；漸層棚拍背景、`rimLight` 暖邊緣光、火塘／燈籠／窗戶／螢火蟲 `AdditiveBlending` 柔光暈（不增加額外 `PointLight`）。
3. **彩蛋生態數量微調**：預設精簡為小鳥 1、蝴蝶 2、螢火蟲 5、溪魚 2、小貓 1；右上展開選單內建「生態」微調面板，存於 `localStorage`（`wutai_haven_eco_counts_v1`）。
4. **明信片拍照工坊**：隱藏 UI、自動算 4 張構圖縮圖、手動旋轉縮放與切時段、按需載入 SIL OFL 字型（Zen Maru Gothic / Noto Sans TC）、5 色粉彩手繪塗鴉（含粗細與復原）、可選附唯讀分享 QR Code、一鍵下載 PNG／原生分享。

### ✅ Phase 2（已完成，2027-01-01）
1. **獨立可擴充多語系字典（`src/games/haven/arcivillaI18n.js`）**：目前啟用 `zh-TW` / `en`，預留未來零痛點新增 `es`（西語）或其他語系。
2. **脫鉤主站主題＋獨立 6 小時世界時間輪動（`src/games/haven/arcivillaTime.js`）**：
   - 時段命名：**朝（Dawn 1h）／晝（Day 2h）／暮（Dusk 1h）／夜（Night 1h）／靜（Quiet 1h）**（比例 `4 : 8 : 4 : 4 : 4`，真實 1 天跑 4 輪，UI 僅顯示單字標籤）。
   - 支援預設 **`自動`** 與手動點擊定格預覽，UI 玻璃配色完全隨小鎮自身光影切換，不再受主站 `useTheme().isDark` 牽動。
3. **真實世界日期連動**：依 `new Date()` 自動調整 4 季草地配色（春／夏／秋／冬）、29.5 天月相夜晚亮度與節慶標記。
4. **真商用級 iPad／手機自適應 UI 重構**：
   - 桌機與 iPad 橫向（`md:` 以上）改為 **左側浮動雙欄軟陶工具艙**（不再把工具擠在底部），底部完全留白清爽。
   - 手機直向（`< md`）採 safe-area 適配底部抽屜、≥ 40×40px 觸控按鈕、零 Emoji 全向量圖示。
5. **霧臺小鎮輕度串接**：
   - `WutaiTownGame.jsx` 上方原「`3D 試玩`」正名為 **`3D 小鎮`**，右側並排新增 **`陶境`** 入口。
   - `App.jsx` 透過純 `props` 傳遞權限與尺寸：學生 **20 金幣 / 24h 通行證** 享 **`14×14`** 完整島嶼（教師免扣幣），訪客免費體驗 **`10×10`** 迷你島。

### 2. 「ArciVilla · 陶境」品牌文案備忘
- **品牌名**：`ArciVilla · 陶境`（代號 `ArcV` / 資料夾 `arcivilla`，**禁用** `AV`）
- **詩意副標**：`結廬在掌心，心遠地自偏。`
- **產品副標**：`掌心裡的桃花源` / `Shape your tiny clay village, share every golden hour.`

### 3. 與霧臺小鎮之「輕度串接」定案（2027-01-01 已拍板，待 Phase 2 實作）
- **入口位置**：將 `WutaiTownGame.jsx` 上方原「`3D 試玩`」正名為 **`3D 小鎮`**，其右側並排新增 **`陶境`** 入口鈕（跳轉 `?view=haven-lab`；陶境本體程式碼維持 100% 獨立零耦合）。
- **土地面積區隔（取代功能鎖死，兩邊都能完整體驗）**：
  - **正式學生（登入）**：**`14×14`** 完整島嶼（未來可視效能擴充至 `16×16`），以 **20 金幣** 購買真實世界 **24 小時一日通行證**（所有建材、植物、生態全開，教師帳號 `9800xx` 免扣幣直進）。
  - **訪客（免登入／免付費）**：直接免費進場遊玩 **`10×10`** 迷你體驗島（可完整蓋石板屋、小農地、溪橋與拍明信片，存於本機 `localStorage` 且可產生唯讀 `?world=` 分享連結）。
- **多語系預留架構**：目前階段僅啟用 `zh-TW` / `en` 切換；所有文案抽離為獨立字典物件（`src/games/haven/arcivillaI18n.js`），保留未來零痛點擴充 `es`（西語：`Alba / Día / Ocaso / Noche / Calma`）或其他語系之能力。
- **每日明信片任務**：採用學生自己陶境的**真實取景**（空空一片即為草原明信片）；加強自動構圖（前景溪邊／左橋／右遠景小屋），完成拍攝即可回傳外層核銷每日任務獎勵。
- **扣幣實作避坑備忘**：`supabase.js` 採雙軌 `Math.max` Union Merge；實作 20 金幣扣款時，須確認 `spendCoins` 扣幣後重整不會被雙軌融合補回。

### ✅ Phase 2.5（已完成，2027-01-01）
1. **單一統一無縫地形（`buildSeamlessExpandedGrid`）**：觀賞／明信片模式直接將玩家 `10×10`／`14×14` 擴展為 **`28×28`／`32×32` 同一張連續網格**（共用同一套頂點法線、河流、鵝卵石、Blender 樹石與生態，數學上 **0% 接縫**）；點「建造」自動切回清楚的浮島底座與左側浮動工具艙。
2. **明信片工坊升級（`PostcardStudioModal.jsx`）**：移除會放大低面數破綻的貼地鏡頭，改為 **4 組滿版無縫 3/4 微距取景**，內建 4 款誠實零 AI 電影／印刷質感切換：**`實景微距`（Tilt-Shift）／`柔光電影`（Pro-Mist）／`和風藍晒`（Cyanotype）／`底片暖調`（Film）**。
3. **舊快取防呆（`arcivilla_guest_world_v2`）**：確保新版 `10×10` 留白示範島（木橋貼齊兩岸、鞦韆留白）自動刷新，不被舊瀏覽器存檔卡住。

### 🔭 Phase 3（未來商轉獨立站）
- 搬遷至獨立 GitHub ＋ Cloudflare Pages ＋ Supabase。
- 帳號系統與個人作品展示牆（TownShelf / Gallery）。
- 多元建築主題包（例如：台灣山城、地中海石屋、北歐雪村、日式溫泉鄉）。
