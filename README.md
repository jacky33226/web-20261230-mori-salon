# MORI Hair Atelier · 美髮預約

[線上預約](https://jacky33226.github.io/web-20261230-mori-salon/) · [我的預約](https://jacky33226.github.io/web-20261230-mori-salon/#visits) · [排班管理](https://jacky33226.github.io/web-20261230-mori-salon/#calendar)

1. 選一位設計師及一種或多種服務，查看總時間及預估價格。各設計師有固定週休與不同班次。以台北時間計算，從今天起開放 42 天，每半小時一個起始時間，須至少提前 30 分鐘。
2. 選擇時段並填寫虛構暱稱。以設計師、訪客暱稱和實際時段檢查衝突。每次儲存會在同一筆 IndexedDB 交易中再次比對，避免兩個分頁同時搶到同一空檔。
3. 預約開始前可改期、變更服務及設計師或取消。改期完成才釋放舊時段。可下載 .ics 匯入行事曆。檔案不含暱稱和備註，行事曆不會自動同步後續異動。
4. 切到排班管理，查看每日各設計師的行程，修改上班時間、設為休假或恢復預設。排班變更需保留當日有效預約的服務時間。

這是虛構門店的單機示範。請勿填寫真實個資。無身分驗證、跨裝置同步、真實訂位、寄信或收費。預約與班表保存在同一瀏覽器的 IndexedDB，清除網站資料後會移除。支援繁體中文、英文與日文，使用者文字保持原樣。

## 選題

2026-12-30 查閱 Upwork 的[電商](https://www.upwork.com/freelance-jobs/e-commerce/) 3,333 件、[CRM](https://www.upwork.com/freelance-jobs/crm/) 1,290 件和[庫存管理](https://www.upwork.com/freelance-jobs/inventory-management/) 188 件分類樣本。類別會重疊，也有非網站工作，這些數字無法代表全球需求排名或每日新案數。本日依指定清單加做此題。

[髮廊線上預約設定案](https://www.freelancer.com/projects/odoo/Urgent-Odoo-Salon-Booking-Setup)與 [12 月 13 日造型師網站案](https://www.upwork.com/freelance-jobs/apply/Build-website-with-booking-options-for-Personal-stylist_~022132131107005724305/)提供服務清單及預約動線的參考。這裡進一步將服務總長度、個人班次及衝突管理連動。

## 開發與測試

靜態網站直接由主目錄部署。以 Node.js 20+、Chrome 及 Python 3 驗證。在專案目錄執行下列指令，另開終端機跑測試。

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

```sh
npm install --no-save --ignore-scripts --package-lock=false playwright-core@1.66.1 axe-core@4.14.1
node tests/flow.cjs http://127.0.0.1:8080/
node tests/flow.cjs https://jacky33226.github.io/web-20261230-mori-salon/
```

[流程測試](tests/flow.cjs) 使用新的 Chrome 環境，檢查繁中、英文、日文，320、390、768、1024、1440 像素版面，抽測 axe、重整與跨分頁。尚未驗證 Safari、實體觸控設備和螢幕閱讀器。圖示來自 [Lucide 0.468.0](assets/LUCIDE-LICENSE.txt)。

另測兩頁同時預約、排班衝突、改期、重複取消、.ics 時間、跨語言偏好和儲存初始化失敗後重試。尚未實測各家行事曆軟體。店景和虛構設計師使用 ImageGen 製作，見[圖片提示詞](image-prompts.md)。

### 跨分頁更新

完成視窗會顯示另一分頁改期後的最新資料。取消或預約開始後自動關閉該視窗。下載行事曆前再次核對預約狀態與版本。測試包含改期後的時間、版本序號、跨頁取消及時間到期。
