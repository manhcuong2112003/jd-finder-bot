# JD Finder Bot (Vibe Code & Back-End 10–15M)

Bot tự động tìm kiếm JD trên **TopCV, ITviec, LinkedIn, Facebook Groups** (qua Serper Search API), dùng **Gemini AI** lọc & phân loại vào **2 sheet** trên Google Sheets (`Vibe Code` và `BE`), trích xuất lương & email HR, tránh trùng lặp theo URL, và sẵn sàng deploy trên **Render**.

---

## 1. Chuẩn bị 3 API Key miễn phí

1. **Serper.dev (`SERPER_API_KEY`)**: Đăng ký tại https://serper.dev (có 2,500 lượt search miễn phí).
2. **Gemini API (`GEMINI_API_KEY`)**: Tạo key miễn phí tại https://aistudio.google.com/apikey.
3. **Google Service Account (`GOOGLE_SERVICE_ACCOUNT_JSON`)**:
   - Vào [Google Cloud Console](https://console.cloud.google.com/) → Tạo Project → Bật **Google Sheets API**.
   - Vào **IAM & Admin → Service Accounts** → Tạo Service Account → Tab **Keys → Add Key → Create new key (JSON)** để tải file `.json`.
   - Mở Google Sheet của bạn (`1asU-LF-xFniIGfjf5NuL8Jp7bwZK28bo9HGND-oOILY`) → Bấm **Share** → Dán `client_email` trong file JSON đó và cấp quyền **Editor**.

---

## 2. Chạy thử trên máy (Local)

```powershell
copy .env.example .env
# Điền SERPER_API_KEY, GEMINI_API_KEY, GOOGLE_SERVICE_ACCOUNT_JSON vào .env
npm install
npm run run-once
```

---

## 3. Deploy lên Render

1. Đẩy thư mục `jd-finder-bot` lên một repo GitHub (ví dụ `manhcuong2112003/jd-finder-bot`).
2. Vào [Render Dashboard](https://dashboard.render.com/) → **New + → Blueprint** (hoặc **Web Service**), chọn repo vừa tạo (đã có sẵn `render.yaml`).
3. Điền 4 biến môi trường còn lại (`SERPER_API_KEY`, `GEMINI_API_KEY`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `BOT_API_KEY`).
4. **Lưu ý gói Free của Render:** Render Free sẽ sleep nếu không có request trong 15 phút. Bạn có thể tạo một Cron Job miễn phí trên [cron-job.org](https://cron-job.org) gọi `POST https://<app-cua-ban>.onrender.com/run` (kèm header `x-bot-key`) mỗi 6 tiếng để vừa đánh thức bot vừa chạy tìm JD tự động.

---

## 4. API Endpoints

- `GET /health`: Kiểm tra trạng thái bot.
- `POST /run`: Kích hoạt tìm & ghi JD vào Google Sheet ngay lập tức.
- `POST /ingest`: Dán thủ công bài tuyển dụng từ group Facebook kín để bot phân loại & ghi vào Google Sheet:
  ```json
  {
    "title": "Tuyển Vibe Coder làm Automation / Web AI",
    "url": "https://www.facebook.com/groups/...",
    "snippet": "Lương 12-15M, remote, gửi CV về hr@company.com",
    "source": "Facebook"
  }
  ```
