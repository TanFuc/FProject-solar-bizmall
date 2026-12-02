# Kế hoạch triển khai Trợ lý BM SOLAR

## 1. Mục tiêu và phạm vi

Trợ lý BM SOLAR là nút hướng dẫn trên website. Khi khách vào một trang hoặc chuyển trang, bong bóng cạnh nút chạy lời giới thiệu đã được admin xuất bản cho trang đó. Khi mở trợ lý, khách chọn câu hỏi có sẵn để xem câu trả lời và hành động liên quan.

Nội dung đến từ backend Go và được quản lý trong CMS hiện có. Phạm vi bản đầu gồm lời giới thiệu, FAQ cố định và nút hành động. Trợ lý không có ô nhập câu hỏi tự do, mô hình AI hay dịch vụ bên ngoài.

### Luồng mẫu

1. Khách vào `/gia-lap-tron-goi`. Bong bóng hiển thị “Bạn đang cân nhắc lắp điện mặt trời? Chọn một câu hỏi để xem hướng dẫn.”
2. Khách mở **Trợ lý BM SOLAR** và chọn **Làm sao để nhận báo giá?**.
3. Website hiển thị câu trả lời đã lưu cùng nút **Yêu cầu báo giá**. Nút mở form tư vấn hiện có. Khi đang xem sản phẩm, form nhận thêm tên và model nếu có.
4. Khách chuyển đến sản phẩm khác. Trợ lý dùng lời giới thiệu và FAQ của sản phẩm mới. Nếu sản phẩm chưa có cấu hình, website dùng cấu hình chung cho trang chi tiết sản phẩm hoặc mặc định toàn website.

## 2. Quy tắc chọn cấu hình

| Phạm vi | Cách admin chọn | Cách hệ thống áp dụng |
| --- | --- | --- |
| Mặc định toàn website | Chọn phạm vi **Toàn website** | Áp dụng cho các trang công khai chưa có cấu hình cụ thể. |
| Trang cụ thể | Chọn trang đã xuất bản hoặc nhập URL BM SOLAR / đường dẫn nội bộ | Khớp đường dẫn chính xác sau khi chuẩn hóa. Trang chủ `/` có cấu hình riêng. |
| Trang chi tiết sản phẩm | Chọn phạm vi **Tất cả trang chi tiết sản phẩm** | Áp dụng cho sản phẩm đã xuất bản chưa có cấu hình riêng. |
| Sản phẩm cụ thể | Tìm và chọn sản phẩm theo tên hoặc mã model | Lưu ID sản phẩm ổn định để cấu hình đi theo sản phẩm khi đổi slug. |

Ưu tiên từ cao xuống thấp là **sản phẩm cụ thể → đường dẫn cụ thể → tất cả trang chi tiết sản phẩm → toàn website**. Trên trang thường, hệ thống bỏ qua hai phạm vi sản phẩm.

- Chuẩn hóa URL cùng origin về đường dẫn nội bộ. Bỏ query string, fragment và dấu gạch chéo cuối, trừ đường dẫn gốc `/`. Ví dụ `/dia-diem?tinh=gia-lai` dùng cấu hình của `/dia-diem`.
- Đường dẫn được nhập thủ công khớp theo URL đã lưu. Đích sản phẩm được chọn từ danh sách đi theo ID. Với URL bí danh, dùng đường dẫn chính thức khi router hoặc catalog đã xác định được.
- Mỗi đích và ngôn ngữ chỉ có một cấu hình. Bản nháp chưa xuất bản không ảnh hưởng cấu hình công khai đang hoạt động.
- Bản xuất bản có tùy chọn **Tắt trợ lý tại đích này**. Bản ghi đó dừng việc tìm cấu hình mặc định. Khi gỡ xuất bản hoặc xóa cấu hình riêng, hệ thống trở lại phạm vi kế tiếp.
- Trợ lý chỉ xuất hiện trên các trang công khai thuộc layout website. Khu vực admin, đăng nhập và trang lỗi không gọi API trợ lý.
- MVP hỗ trợ nội dung tiếng Việt. Lưu locale trong cấu hình để có thể bổ sung tiếng Anh. Khi thiếu nội dung cho locale đang xem, không tự dịch hoặc hiển thị ngẫu nhiên nội dung của locale khác.

## 3. Backend Go

### 3.1. Lưu trữ

Thêm migration tương thích với cơ sở dữ liệu mà repo đang hỗ trợ. Dùng một bản ghi cấu hình với bản nháp và bản đã xuất bản tách riêng, để xuất bản lời chào và toàn bộ FAQ trong cùng một giao dịch.

| Trường | Nội dung |
| --- | --- |
| `id`, `locale`, `target_kind`, `target_key` | Định danh, ngôn ngữ và đích chuẩn hóa. Loại đích gồm `site`, `path`, `product_detail` và `product`. Với `product`, khóa đích là ID sản phẩm. |
| `draft_json`, `published_json` | Hai phiên bản nội dung. Dùng struct Go có kiểu rõ ràng để đọc và xác thực JSON. `published_json` có thể rỗng khi chưa xuất bản. |
| `revision`, `updated_at`, `published_at` | Theo dõi phiên bản, chỉnh sửa đồng thời và thời điểm xuất bản. |
| `updated_by` | Tài khoản chỉnh sửa gần nhất. Dùng cơ chế audit hiện có để ghi lại thao tác quản trị. |

Đặt khóa duy nhất theo `locale + target_kind + target_key`. Khi tạo trùng đích, trả về lỗi xung đột và hướng admin tới cấu hình có sẵn. Dùng `revision` để tránh ghi đè khi hai admin cùng sửa.

Mỗi phiên bản lưu các nhóm dữ liệu sau.

- `enabled`, `intro`, `typingEnabled`, `autoDismissSeconds`.
- Mảng `faqs` theo thứ tự hiển thị. Mỗi mục có ID ổn định, câu hỏi, câu trả lời và tối đa một hành động tùy chọn.
- Hành động `internal_link` chứa nhãn và đường dẫn nội bộ. Hành động `open_consultation` mở form tư vấn hiện có.

### 3.2. API đề xuất

| Phương thức và đường dẫn | Hành vi |
| --- | --- |
| `GET /api/v1/public/assistant?path=/dia-diem&locale=vi-VN` | Trả cấu hình công khai áp dụng cho đường dẫn. Khi tắt hoặc chưa có nội dung, trả trạng thái `enabled: false` theo contract thống nhất. |
| `GET /api/v1/admin/assistant-configs` | Liệt kê cấu hình, tìm theo đích và lọc trạng thái xuất bản. |
| `POST /api/v1/admin/assistant-configs` | Tạo bản nháp mới. |
| `GET /api/v1/admin/assistant-configs/{id}` | Mở bản nháp, trạng thái và phiên bản hiện tại để chỉnh sửa hoặc xem trước. |
| `PUT /api/v1/admin/assistant-configs/{id}` | Lưu chỉnh sửa bản nháp và kiểm tra phiên bản. |
| `POST /api/v1/admin/assistant-configs/{id}/publish` | Kiểm tra nội dung, cập nhật bản công khai và ghi audit. |
| `POST /api/v1/admin/assistant-configs/{id}/unpublish` | Gỡ bản công khai, giữ bản nháp để chỉnh sửa tiếp. |
| `DELETE /api/v1/admin/assistant-configs/{id}` | Xóa cấu hình sau xác nhận trong CMS và ghi audit. |

API public trả nội dung cần để render, không trả bản nháp hoặc thông tin người chỉnh sửa. Khi đường dẫn là một trang chi tiết, backend tra sản phẩm đã xuất bản để xác định đích theo ID. Form tư vấn tiếp tục dùng endpoint hiện có `POST /api/v1/public/leads`; việc mở trợ lý, chọn FAQ hoặc mở form chưa tạo lead.

### 3.3. Xác thực, phân quyền và làm mới dữ liệu

- Dùng quyền quản trị nội dung và cấu trúc lỗi API hiện có của BM SOLAR. Chỉ admin có quyền mới được tạo, sửa, xuất bản hoặc xóa.
- Chỉ chấp nhận URL nội bộ hợp lệ hoặc URL tuyệt đối cùng origin đã cấu hình. Loại bỏ URL có host bên ngoài, đường dẫn dạng `//host` và chương trình thực thi trong URL. FAQ bản đầu dùng văn bản thuần, hỗ trợ xuống dòng.
- Giới hạn đề xuất mỗi cấu hình là 12 FAQ, lời giới thiệu 250 ký tự, câu hỏi 160 ký tự và câu trả lời 2.000 ký tự. Kiểm tra giới hạn ở backend và phản ánh trong biểu mẫu.
- Bổ sung contract vào `backend/contracts/openapi.yaml`. Sau khi xuất bản, gỡ hoặc xóa, xóa cache liên quan nếu dùng cache. Bản đầu có thể lấy lại cấu hình theo lần chuyển trang để ưu tiên độ chính xác.
- Seed cấu hình mẫu theo cơ chế có thể chạy lại mà không ghi đè nội dung admin đã chỉnh. Ưu tiên Trang chủ, Giải pháp trọn gói, Nhóm sản phẩm, Địa điểm và trang chi tiết sản phẩm.

## 4. Frontend Next.js và CMS

### 4.1. Widget khách hàng

1. Gắn một widget vào layout công khai. Chọn vị trí cùng cụm hỗ trợ hiện có và chừa khoảng cho thanh tác vụ mobile.
2. Khi đường dẫn chuẩn hóa thay đổi, xóa nội dung của trang cũ, tải cấu hình mới và hủy hoặc bỏ qua phản hồi từ yêu cầu cũ đến muộn. Đổi query hoặc fragment trên cùng trang không chạy lại lời chào.
3. Khi khách vào một trang có cấu hình, chạy lời giới thiệu một lần trong lượt truy cập trang đó. Bắt đầu đếm thời gian thu gọn sau khi chạy xong. Nếu khách mở bảng FAQ trong lúc chữ đang chạy, hiện ngay toàn bộ lời giới thiệu.
4. Tách bong bóng giới thiệu và bảng FAQ. Bong bóng tự thu gọn, bảng FAQ chỉ mở khi khách bấm nút. Nếu khách tắt lời giới thiệu, ghi nhớ trong phiên truy cập và giữ nút để mở lại.
5. Bấm một câu hỏi thì hiển thị câu trả lời đã lưu ngay trong bảng. Link điều hướng theo URL admin đã chọn. Với báo giá, tái sử dụng `openConsultationModal` trong `branchContext.tsx` và truyền ngữ cảnh sản phẩm khi có.
6. Hỗ trợ thao tác bằng bàn phím, đóng bằng Escape và trả focus về nút mở. Với thiết bị bật giảm chuyển động, hiện lời giới thiệu tĩnh. Trình đọc màn hình nhận nội dung hoàn chỉnh thay vì từng ký tự.
7. Khi API lỗi, dừng bong bóng và giữ các kênh hỗ trợ hiện có của website. Tránh hiển thị câu trả lời của trang trước để thay thế.

### 4.2. Màn hình admin

Thêm mục **Trợ lý BM SOLAR** vào admin dashboard, gồm danh sách cấu hình và biểu mẫu chỉnh sửa.

- **Danh sách** hiển thị tên đích, đường dẫn, ngôn ngữ, trạng thái, người cập nhật và thời điểm cập nhật. Cho phép tìm kiếm và lọc.
- **Chọn đích** cho phép nhập link hoặc chọn trang và sản phẩm đã xuất bản. Tìm sản phẩm theo tên hoặc model. Hiển thị đường dẫn chuẩn hóa trước khi lưu.
- **Lời giới thiệu** có ô nhập, bộ đếm ký tự, nút bật hiệu ứng và thời gian tự thu gọn.
- **FAQ** cho phép thêm, sửa, xóa và đổi thứ tự. Mỗi câu có ô trả lời và phần cấu hình nút hành động.
- **Xem trước** hiển thị bản nháp theo khung desktop/mobile, dùng cùng cấu hình hiển thị với widget. Bản xem trước chỉ dành cho admin.
- **Xuất bản** có thao tác riêng với lưu nháp, tạm ẩn và xóa. Nếu xảy ra xung đột phiên bản, giữ nội dung đang nhập và cho admin tải lại phiên bản mới để đối chiếu.

## 5. Trình tự bàn giao

| Bước | Công việc | Kết quả |
| --- | --- | --- |
| 1 | Viết contract, migration, resolver phạm vi, API quản trị và public. | Có thể tạo, xem trước và xuất bản cấu hình trước khi gắn widget lên website. |
| 2 | Xây màn hình CRUD, chọn đích, sắp xếp FAQ và seed nội dung. | Admin tự quản lý toàn bộ nội dung theo từng trang hoặc sản phẩm. |
| 3 | Tích hợp widget, hiệu ứng, trạng thái điều hướng và form tư vấn. | Khách nhận đúng lời giới thiệu và chọn được FAQ theo từng trang. |
| 4 | Kiểm thử từ admin đến website, xuất bản thử và kiểm tra trên thiết bị thật. | Xác nhận dữ liệu cập nhật sau xuất bản và widget hoạt động trên desktop/mobile. |

## 6. Tiêu chí nghiệm thu

- Admin có thể nhập URL BM SOLAR hoặc chọn trang, sản phẩm đã xuất bản. Đích trùng được báo rõ.
- Khách đi từ Trang chủ → Giải pháp trọn gói → Sản phẩm A → Sản phẩm B và nhận đúng cấu hình ở mỗi trang, kể cả khi đổi trang liên tục.
- Cấu hình sản phẩm vẫn hoạt động sau khi đổi slug. Thay đổi bộ lọc hoặc fragment trên cùng trang không làm bong bóng chạy lại.
- Bấm FAQ hiển thị đúng câu trả lời, đúng thứ tự đã lưu và đúng hành động đã cấu hình.
- Bản nháp không xuất hiện ngoài website. Bản vừa xuất bản được trả về khi tải lại hoặc chuyển đến trang. Tắt trên một trang dừng cả cấu hình mặc định tại đó.
- Khi khách đóng bong bóng, nút trợ lý vẫn hoạt động. Trên mobile, widget không che nút liên hệ và thanh điều hướng. Chế độ giảm chuyển động dùng lời chào tĩnh.
- CTA báo giá mở đúng form, mang đúng thông tin sản phẩm khi có. CRM chỉ tạo lead khi khách gửi form.
- Có kiểm thử backend cho phân quyền, dữ liệu sai, xung đột phiên bản và thứ tự ưu tiên. Có kiểm thử trình duyệt cho CRUD → xuất bản → hiển thị, chuyển trang, các chế độ responsive và trường hợp API lỗi.
