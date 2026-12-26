# Kỳ Đài

App cờ tướng tiếng Việt cho Android và web. Bản 0.2: đấu với máy 6 mức, hai người một máy, học luật. Chạy không cần mạng.

- `packages/rules`: luật cờ, dùng chung cho giao diện, máy đánh và server sau này
- `packages/engine`: máy đánh, chạy trong Web Worker
- `apps/web`: giao diện
- `apps/android`: vỏ Capacitor
- `ci`: các bài thử trên máy ảo và đối chiếu luật

Tên app, mã app và phiên bản khai báo ở `app.config.json`.

```
npm ci
npm test            # luật, máy đánh, bài học
npm run dev         # mở trên trình duyệt
npm run build && node --experimental-strip-types apps/web/e2e/play.mjs
```

Các lựa chọn kỹ thuật: [QUYET_DINH.md](QUYET_DINH.md). Cài app và khóa ký: [HUONG_DAN_CAI_DAT.md](HUONG_DAN_CAI_DAT.md).
