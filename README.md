# The Royal Butt Polishing Ceremony 2027

英式復古風格的互動網頁小遊戲。純 HTML / CSS / JavaScript，沒有框架、伺服器或資料庫。

## 玩法
依序完成五關：沖洗（6 個區域全部乾淨）→ 泡泡（90%）→ 刮除（左右刮，95%）→ 上蠟（90%）→ 拋光（左右來回摩擦至 100%），即可解鎖新年賀卡。

## 本機遊玩
解壓縮後，用瀏覽器直接打開 `index.html`。

## 部署到 GitHub Pages
1. 登入 GitHub，按右上角 **+** → **New repository**，名稱例如 `royal-butt-polish-2027`，選 **Public**。
2. 在新 repository 頁面按 **uploading an existing file**（或 **Add file → Upload files**）。
3. 把解壓縮後資料夾**裡面的內容**（`index.html`、`style.css`、`script.js`、`assets`、`README.md`）拖進去，按 **Commit changes**。`index.html` 必須在最外層。建議用電腦操作，資料夾結構才會保留。
4. 到 **Settings → Pages**，Source 選 **Deploy from a branch**，Branch 選 `main` 與 `/ (root)`，按 **Save**。
5. 等一兩分鐘，網址是 `https://你的帳號.github.io/royal-butt-polish-2027/`。

注意：免費帳號的 Pages 需要公開 repository，網站與賀卡文字（在 `index.html` 內）任何人都看得到。

## 聲音
- 音樂與音效為原創，由 Web Audio API 即時合成，沒有音檔與版權素材。
- 拋光完成後會先出現通知，最後的祝福賀卡完全靜音（管家旁白只以文字呈現）。
- 手機聽不到聲音時：調高媒體音量、關閉靜音模式，再點一下畫面。

## 字體授權
Playfair Display 與 Lato 以 SIL Open Font License 隨附，授權檔在 `assets/fonts/`。
