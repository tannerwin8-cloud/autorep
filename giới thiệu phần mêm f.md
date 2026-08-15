# Hệ Thống Quản Lý Kỹ Thuật & Số Giờ Máy Móc

**Trạng thái:** 🟢 Đã hoàn thiện (Ready for Deployment)  
**Người báo cáo/Phụ trách:** Đỗ Thái Sơn
**Ngày cập nhật:** 12/08/2026

---

## 🎯 Tóm tắt dự án (Executive Summary)
Đây là nền tảng số hóa chuyên biệt được thiết kế nhằm giải quyết bài toán quản lý máy móc, thiết bị về thông tin số giờ ODO và bảo dưỡng. Hệ thống cung cấp cái nhìn toàn cảnh, Tự động hóa quy trình theo dõi bảo dưỡng, giúp tối ưu chi phí vận hành và Kỹ sư/Nhân sự kho thao tác chính xác, nhanh chóng trên nền tảng hiện đại, bảo mật cao.

---

## ⚖️ Thực trạng & Giải pháp (Problem vs Solution)

| Tiêu chí | 📉 Trước khi có phần mềm (Thực trạng cũ) | 🚀 Sau khi áp dụng phần mềm |
| :--- | :--- | :--- |
| **Quy trình nhập liệu** | Thủ công qua Excel/Sổ sách, dễ nhầm lẫn, mất mát dữ liệu. | Tự động hóa nhập liệu, kiểm tra tính hợp lệ chặt chẽ, dữ liệu tập trung trên Cloud. |
| **Theo dõi Bảo dưỡng** | Phụ thuộc trí nhớ, dễ bị trôi lịch hoặc ghi chép thiếu đồng bộ. | Cảnh báo tự động số giờ ODO, gợi ý mốc bảo dưỡng (Thay dầu, lọc gió...). |
| **Truy xuất Thông tin** | Mất nhiều giờ/ngày để lục lại hồ sơ sửa chữa của 1 thiết bị. | Tra cứu tức thì chỉ với 1 click chuột hoặc quét mã QR trên điện thoại. |

---

## ⭐ Các tính năng chính (Key Features)

- 🚜 **Quản lý Danh mục Máy móc & Thiết bị:**
 Quản lý chi tiết của các thiết bị về tình trạng hoạt động, số giờ ODO hiện tại.
 Tự động tính toán và cập nhật giờ hoạt động.
- 🔧 **Nhật ký Bảo dưỡng & Sửa chữa:** Ghi nhận chi tiết các hạng mục sửa chữa, phân loại bảo dưỡng. Hỗ trợ đính kèm hướng dẫn kỹ thuật tra cứu nhanh.
- 🛡️ **Nhật ký Hệ thống & Phân quyền:** Ghi vết mọi hành động của người dùng để đảm bảo tính minh bạch. Phân quyền truy cập an toàn, rõ ràng cho các tài khoản.
- 🎨 **Giao diện Hiện đại:** Trải nghiệm người dùng mượt mà với thiết kế Glassmorphism hiện đại, dễ thao tác và tối ưu trên mọi thiết bị.

---

## 🏗️ Đặc điểm Kỹ thuật & Kiến trúc (Technical Highlights)

Hệ thống được xây dựng trên các công nghệ hiện đại đảm bảo các tiêu chí: **Tốc độ - Ổn định**.

- **Frontend:** `Next.js 16` & `React` – Kiến trúc Server Components cho tốc độ tải trang cực nhanh, tối ưu SEO và tương tác mượt mà. Giao diện tùy biến bằng `TailwindCSS` & `shadcn/ui`.
- **Backend & Database:** Cấu trúc Serverless kết hợp cơ sở dữ liệu `PostgreSQL` quản lý qua `Supabase` và `Prisma ORM`. 
- **Bảo mật:** 
  - Xác thực người dùng và Quản lý phiên bản an toàn.
  - Phân quyền mức dữ liệu (Row Level Security - RLS) trực tiếp trên Database.
  - Bảo vệ chống thao túng dữ liệu bằng cơ chế Validate `Zod` nghiêm ngặt ở tầng Server.
  - Bảo vệ dữ liệu

---

## 📈 Kết quả & Tác động kỳ vọng (ROI)

1. **Tăng hiệu suất làm việc:** Rút ngắn thời gian lập phiếu bảo dưỡng và báo cáo.
2. **Giảm thiểu rủi ro sót lịch bảo trì:** Hệ thống cảnh báo thông minh giúp bảo vệ tài sản máy móc.
3. **Quản trị minh bạch:** Ban lãnh đạo dễ dàng nắm bắt chi phí sửa chữa mọi lúc, mọi nơi.

## ⚖️ Ưu điểm & Nhược điểm (Phân tích hệ thống)

Để có cái nhìn khách quan nhất về việc tự phát triển hệ thống nội bộ so với mua phần mềm ngoài, dưới đây là phân tích Ưu - Nhược điểm:

### 🌟 Ưu điểm (Pros)
- **Tiết kiệm chi phí dài hạn:** Không tốn phí bản quyền (License) hàng tháng/năm cho mỗi người dùng như các phần mềm SaaS bên thứ ba.
- **Làm chủ 100% công nghệ & Dữ liệu:** Toàn quyền kiểm soát mã nguồn và cơ sở dữ liệu, đảm bảo bảo mật thông tin nội bộ tuyệt đối.
- **"May đo" theo nghiệp vụ đặc thù:** Hệ thống được thiết kế sát 100% với quy trình thực tế của công ty, không bị thừa/thiếu tính năng, dễ dàng mở rộng và tùy biến trong tương lai.

### ⚠️ Nhược điểm & Rủi ro (Cons & Risks)
- **Tốn nguồn lực ban đầu:** Đòi hỏi thời gian và nhân sự IT để xây dựng, kiểm thử và tinh chỉnh hệ thống ở giai đoạn đầu.
- **Yêu cầu bảo trì:** Đội ngũ IT nội bộ phải chủ động xử lý lỗi (bug) và hỗ trợ người dùng thay vì có đội support của bên thứ 3.
- **Hướng khắc phục:** Đã áp dụng kiến trúc **Serverless** hiện đại (Next.js + Supabase) giúp hệ thống tự động scale (mở rộng) và giảm thiểu tối đa công sức quản trị máy chủ (DevOps), từ đó giảm áp lực bảo trì cho đội ngũ.

---

## 🚀 Kế hoạch triển khai (Next Steps)

- [ ] **Giai đoạn 1:** Triển khai cho nhóm Kỹ sư và Thủ kho trong 1 tuần.
- [ ] **Giai đoạn 2:** Tổ chức 1 buổi hướng dẫn sử dụng cho toàn bộ nhân sự.
- [ ] **Giai đoạn 3:** Áp dụng chính thức vào quy trình vận hành thực tế và thu thập phản hồi.
