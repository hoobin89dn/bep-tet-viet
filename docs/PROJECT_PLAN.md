# Kế Hoạch Dự Án: Bếp Tết Việt

> **Vai trò:** Project Leader (tổ chức, kiến trúc, lên ý tưởng, điều phối Muse & kiểm định chất lượng)  
> **Phối hợp:** Muse (`muse.ai` trên máy Mac — nghiên cứu dữ liệu công thức & viết code theo chỉ đạo) + AI Image Generator (hình ảnh món ăn chuẩn editorial 100%)

---

## 1. Tầm Nhìn & Trải Nghiệm Cốt Lõi

**Bếp Tết Việt** là website hướng dẫn nấu ăn ngày Tết Việt Nam theo phong cách **ấm cúng, sang trọng, trực quan và tối ưu thao tác trong bếp**.

- **Ngôn ngữ thiết kế:** Tông màu Tết hiện đại, thanh lịch (không lòe loẹt)
  - Nền kem ấm: `#FAF6EE`
  - Đỏ son sơn mài (nhấn): `#A6261E`
  - Vàng đồng truyền thống: `#C99A3B`
  - Xanh lá dong: `#2F5A3E`
  - Mực than (chữ chính): `#1F1B18`
- **Typography:**
  - Tiêu đề: `Cormorant Garamond` / `Playfair Display` (hỗ trợ đầy đủ dấu tiếng Việt)
  - Nội dung & UI: `Be Vietnam Pro`

---

## 2. Kiến Trúc Kỹ Thuật (Đơn Giản, Siêu Nhanh, Tối Ưu)

- **Stack:** Vite + React + TypeScript (hoặc HTML/CSS/JS thuần tối ưu nếu muốn triển khai tức thì — sẽ chốt sau khi kiểm tra môi trường Muse)
- **Lưu trữ client-side:** `localStorage` cho:
  - Món ăn yêu thích (Bookmarks)
  - Tiến độ tick nguyên liệu & bước nấu
  - Danh sách đi chợ (Shopping List)
- **Không cần backend** → mở phát chạy ngay, tải siêu nhanh, responsive hoàn hảo trên cả điện thoại (khi cầm trong bếp) lẫn máy tính.

---

## 3. Bộ Sưu Tập 9 Món Tết Ba Miền (Giai Đoạn 1)

| # | Món ăn | Vùng miền | Nhóm | Hình ảnh AI |
|---|--------|-----------|------|-------------|
| 1 | Bánh Chưng | Miền Bắc | Bánh Tết | `banh-chung.png` |
| 2 | Thịt Đông | Miền Bắc | Món chính | `thit-dong.png` |
| 3 | Canh Măng Móng Giò | Miền Bắc | Canh | `canh-mang-mong-gio.png` |
| 4 | Bánh Tét | Miền Trung | Bánh Tết | `banh-tet.png` |
| 5 | Thịt Ngâm Mắm | Miền Trung | Món chính | `thit-ngam-mam.png` |
| 6 | Dưa Món | Miền Trung | Món ăn kèm | `dua-mon.png` |
| 7 | Thịt Kho Tàu (Hột Vịt) | Miền Nam | Món chính | `thit-kho-tau.png` |
| 8 | Canh Khổ Qua Nhồi Thịt | Miền Nam | Canh | `canh-kho-qua.png` |
| 9 | Củ Kiệu Tôm Khô | Miền Nam | Món ăn kèm | `cu-kieu-tom-kho.png` |

---

## 4. Tính Năng Trọng Tâm (Trực Quan & Tối Ưu)

1. **Trang chủ Editorial**: Hero banner Tết sang trọng, thanh tìm kiếm tức thì, bộ lọc theo **Vùng miền** (`Tất cả`, `Miền Bắc`, `Miền Trung`, `Miền Nam`) và **Loại món**.
2. **Thẻ món ăn (Recipe Cards)**: Ảnh AI sắc nét, thời gian nấu, độ khó, nút lưu yêu thích.
3. **Trang Chi Tiết / Chế Độ Vào Bếp (Cooking Mode)**:
   - **Tự động quy đổi khẩu phần** (2 / 4 / 6 / 8 người) → số lượng nguyên liệu nhảy theo thời gian thực.
   - **Checklist nguyên liệu** + nút *"Thêm tất cả vào giỏ đi chợ"*.
   - **Hướng dẫn từng bước trực quan** có thanh tiến độ, nút đánh dấu hoàn thành từng bước.
   - **Đồng hồ đếm ngược tích hợp** ngay trong từng bước có thời gian nấu (luộc, hầm, kho...).
   - **Bí quyết chuẩn vị** (mẹo chọn nguyên liệu, bảo quản ngày Tết).
4. **Gợi ý Mâm Cỗ Tết 3 Miền**: Xem trọn bộ mâm cỗ Bắc – Trung – Nam và gom toàn bộ nguyên liệu vào **Danh sách đi chợ**.
5. **Ngăn kéo Danh sách đi chợ (Shopping List Drawer)**: Tick chọn đồ đã mua, xóa nhanh, nhóm theo món.

---

## 5. Phân Công Nhiệm Vụ (Project Leader → Team)

| Đơn vị | Nhiệm vụ |
|--------|----------|
| **Project Leader (Antigravity)** | Lập kế hoạch, thiết kế kiến trúc, chia task cho Muse, tạo hình ảnh AI (Hero + 9 món ăn + Mâm cỗ), kiểm duyệt chất lượng & tích hợp hoàn chỉnh |
| **Muse (`muse.ai`)** | Nghiên cứu & chuẩn hóa dữ liệu công thức 9 món Tết Việt (nguyên liệu, định lượng, các bước, mẹo nấu, thời gian) + viết code module dữ liệu / UI theo đặc tả |
| **Image Generator (Nano Banana)** | Sinh bộ ảnh ẩm thực AI chuẩn editorial photography độ phân giải cao, ánh sáng ấm, không chữ |
| **Browser Subagent** | Kiểm tra giao diện trực tiếp, responsive mobile/desktop, test tương tác (lọc, quy đổi khẩu phần, timer, shopping list) |

---

## 6. Tiêu Chí Nghiệm Thu

- [ ] Kết nối thành công với Muse đã đăng nhập trên Mac và giao việc lấy dữ liệu/code.
- [ ] Đủ 9 món ăn Tết 3 miền với công thức chi tiết, chuẩn xác, có mẹo nấu thực tế.
- [ ] Đủ hình ảnh AI sắc nét, đồng nhất phong cách nhiếp ảnh ẩm thực ấm cúng (Hero + 9 món ăn).
- [ ] Chạy mượt trên trình duyệt, không lỗi console, không vỡ layout trên cả Desktop & Mobile.
- [ ] Các tính năng tương tác hoạt động thật: tìm kiếm, lọc vùng miền/loại món, quy đổi khẩu phần, checklist, timer đếm ngược, bookmark và giỏ đi chợ.
