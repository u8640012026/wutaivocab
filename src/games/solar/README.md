# Solar Run 太陽系之旅

獨立頁面位於 `/solar/`，不載入單字館、帳號或後端服務。使用 `node scripts/solar_offline.mjs` 產生含所有材質的單檔離線版。不要在正式站加入入口，等兩條賽道各自驗收。

## 素材

- 除冥王星外，`maps/` 來自 [Solar System Scope](https://www.solarsystemscope.com/textures/)，授權為 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。原檔為下載頁的 2K JPG，環為 2K Saturn Ring Alpha PNG。轉為 WebP（品質 87），月球、夜景、金星大氣、土星、天王星與海王星縮至 1024 像素寬。遊戲內另施加光照、色彩、雲層、環帶及地表效果。
- [Pluto in Extended Color，PIA19956](https://science.nasa.gov/photojournal/pluto-in-extended-color/) 由 NASA/Johns Hopkins University Applied Physics Laboratory/Southwest Research Institute 提供，依 [NASA 媒體使用指引](https://www.nasa.gov/nasa-brand-center/images-and-media/) 用於本機教學展示。轉 WebP，未觀測區用高緯度紋理補景。日後若改變散布或商業用途，需再次確認素材權利。
- 衛星採用藝術化比例。月球之外的小衛星由現有紋理、著色器與自製模型表現，並非各衛星的實測全圖。Blender 可用 `blender -b --factory-startup --python scripts/solar_rocks.py` 重新製作火衛一、火衛二和碎石。

## 本機檢查

1. 執行 `node scripts/skyline_drive_test.mjs` 和 `node scripts/skyline_arena_test.mjs`。
2. 重新產出離線版後，使用含 Chrome 與 Playwright Core 的環境執行 `node scripts/solar_race_test.mjs`。若套件在專案外，可將環境變數 `PLAYWRIGHT_CORE` 設為套件入口的 file URL。測試以可控制的時鐘跑過十站，檢查橫直向、拒絕感測權限、轉向暫停、觸控與鍵盤、撞擊、錯題及重玩，不以此測量 FPS。
3. 實時測試須使用瀏覽器正常時鐘，點速度表查看每兩秒的 FPS。以真實裝置檢查橫向兩種握法及直向校準，手機瀏覽器感測權限需在支援的安全環境請求。

## 2026-12-30 本機驗證

- Windows 桌機無頭 Chrome，1180 × 820、裝置像素比 2，正常時鐘跑完約 102 秒。10/10、最高 250c，取樣 4,931 次畫面更新，平均 48.4 FPS。路標與題目碰撞、路標越出左右邊界的取樣數均為零。渲染寬度從 1644 降至 974，再恢復至 1644。
- 390 × 844 與 844 × 390 各跑十題，刻意答錯一次、撞擊一次，兩次都得到 9/10。驗證拒絕權限、旋轉暫停、重新選方向、重玩、離線不發送網路請求。另用合成感測訊號分別測試螢幕角度 0°、90°、270° 的換道。
- 連跑三局，逐局結束時各保有 18 個 WebGL 紋理與 132 個緩衝區，數量未逐局增加。這是瀏覽器層級的物件計數，並非裝置顯示記憶體用量。
- 尚未量測實體平板、手機與 Safari 感測器表現。
