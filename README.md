# Bếp Việt

Website hướng dẫn nấu ăn Việt Nam từ bữa cơm hàng ngày, món ngon cuối tuần đến mâm cỗ Tết ba miền **Bắc – Trung – Nam** với giao diện editorial ấm cúng, trực quan và tối ưu thao tác trên cả máy tính lẫn điện thoại.

## Tính năng nổi bật

- **59 công thức chuẩn vị Việt Nam:** Món nước (Phở, Bún chả, Bún bò Huế, Mì Quảng, Hủ tiếu...), Món chính cơm nhà (Cá kho tộ, Sườn xào chua ngọt, Gà kho gừng, Bò kho...), Canh & Rau/Gỏi, Bánh & Ăn vặt, Chè & Tráng miệng và **9 món Tết truyền thống**.
- **10 hình ảnh ẩm thực AI chuẩn editorial:** Hero banner + 9 ảnh món ăn đồng bộ ánh sáng tự nhiên, gốm thủ công và hoa đào/hoa mai theo vùng miền.
- **Chế độ vào bếp (Cooking Mode):**
  - Quy đổi khẩu phần động (`2 / 4 / 6 / 8 / 12` người) — tự động nhân định lượng nguyên liệu.
  - Checklist nguyên liệu theo nhóm & thanh tiến độ hoàn thành từng bước (lưu trong `localStorage`).
  - **Đồng hồ đếm ngược nổi** tích hợp ngay trong từng bước có thời gian nấu kèm chuông báo Web Audio API.
  - Bí quyết chuẩn vị, cách bảo quản và gợi ý món ăn kèm.
- **Gợi ý Mâm Cỗ Tết Ba Miền:** Lịch chuẩn bị trước Tết + thêm cả mâm vào **Danh sách đi chợ** chỉ với 1 lần bấm.
- **Tìm kiếm & Bộ lọc thông minh:** Tìm theo tên món hoặc nguyên liệu, lọc theo vùng miền / loại món / độ khó / thời gian nấu.

## Cấu trúc dự án

```text
bep-tet-viet/
├── index.html
├── vercel.json
├── public/images/          # 10 ảnh ẩm thực AI (Hero + 9 món Tết)
├── src/
│   ├── styles.css          # Thiết kế tông màu Tết thanh lịch
│   ├── app.js              # Logic giao diện & tương tác
│   ├── cook-utils.js       # Module tiện ích (quy đổi, định dạng, gộp giỏ, chuông báo)
│   └── data/
│       ├── recipes.json    # Dữ liệu chuẩn hóa 9 món Tết & 3 mâm cỗ
│       └── recipes.js      # Wrapper chạy được trên cả file:// và http(s)://
└── docs/
    └── PROJECT_PLAN.md     # Kế hoạch & phân công dự án
```

## Chạy cục bộ

Không cần cài đặt thư viện hay bước build:

```bash
python3 -m http.server 8765
```

Sau đó mở `http://localhost:8765` trên trình duyệt.

## Triển khai

- Website tĩnh thuần HTML5 / CSS3 / JavaScript ES6, có thể deploy trực tiếp lên **Vercel**, **GitHub Pages** hoặc **Netlify**.
