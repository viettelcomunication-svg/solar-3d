# Solar Studio ☀️

Ứng dụng web tiếng Việt để mô phỏng bố trí tấm pin năng lượng mặt trời trên một hoặc nhiều mặt mái, với sơ đồ 2D và phối cảnh 3D.

## Chạy ứng dụng

Không cần cài đặt thư viện hay build. Mở `index.html` bằng trình duyệt hiện đại, hoặc chạy máy chủ tĩnh tại thư mục dự án:

```bash
python3 -m http.server 8000
```

Sau đó truy cập http://localhost:8000.

## Tính năng

- Nhập chiều rộng, chiều dài, độ nghiêng và chiều cao riêng cho từng mặt mái; thêm hoặc xóa mặt mái.
- Cấu hình chiều rộng, chiều dài và số lượng pin mong muốn.
- Tự động thử hai hướng xếp pin, lấp đầy các vị trí phù hợp trên mái.
- Xem mặt bằng 2D hoặc phối cảnh 3D; kéo nền ở chế độ 3D để xoay góc nhìn.
- Kéo từng tấm pin ở chế độ 2D, thêm/xóa pin và tránh đặt chồng pin khi di chuyển.
- Xem diện tích mái, diện tích pin, số lượng đã bố trí và công suất tham khảo.
- Lưu cấu hình tự động trong localStorage của trình duyệt.

## Ghi chú

Đây là công cụ mô phỏng sơ bộ để lập phương án bố trí. Công suất ước tính dùng mật độ tham khảo 210 W/m²; không thay thế khảo sát kết cấu, quy chuẩn an toàn, thiết kế điện hoặc tư vấn lắp đặt chuyên môn. Mô hình 3D là phối cảnh minh họa, không phải bản vẽ thi công.
