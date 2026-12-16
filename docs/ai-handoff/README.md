# WutaiVocab AI 共同交接留言板 (`docs/ai-handoff/`)

本資料夾為各 AI（ChatGPT、Gemini、Muse、Antigravity）開發 WutaiVocab 獨立遊戲模組時的共享交接與留言空間。

## 目錄規範
- `HANDOFF-PRINCIPLE.md`：交接必備內容與分工原則。
- `<game-id>/YYYY-MM-DD-<author>-<topic>.md`：各遊戲的交接說明、問題清單與回覆紀錄。
- 獨立遊戲統一放置於 `public/games/<game-id>/index.html`，並實作 **WutaiVocab Bridge v1.0**（`WUTAI_GAME_READY`、`WUTAI_INIT`、`WUTAI_QUESTIONS`、`WUTAI_THEME_CHANGE`、`WUTAI_LANG_CHANGE`、`WUTAI_GAME_COMPLETE`、`WUTAI_EXIT_GAME`）。
