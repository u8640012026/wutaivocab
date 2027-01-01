# ArciVilla (`ArcV`) — 可商用素材與授權清冊

> **鐵律**：凡納入 ArciVilla 的所有模型、貼圖、字型、音樂、音效、圖示與第三方套件，必須為**原創自製**或**明確免費可商用（優先免署名 `CC0` / `MIT` / `ISC` / `SIL OFL`）**。  
> 新增任何外部素材前，請先在本表補上一筆紀錄與來源連結。

---

## 1. 3D 模型（`public/assets/haven3d/`，共 19 件）

| 檔案 | 內容 | 來源 | 授權 | 可商用 | 備註 |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `aiyu_trellis.glb` | 愛玉棚架 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | 可隨 ArcV 獨立搬遷 |
| `bamboo_spout.glb` | 山泉竹管 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |
| `bridge.glb` | 跨溪木橋 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |
| `cherry_tree.glb` | 櫻花樹 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |
| `coffee_bush.glb` | 高山咖啡 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |
| `fern_rock.glb` | 山蘇苔石 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |
| `granary.glb` | 高腳小米穀倉 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |
| `hearth.glb` | 石板火塘 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |
| `lantern.glb` | 石板燈籠 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |
| `lily.glb` | 野百合 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |
| `millet.glb` | 小米 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |
| `millet_rack.glb` | 曬小米架 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |
| `mountain_tree.glb` | 山林樹 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |
| `quinoa.glb` | 紅藜 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |
| `slate_table.glb` | 石板桌椅 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |
| `swing.glb` | 傳統大鞦韆 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |
| `taro.glb` | 水芋 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |
| `totem.glb` | 陶壺木墩 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |
| `totem_stele.glb` | 百步蛇石碑 | 本專案 Blender 5.2 自製 | 原創自有 | ✅ | — |

---

## 2. 貼圖與著色素材

| 項目 | 產生方式 | 授權 | 可商用 |
| :--- | :--- | :--- | :---: |
| 軟陶微顆粒凹凸貼圖 (`clayBump`) | `havenClay3D.js` Canvas 程序化產生 | 原創自有 | ✅ |
| 棚拍漸層背景 (`studioBackdrop`) | `havenClay3D.js` Canvas 程序化產生 | 原創自有 | ✅ |
| 桌面柔陰影 (`tableShadow`) | `havenClay3D.js` Canvas 程序化產生 | 原創自有 | ✅ |
| 柔光暈精靈 (`glowHaloTex`) | `havenClay3D.js` Canvas 程序化產生 | 原創自有 | ✅ |
| 軟陶動物（小鳥／蝴蝶／螢火蟲／溪魚／小貓） | `havenClay3D.js` Three.js 幾何程序化組裝 | 原創自有 | ✅ |

---

## 3. 字型（明信片留字，按需載入）

| 字型名稱 | 用途 | 授權 | 可商用 | 來源 |
| :--- | :--- | :--- | :---: | :--- |
| **Zen Maru Gothic** | 明信片「圓體」留字 | SIL OFL 1.1 | ✅ | Google Fonts |
| **Noto Sans TC** | 明信片「黑體」留字 | SIL OFL 1.1 | ✅ | Google Fonts |

> **獨立商轉提醒**：搬遷為獨立正式產品時，建議視需要將字型改為自託管 `.woff2`（避免外部 CDN 依賴），並保留 SIL OFL 授權聲明檔。

---

## 4. 前端套件與圖示

| 套件 | 用途 | 授權 | 可商用 |
| :--- | :--- | :--- | :---: |
| `three` | 3D 軟陶場景渲染 | MIT | ✅ |
| `lucide-react` | 全介面向量圖示 | ISC | ✅ |
| `qrcode` | 明信片唯讀分享 QR Code | MIT | ✅ |
| `react` / `react-dom` | UI 框架 | MIT | ✅ |

---

## 5. 音樂與音效（BGM / SFX）— 待導入

> 目前 `WutaiHavenLab.jsx` 仍借用主站 `soundEngine.click()`。未來新增獨立環境音（溪水聲、鳥鳴、風聲、蓋章／放置黏土音效）與療癒 BGM 時，請一律採用 **CC0**（如 Kenney / Freesound CC0 / OpenGameArt CC0）或 **Web Audio 自合成**，並逐筆補登於下表。

| 名稱 | 類型 | 來源網址 | 作者 | 授權 | 可商用 | 需署名 |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| *（待新增）* | SFX / BGM | — | — | 限 CC0 / 原創 | — | — |
