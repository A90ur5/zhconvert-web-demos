# 第三方繁化姬網頁：樣式示範

八種樣式的靜態示範，不需要建置。入口是 `index.html`，每個子目錄是一種樣式。

- `shared/data.js`：繁化姬 API 的真實回應快照（五份自撰範例 × 十種轉換模式，以及 `/service-info`）
- `shared/core.js`：各樣式共用的業務邏輯：設定、請求參數、差異比較、字幕解析，行為比照現有官網
- `tools/capture.py`、`tools/build-data.mjs`：重新擷取快照並計算差異
- `tools/subset.py`：依頁面實際用到的字產生字型子集，改過文字後要重跑

本機預覽：`python3 -m http.server`，再打開 <http://localhost:8000/>。

## 正式版需要伺服器

繁化姬 API 只對自家網站與本機來源回傳 `Access-Control-Allow-Origin`（2026-12-27 實測），其他網域的瀏覽器讀不到回應，所以正式版要有一個後端轉送請求。

## 聲明

本程式使用了[繁化姬](https://zhconvert.org)的 API 服務，繁化姬商用必須付費。這是第三方介面，與繁化姬官方無關。

字型均按 SIL Open Font License 1.1 授權，各 `fonts/` 目錄裡是子集檔案，授權全文見 `licenses/`。`1-cyberpunk/img` 與 `2-esports/img` 的場景圖是以 Blender 為本示範原創製作，沒有使用任何遊戲或廠商的素材。
