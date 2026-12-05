# BM SOLAR trên Plesk Linux x86_64

Gói gồm Next.js standalone cho Node.js 22, API Go Linux và mẫu cấu hình. Gói không chứa database, thư viện media, log hoặc thông tin xác thực. Cài Node.js Toolkit và chuẩn bị quyền SSH quản trị để chạy API qua systemd.

1. Giải nén phần `frontend` vào thư mục ứng dụng Node.js của subscription. Trong Plesk chọn Node.js 22, Production, Application Root là thư mục đó, Document Root là thư mục con `public`, Application Startup File là `app.cjs`. Đặt biến `BMSOLAR_BACKEND_URL=http://127.0.0.1:3007`. Gói đã có dependency runtime.
2. Đặt thư mục `backend` ngoài Document Root. Đặt database đã được duyệt và thư mục lưu trữ mà user subscription có quyền ghi. Backend production không tự tạo tài khoản hoặc nội dung demo. Nếu chuyển dữ liệu local, hãy loại bỏ tài khoản mẫu và đổi mật khẩu quản trị trước khi mở website ra Internet. Bản dịch đã tạo nằm trong dữ liệu CMS và cần được chuyển cùng database.
3. Dùng `backend.env.example` tạo file môi trường riêng, thay domain, đường dẫn, biến R2 và hai JWT secret riêng biệt. Mẫu systemd dùng API loopback. Go đọc BMSOLAR_BIND_ADDRESS và PORT từ môi trường. Nếu đổi PORT, cập nhật BMSOLAR_BACKEND_URL trên Plesk cùng cổng. Trình duyệt gọi /api/v1 trên domain Next.js, rồi Next.js chuyển tiếp tới Go qua loopback.
4. Thay các placeholder trong `bmsolar.service`, cài vào systemd, chạy `systemctl daemon-reload` và `systemctl enable --now bmsolar`. Kiểm tra `curl -f http://127.0.0.1:3007/health/ready`, khởi động ứng dụng Node.js từ Plesk và thử đăng nhập, tải ảnh, đổi ngôn ngữ và xem sitemap.
5. Sao lưu database trước khi nâng cấp. Giữ bản build trước và snapshot database tương ứng để rollback.

Trong Plesk Node.js, nhập các biến runtime từ frontend.env.example rồi khởi động lại riêng ứng dụng Solar. Nhập NODE_OPTIONS không kèm dấu ngoặc kép. UV_THREADPOOL_SIZE và NODE_OPTIONS điều chỉnh tài nguyên của từng tiến trình. Với LiteSpeed lsnode, yêu cầu hosting xác nhận giới hạn 1 worker cho Node.js App Server Context của solar.bizmallgroup.com và kiểm tra số worker sau khi restart. Cấu hình theo ứng dụng để tránh ảnh hưởng BizMall. Khi dùng webhook, lưu CMS_REVALIDATE_SECRET mới trong Secrets của Plesk.

Backend tự chạy migration schema khi khởi động. Với MariaDB, tạo database riêng cho BM SOLAR trên Plesk trước và cấp quyền tạo, cập nhật bảng cho tài khoản trong DB_USER. Khi dùng các biến DB_*, bỏ dòng DATABASE_URL cũ vì biến này được ưu tiên nếu có giá trị. Đặt DB_PASSWORD trong dấu nháy đơn nếu mật khẩu có ký tự đặc biệt. Sao lưu trước khi chạy trên database đang có dữ liệu. Nếu chuyển từ SQLite sang MariaDB, cần nhập dữ liệu CMS riêng. Migration schema không sao chép dữ liệu giữa hai database.

### Khởi tạo trang chủ CMS

Để bổ sung **Giá Lắp Trọn Gói** và **Giá Thiết Bị** vào database đã có nội dung, dừng Go rồi chạy `bash start-backend.sh seed-pricing`. Khởi động lại Go sau khi seed hoàn tất. Seed bổ sung danh mục còn thiếu và nâng cấp các liên kết còn theo bản seed cũ. Các bản sửa nội dung và thứ tự menu tùy chỉnh được giữ lại. Sửa các nhóm và giá hiển thị trong **Admin → Menu đầu trang**. Sửa phần nội dung trang trong **Admin → Ảnh & nội dung**.

Với database Solar mới, dừng backend rồi chạy `bash start-backend.sh bootstrap`. Nhập email và mật khẩu quản trị khi Terminal hỏi. Lệnh tạo tài khoản quản trị đầu tiên cùng dữ liệu CMS nền. Kiểm tra nội dung mẫu trước khi công bố website. Sau đó chạy `bash start-backend.sh start`.

Nếu API trả `Page not found` cho `/api/v1/public/pages/home`, kiểm tra `.env` đang trỏ đến database Solar rồi chạy `bash start-backend.sh stop`, `bash start-backend.sh seed-home` và `bash start-backend.sh start`. Lệnh seed tạo trang chủ tiếng Việt đã xuất bản nếu chưa có. Trang đã tồn tại được giữ nguyên.

### Chạy backend trong Terminal Plesk

Giải nén Backend ZIP vào thư mục riêng ngoài Document Root và mở Terminal tại đó. Tạo .env ở lần cấu hình đầu tiên rồi điền thông tin production theo mẫu.

```bash
cp -n backend.env.example .env
chmod 600 .env
nano .env
bash start-backend.sh
```

Script cấp quyền thực thi cho binary, chạy nền bằng `nohup` và ghi stdout/stderr vào `backend.log`. Xem trạng thái bằng `bash start-backend.sh status`, xem log trực tiếp bằng `bash start-backend.sh logs`, và dừng bằng `bash start-backend.sh stop`. Ctrl+C thoát chế độ xem log. Kiểm tra API bằng `curl -fsS http://127.0.0.1:3007/health/ready` (dùng PORT trong .env nếu đã đổi). Dùng systemd theo bước 4 nếu cần tự khởi động sau reboot.

Build lại trên Linux hoặc WSL2 với Node.js 22, npm và Go theo go.mod. Script tự tạo thư mục `artifact/` ở gốc dự án và xuất hai ZIP frontend, backend cùng các tệp kiểm tra SHA-256 tương ứng.

```bash
BMSOLAR_SITE_URL=https://solar.bizmallgroup.com BMSOLAR_SMOKE_DB=/absolute/path/to/snapshot.db bash scripts/build-plesk.sh
```

Frontend ZIP chứa Next.js standalone, static chunks và các asset `public/` được Git quản lý. Mặc định Next.js phục vụ ảnh gốc và bỏ thư viện Sharp khỏi gói. Đặt `NEXT_IMAGE_UNOPTIMIZED=false` lúc build nếu cần bật bộ tối ưu ảnh. Backend ZIP chứa binary Linux, script chạy qua Terminal, mẫu systemd và mẫu biến môi trường. Script dùng bản sao SQLite để kiểm thử trước khi xuất ZIP. Khi upload, chọn hai ZIP và các tệp SHA-256 tương ứng trong `artifact/`.

[Tài liệu Plesk Node.js](https://docs.plesk.com/en-US/obsidian/administrator-guide/website-management/nodejs-support.76652/)
