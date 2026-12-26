# 驗證清單

## 本次打包已驗（2026-12-26，Muse）

- [x] JS 語法：抽出 `index.html` 內嵌 script，`node --check` 通過
- [x] 無預覽殘留：全文搜尋「預覽／preview／introPick／sim-phone／sim-ipad／fiDevicePick／fiSimTag」皆 0；網址參數 `?intro=`／`?champion=`／`?dice=`／`?defeat=` 入口已移除，帶參數開啟也只是正常大廳
- [x] 大廳只剩三張模式卡（1P／世界盃／1 vs 1）＋年級／冊次／開始鈕，無預覽鈕
- [x] 正式流程函式保留：`showFinalIntro`、`showChampionAward`、`showDefeat`、`showDiceRoll`、`cupMatchDone`、`startCupMatch`
- [x] Bridge 訊息齊：`WUTAI_GAME_READY`／`WUTAI_INIT`／`WUTAI_QUESTIONS`／`WUTAI_REQUEST_QUESTIONS`／`WUTAI_GAME_COMPLETE`（含 `durationSec`＋`elapsedSeconds`＋`wrongItems`）／`WUTAI_EXIT_GAME`
- [x] 資產完整：588 檔與試玩版 prototype `assets/` 逐檔相同（diff 無差異）；字面引用 34 個資產全存在；16 國進攻／防守／守門員（主備色）影格齊；決賽列隊圖 8 張＋捧盃圖在；BGM 5 首在
- [x] 骰面分配跑鞋 4／手套 4／加油團 3／星星 1
- [x] 本機 http 伺服器實測：`index.html`、列隊圖、BGM 皆 200
- [x] 靜態檢查共 41 項全 PASS

## 部署後 Antigravity 複驗（上線前逐項打勾）

- [ ] iframe 載入 `/games/soccer/index.html` 無 404（開 DevTools Network 看 assets）
- [ ] 外殼收到 `WUTAI_GAME_READY`，送 `WUTAI_INIT`（nickname／book／gradeYear）後大廳顯示暱稱、年級正確
- [ ] 題庫：遊戲送 `WUTAI_REQUEST_QUESTIONS` 後外殼回 `WUTAI_QUESTIONS`，題目照年級題型出現；切年級會重新請求
- [ ] 結算：任一模式打完收到 `WUTAI_GAME_COMPLETE`，`score`／`elapsedSeconds` 入排行榜，同分秒數少排前
- [ ] 回大廳收到 `WUTAI_EXIT_GAME`
- [ ] 橫向 iPad 實機：大廳一頁不捲動、答題區與動作區不重疊、觸控射門／防守橫移／守門點選正常
- [ ] Safari 聲音：BGM 五情境切換、聽音題發音 ducking、歡呼與骰子碰撞音效
- [ ] 世界盃打到八強獲勝擲骰、四強獲勝擲骰、決賽 intro 完整播完進比賽、奪冠頒獎與落敗結算各看一次（無預覽捷徑，需實際打到；可用 `?fast=1` 加速驗收，正式入口不帶參數）
- [ ] 手機直向／橫向各看一次：文字不重疊不裁切、籤表對齊、決賽字卡右半邊毛玻璃三字隊名不切

## 未驗／已知限制（明說）

- 真實橫向 iPad 觸控手感、Safari 聲音與 TTS、傾斜感測器授權實機，尚未完整實機驗證（Mark 手機 Chrome 試玩修訂中）
- 決賽電腦 BGM 為 Metalcore 試聽版，Mark 尚未定案是否採用
- 16 國守門員底臉同一張（換色調分國）；1 vs 1 進攻背影為台灣紅衣、異機連線未做
- 比賽中按回大廳無確認提示、不存當場進度（世界盃只存已完成輪次）
- 正式題庫與排行榜待外殼接 Bridge；未接時遊戲用內建假題庫保底、無排行榜
