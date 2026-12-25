# 歌リスト (uta-list)

個人卡拉OK歌單 PWA。記錄每首歌適合的 Key、在 JOYSOUND / DAM 各機種的收錄狀況，以及各評分方案的分數歷史。

- 前端：Vite + React + TypeScript，`vite-plugin-pwa` 產生可安裝的 PWA
- 後端：Supabase（Postgres + Auth + Row Level Security），沒有自己的伺服器
- 歌曲資料與封面：iTunes Search API（`country=JP`，免 API key）

## 功能

- 新增歌曲時從 Apple Music 搜尋（找不到時改用 MusicBrainz），自動帶入封面、歌手、專輯、年份、試聽、歌詞
- 從歌曲頁打開歌手或專輯的歌曲清單，一鍵加入
- 每首歌記錄適合的 Key、標籤、備註
- 新增歌曲時自動向 DAM、JOYSOUND 官網查詢各機種收錄狀況（有／無／未確認），也可以手動標記
- 依機種或品牌篩選；搜尋不分全形半形、大小寫、平假名片假名
- 分數依評分方案分組，顯示最高分與趨勢圖
- 介面支援中文與日文：第一次開啟時依瀏覽器語言決定，之後可在右上角或登入頁切換

## 部署（一次性設定）

### 1. 建立 Supabase 專案

1. 到 <https://supabase.com> 建立免費專案。
2. Dashboard → **SQL Editor**，依序貼上 `supabase/migrations/` 裡每個檔案的內容（`0001_init.sql`、`0002_grants.sql`…）並執行。
3. Dashboard → **Authentication → URL Configuration**，把 **Site URL** 設成前端網址（例如 `https://uta-list.pages.dev`）。驗證信與重設密碼信的連結會導回這裡。
4. Dashboard → **Authentication → Sign In / Providers**：
   - 開放朋友註冊：保持 **Allow new users to sign up** 與 **Confirm email** 開啟，大家在登入頁點「建立帳號」。
   - 只有自己用：關閉 **Allow new users to sign up**，改到 **Authentication → Users → Add user** 建立帳號（勾選 Auto Confirm）。
5. Dashboard → **Project Settings → API Keys**，記下 Project URL 與 publishable（或 legacy anon）key。

Supabase 內建的寄信服務每小時只能寄少量信件，幾個人使用沒問題。註冊的人變多時，到 **Authentication → Emails → SMTP Settings** 接上 Resend、Brevo 等服務。

anon key 本來就會出現在前端，可以公開。資料安全靠 RLS：每個人只讀寫得到自己的歌。

### 2. 部署前端到 Cloudflare Pages

1. 把這個 repo push 到 GitHub。
2. Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**，選這個 repo。
3. Build command 填 `npm run build`，Build output directory 填 `dist`。
4. Environment variables 加上 `VITE_SUPABASE_URL` 與 `VITE_SUPABASE_ANON_KEY`，Production 與 Preview 都要設。
   除了建置前端，`functions/api/karaoke.ts`（查詢 DAM／JOYSOUND 收錄機種）也用這兩個值確認呼叫的人已登入。
5. 部署完成後會拿到 `https://<專案名>.pages.dev`。

Vercel 或 Netlify 的設定方式相同。路由使用 hash（`/#/song/...`），不需要另外設定 SPA fallback。

### 3. 安裝到各裝置

- iOS：用 Safari 開網址 → 分享 → 加入主畫面
- Android：用 Chrome 開網址 → 選單 → 安裝應用程式
- 筆電：直接開網址，Chrome / Edge 網址列也可以安裝

## 新增機種或評分方案

機種與評分方案是共用參考資料，在 SQL Editor 新增：

```sql
insert into machines (brand, name, sort) values ('dam', 'LIVE DAM 新機種', 5);
insert into scoring_systems (brand, name, sort) values ('joysound', '新採点', 5);
```

`sort` 越小排越前面。

## 介面文字與翻譯

所有介面文字都在 `src/lib/i18n.ts`。新增文字時先加在 `zh`，再補上 `ja`，少了任何一條 `npm run build` 都會失敗。元件裡用 `msg.xxx` 讀取。

機種、評分方案與採點項目是官方的日文名稱，不翻譯。

## 本機開發

需要 Docker。

```sh
npm install
npx supabase start          # 起本機 Supabase，自動套用 migrations
cp .env.example .env.local  # 填入 start 輸出的 API_URL 與 PUBLISHABLE_KEY
npm run dev
```

要在本機測試收錄機種自動查詢（`/api/karaoke`），另開一個終端機：

```sh
cp .env.local .dev.vars     # wrangler 從這裡讀環境變數
npm run build && npm run dev:functions   # 在 8788 執行 Pages Functions，npm run dev 會把 /api 轉過去
```

本機測試帳號可以在 `npx supabase start` 印出的 Studio 建立，或呼叫 Auth admin API。

修改 schema 時，在 `supabase/migrations/` 新增一個檔案，再到正式專案的 SQL Editor 執行同一份 SQL（或用 `npx supabase db push`）。
