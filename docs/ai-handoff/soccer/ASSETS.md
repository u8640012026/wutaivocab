# 資產清單與授權

`public/games/soccer/assets/` 共 **588 檔、約 37MB**，全部為獨立檔案，`index.html` 以相對路徑 `assets/...` 引用（含程式動態組檔名，如 `assets/<國碼>_a1.webp`），部署時目錄結構與檔名不可更動。

## 分類

- 16 國比賽影格：每國進攻 a1–a6＋防守 d1–d6＋守門員 6 格×主備色（優先七國另加決賽列隊圖共 25 檔／國，其餘 24 檔／國）；台灣 tpe 12 檔＋主角 player 12 檔（含鏡射）
- 決賽列隊圖 8 張：`taiwan/esp/fra/eng/bra/arg/ger/ita_final_lineup.webp`（2048×1536，Gemini 半寫實水彩，號碼與國旗貼片生圖一次畫入，無品牌 logo／足協隊徽）
- 捧盃圖：`taiwan_champion_trophy.webp`（自創山形盃，不仿大力神盃）
- 列隊臉髮型變體：`lineup_*` 104 檔
- 背景：`stadium_bg(_night)`、`shot_goal_bg(_night)(_s1/_s2)` 三階日夜、`defense_bg(_night)`、`gk_bg(_night)`、`attack_grass(_night)`、`goal_frame.webp` 水彩門框、`ball.webp`、`cheer_crowd.webp` 部落加油團
- 事件／防守／守門影格：`event_*`、`defender_*`、`cpu_*`、`pdef_*`、`gk_*`、`gkb_*`、`tm_*`、`teammate_*`
- BGM 5 首（見下）

人物影格為全身關鍵影格（不拆部件），洋紅底去背＋despill，透明區 RGB 清零；球衣換色以改色調保留水彩層次，不平塗。國旗與道具圖示（釘鞋／手套／大聲公／星星）為程式 SVG 繪製，在 `index.html` 內，無外部字型。

## BGM（160kbps、loop 剪接、ducking 已接）

| 檔案 | 情境 | 來源 | 授權 |
|---|---|---|---|
| `bgm-lobby.mp3` | 大廳 | Otomusu「運動會最後接力」https://otomusu.com/en/music/%e9%81%8b%e5%8b%95%e4%bc%9a%e3%83%a9%e3%82%b9%e3%83%aa%e3%83%ac%e3%83%bc/ | 免費、商用 OK、可剪輯、標示可選 |
| `bgm-attack.mp3` | 我方進攻 | Pixabay「Rock Sports Background」https://pixabay.com/music/rock-sports-background-606275/ | Pixabay Content License |
| `bgm-cpu.mp3` | 電腦進攻 | Pixabay「Sports Football Soccer Music」https://pixabay.com/music/percussion-sports-football-soccer-music-499975/ | Pixabay Content License |
| `bgm-final.mp3` | 決賽我方＋決賽 intro | Pixabay「Sport Dubstep」https://pixabay.com/music/upbeat-sport-dubstep-277111/ | Pixabay Content License |
| `bgm-final-cpu.mp3` | 決賽電腦進攻 | Pixabay「Sports Energetic Metalcore」https://pixabay.com/music/metal-sports-sports-energetic-metalcore-521530/ | Pixabay Content License、無 Content ID 盾牌；**試聽版未定案**，Mark 試聽後可能換回舊混音版，換檔只需覆蓋同名檔案 |
| `bgm-victory.mp3` | 勝利頒獎（世界盃奪冠／1P 進攻大成功） | Otomusu「凱旋パレードのファンファーレ / Victory Parade Fanfare」https://otomusu.com/en/music/%e5%87%b1%e6%97%8b%e3%83%91%e3%83%ac%e3%83%bc%e3%83%89%e3%81%ae%e3%83%95%e3%82%a1%e3%83%b3%e3%83%95%e3%82%a1%e3%83%bc%e3%83%ac/ | 免費、商用 OK、可剪輯、標示可選（自 `8.0s` 第 9 秒起裁切、-16 LUFS、160kbps） |

剪接參數：去頭尾空白、loudnorm 約 -16 LUFS（決賽電腦約 -18.5）、頭尾淡入淡出 loop 接點。聽音題發音時 BGM ducking 壓低。

## 導覽配音（足球小王子）

- `voice_guide_1.mp3` ～ `voice_guide_7.mp3`：Microsoft Neural 青年男聲（`zh-CN-YunxiNeural`），24kHz 48kbps Mono MP3（共約 297 KB），搭配 BGM ducking 與 Web Speech 男聲優先備援。

## 音效（WebAudio 自合成，無音檔）

全部在 `index.html` 的 `SFX`／`diceSound` 內以振盪器＋噪聲合成：哨聲、踢球、答對／答錯、破門歡呼（人群聲，無三連音）、撲救、抄截、骰子碰撞滾動（高頻喀噠＋骰身共鳴＋回彈 rattling，碰撞加低頻悶響，音高每次微隨機）。要調音色直接改合成參數，不需外部檔案。
