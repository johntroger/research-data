# KẾ HOẠCH TỔNG THỂ DỰ ÁN (MASTER PROJECT PLAN)
## HỆ THỐNG CƠ SỞ DỮ LIỆU & TỔNG QUAN TÀI LIỆU KHOA HỌC CHUẨN MỰC Q1
*(Academic Literature Matrix & Research Knowledge Base for Behavioral Science, Management & Marketing)*

---

---

## Mục lục tài liệu

Kế hoạch được chia thành nhiều file (bước 0.9). Số mục giữ nguyên như bản gốc v3.9. Phiên bản hiện hành là mục trên cùng của [CHANGELOG.md](CHANGELOG.md).

**Trạng thái (19/11/2026):** web công khai chạy tại `https://research-data-five.vercel.app` từ 23/10/2026 (Giai đoạn 0, 1, 1b, 2, 3a, 4 xong; các nhóm P1–P5 sau đánh giá giao diện xong). **Đang làm:** chốt khung bóc tách v2 cho bài mới bằng bài thử trước khi nạp số lượng lớn ([docs/extraction-v2.md](docs/extraction-v2.md)). Còn mở: kiểm tra bài bị rút (`retraction-check.yml`), hồi quy bộ bài giả lập (`regression.yml`), ghi ngược Zotero, form báo lỗi có Turnstile, trang Lý thuyết.

| Mục | Nội dung | File |
| :--- | :--- | :--- |
| 0 | Lịch sử thay đổi | [CHANGELOG.md](CHANGELOG.md) |
| 1 | Tổng quan dự án & mục tiêu | File này |
| 2 | Kiến trúc hệ thống & luồng dữ liệu | [docs/architecture.md](docs/architecture.md) |
| 3, 3A, 4 | Tích hợp Zotero, Cloudflare, chiến lược Gemini | [docs/integrations.md](docs/integrations.md) |
| 5 | Schema dữ liệu | [docs/data-schema.md](docs/data-schema.md) |
| 6 | Kiểm soát chất lượng | [docs/quality-assurance.md](docs/quality-assurance.md) |
| 7, 8 | Bản quyền & tải PDF; giao diện (UI/UX) | [docs/ux-spec.md](docs/ux-spec.md) |
| 9 | Công nghệ & cấu trúc mã nguồn | [docs/architecture.md](docs/architecture.md) |
| 10 | Lộ trình thực hiện (quy trình từng bước, lịch) | File này |
| 11 | Quản trị rủi ro | [docs/risks.md](docs/risks.md) |
| 12 | Tài liệu tham khảo phương pháp luận | [docs/quality-assurance.md](docs/quality-assurance.md) |
| 13 | Các quyết định đã chốt | File này |
| — | **Codebook**: định nghĩa vận hành của từng trường dữ liệu | [docs/codebook.md](docs/codebook.md) |
| — | **Danh sách lý thuyết và khái niệm chuẩn khởi tạo** (bước 0.14) | [docs/canonical-lists.md](docs/canonical-lists.md) |
| — | **Nhật ký bước** (chi tiết và kết quả thử của Giai đoạn 2, A.1–A.6, Giai đoạn 4, P1–P5) | [docs/step-log.md](docs/step-log.md) |
| — | **Hướng dẫn dùng hằng ngày** (thêm bài, đưa lên web) | [docs/usage.md](docs/usage.md) |
| — | **Khung bóc tách v2** (lõi + phần sâu) và kế hoạch bài thử, áp dụng cho bài mới; *đề xuất, chờ bài thử* | [docs/extraction-v2.md](docs/extraction-v2.md) |

---

## 1. TỔNG QUAN DỰ ÁN & MỤC TIÊU CHIẾN LƯỢC

### 1.1. Tuyên ngôn Sứ mệnh (Mission Statement)
Xây dựng một hệ thống cơ sở dữ liệu học thuật tự động hóa chuyên sâu cho các ngành **Khoa học Hành vi, Quản trị kinh doanh, Marketing và Kinh tế**, có khả năng:
* Nạp tài liệu trực tiếp từ **thư viện Zotero cá nhân** của chủ dự án.
* Phân tách sâu toàn văn bài báo từ PDF, mọi trường dữ liệu truy vết được về trang và đoạn văn gốc. **Nguồn trích xuất chính (D16, từ 19/10/2026): các tác tử Codex / Antigravity** làm trên gói việc do hệ thống xuất; **Gemini API (gói trả phí) là phương án dự phòng**, đã dựng và đo xong ở Giai đoạn 1.
* Trích xuất **ma trận tương quan và thống kê mô tả**, tạo nền dữ liệu cho meta-analysis và MASEM.
* Cung cấp giao diện Web trên **Vercel** để tra cứu, lọc đa chiều, xem ma trận tổng hợp, bản đồ bằng chứng (Evidence Map) và trích dẫn có kiểm chứng.
* Là **công cụ tham khảo đủ chính xác**, không cần người duyệt: một lượt trích xuất AI cùng các lớp máy đối chiếu với PDF; mọi con số bấm được để tự kiểm tra trong bài gốc (Mục 6), đủ để chủ dự án **yên tâm dùng dữ liệu cho nghiên cứu của mình** và luôn kiểm tra lại được nhanh với bản gốc.
* Mở rộng bền vững từ **1 bài đến hơn 5.000 bài báo**.

### 1.2. Người dùng mục tiêu & Công việc cốt lõi (Jobs-to-be-done)

**Mục đích dự án:** đây là **công cụ phục vụ nghiên cứu của chính chủ dự án**, không nhằm viết bài báo về phương pháp. Web được để **công khai**: ai có URL đều xem được (D2).

| Người dùng | Quyền | Công việc cần làm |
| :--- | :--- | :--- |
| **Chủ dự án** (người dùng chính, tài khoản quản trị duy nhất) | Toàn quyền: thêm bài vào Zotero, (tùy chọn) sửa dữ liệu trực tiếp trên web, tải mọi PDF. **Không đọc bài, không mã hóa, không duyệt** | Xây mô hình nghiên cứu, chọn thang đo, tìm khoảng trống, viết tổng quan cho các nghiên cứu của mình |
| **Khách** (bất kỳ ai có URL, không cần đăng nhập) | Xem và tìm kiếm dữ liệu trích xuất; xem PDF của mọi bài, tải PDF chỉ với bài có giấy phép mở (Mục 7, D14 sửa 25/10/2026) | Tra cứu quan hệ giữa các biến, định nghĩa và thang đo, xuất bảng |

Bốn câu hỏi hệ thống phải trả lời tốt:
1. *"Mối quan hệ X → Y đã được nghiên cứu thế nào, ở bối cảnh nào, độ lớn tác động ra sao?"*
2. *"Khái niệm Z được định nghĩa và đo lường như thế nào trong các nghiên cứu?"*
3. *"Lý thuyết T được sử dụng ra sao (chỉ nhắc tên hay thực sự dùng để xây giả thuyết)?"*
4. *"Lập bảng tổng quan tài liệu chuẩn APA cho tập bài tôi chọn."*

### 1.3. Phạm vi khởi đầu (MVP Scope)
* **Miền nghiên cứu khởi đầu (đã chốt, D1):** *Social media marketing, thương hiệu (branding), đạo đức marketing (ethics) và hành vi khách hàng*. Mục tiêu khoảng **300 bài** đầu tiên trong miền này trước khi mở rộng.
  * **Trục trung tâm:** tác động của hoạt động trên mạng xã hội và thương hiệu đến hành vi khách hàng; đạo đức là lăng kính đi kèm (không phải một mảng độc lập).
  * **Thứ tự nạp:** (1) Social media marketing × hành vi khách hàng → (2) Branding × hành vi khách hàng → (3) Khía cạnh đạo đức. Mỗi nhóm khoảng 100 bài.
  * **Nhóm khái niệm khởi tạo:**
    * *Social media:* social media marketing activities, eWOM, influencer credibility, parasocial interaction, customer engagement, user-generated content.
    * *Thương hiệu:* brand equity, brand awareness, brand image, brand trust, brand love, brand authenticity, brand attachment.
    * *Đạo đức:* perceived CSR, greenwashing perception, ethical consumption, privacy concern, sponsorship / advertising disclosure, consumer skepticism.
    * *Hành vi khách hàng:* purchase intention, satisfaction, loyalty, WOM intention, willingness to pay a premium.
  * **Nhóm lý thuyết khởi tạo:** S-O-R, Source Credibility, Uses & Gratifications, Parasocial Interaction, Social Identity, Consumer–Brand Relationship, Attribution Theory, Signaling Theory, Persuasion Knowledge Model, TPB.
  * *Lưu ý:* miền này rộng hơn đề xuất ban đầu, nên bảng khái niệm chuẩn sẽ lớn hơn. Thứ tự nạp theo nhóm giúp kiểm soát chất lượng ánh xạ khái niệm.
* **Loại bài trong MVP:** chỉ bài **định lượng** (survey, thực nghiệm, dữ liệu thứ cấp). Bài định tính, bài khái niệm, bài tổng quan được nạp metadata nhưng chưa trích xuất sâu.
* **Ngôn ngữ của bài báo:** MVP chỉ xử lý **bài tiếng Anh**. Bài tiếng Việt cần codebook và kiểm chứng riêng, để giai đoạn sau.
* **Ngôn ngữ giao diện MVP:** tiếng Việt (nội dung học thuật giữ tiếng Anh); code sẵn sàng i18n để thêm tiếng Anh sau.
* **Tập bài = thư viện Zotero của chủ dự án.** Không xây tập bài theo giao thức tìm kiếm hệ thống. Vì vậy mọi con số tổng hợp trên web được ghi rõ là **"trong kho"** (VD: "25/31 kiểm định trong kho ủng hộ"), không phải kết luận về toàn bộ tài liệu của lĩnh vực.

### 1.4. Phân tầng trường dữ liệu & Mục tiêu chất lượng

Đây là **công cụ tham khảo**; người dùng tự đối chiếu với bài gốc (Mục 6). Các mục tiêu dưới đây dùng để biết công cụ có đang hữu ích không, **không phải cổng chặn**.

| Tầng | Ví dụ trường | Cách xử lý | Mục tiêu tham khảo |
| :--- | :--- | :--- | :--- |
| **T1 – Sự kiện** (factual) | n, β, p, CI, r, M, SD, α, CR, AVE, quốc gia, số Study, mã giả thuyết | Máy đối chiếu với PDF + kiểm tra chéo; ✓ hoặc ⚠ | ≥ 85% trường mang ✓; 100% đúng trên bộ bài giả lập |
| **T2 – Phân loại** (categorical) | thiết kế nghiên cứu, phương pháp phân tích, loại mẫu, trạng thái giả thuyết, loại hiệu ứng | Máy kiểm tra logic (VD: `status` khớp với p); ✓ hoặc ⚠ | ≥ 85% trường mang ✓ |
| **T3 – Diễn giải** (interpretive) | vai trò lý thuyết, loại đóng góp, loại khoảng trống | AI trích một lần; nhãn **◇ AI diễn giải, tham khảo** | — |

Các chỉ số khác:
* **Độ đầy đủ:** 100% giả thuyết, Study và bảng của bộ bài giả lập được trích; với bài thật, mọi mục còn thiếu được ghi rõ cho người dùng biết.
* **Truy vết:** 100% trường có bằng chứng (trang + câu trích hoặc vị trí bảng); bấm một lần là mở đúng chỗ trong PDF.
* **Tín hiệu từ người dùng:** số báo lỗi trên 100 lượt xem (theo dõi ở `/admin/quality`).
* **Hiệu năng Web:** trang tải < 0,8 giây; truy vấn lọc đa tiêu chí < 200 ms (p95) ở quy mô 5.000 bài.
* **Chi phí:**
  * Hạ tầng cố định: **0 VNĐ/tháng** (Vercel Hobby, R2 Free 10GB, Supabase Free); Zotero là gói trả phí sẵn có của chủ dự án.
  * Nguồn chính (Codex / Antigravity): một lượt trích xuất mỗi bài, không tính phí theo lời gọi; mọi lớp đối chiếu và huy hiệu giữ nguyên. Dự phòng Gemini: **một lượt trích xuất Pro mỗi bài** cộng vài lời gọi nhỏ để trích bổ sung mục thiếu; đơn giá đo thật (Batch, bài một Study 0,25–0,6 USD); có trần ngân sách D6.

### 1.5. Nguyên tắc Thiết kế
1. **Evidence-first:** không có trường dữ liệu nào hiển thị mà không kèm nguồn gốc và trạng thái kiểm chứng.
2. **Công cụ tham khảo, người dùng tự kiểm tra:** AI trích xuất một lượt, máy đối chiếu với PDF và gắn huy hiệu; **người dùng có trách nhiệm đối chiếu với bài gốc** trước khi dùng. Không ai phải đọc bài, mã hóa hay duyệt; sửa tay trên web chỉ là tùy chọn (Mục 6.7).
2a. **Kiểm tra lại phải nhanh:** mọi con số và câu đều bấm được để mở đúng chỗ trong PDF; có bảng "Vì sao ✓" cho mỗi huy hiệu.
2b. **Đủ dùng, không thừa:** mỗi cơ chế phải giúp chủ dự án dùng dữ liệu an toàn hơn hoặc nhanh hơn; không xây cơ chế chỉ để phục vụ công bố khoa học.
3. **Reproducible:** mọi lượt trích xuất lưu phiên bản model, prompt, schema, codebook và phản hồi thô.
4. **Single source of truth:** một gói schema Zod dùng chung cho Gemini, validator, DB và Web; Zotero là nguồn sự thật cho tệp PDF và metadata thư mục.
5. **Copyright-aware:** quyền truy cập PDF phụ thuộc tình trạng Open Access.
6. **Methodologically sound:** cấu trúc dữ liệu theo chuẩn phương pháp luận hiện hành; không tạo ra các phép so sánh không hợp lệ (VD: so β giữa các mô hình khác nhau).

---

## 10. LỘ TRÌNH THỰC HIỆN (ROADMAP 3.3)

### 10.0. Quy trình làm việc từng bước (bắt buộc)

Mỗi giai đoạn được chia thành các **bước nhỏ**. Với mỗi bước:

```
Code một bước ─► Kiểm thử ─► Qua hết? ──Không──► Sửa, kiểm thử lại
                                │
                               Có
                                ▼
                    Báo cáo + hỏi ý kiến chủ dự án ─► Đồng ý? ──Không──► Chỉnh theo góp ý
                                                        │
                                                       Có
                                                        ▼
                                                  Sang bước tiếp theo
```

1. **Chỉ code một bước mỗi lần**; không gộp, không làm trước bước sau.
2. **Kiểm thử ngay sau khi code**: test tự động (Vitest / Playwright), type-check, và chạy thử thật khi bước đó chạy được. Test hỏng thì sửa đến khi qua.
3. **Báo cáo** gồm: đã làm gì (file nào); đã kiểm thử gì, kèm **kết quả thật** (số test qua / hỏng, ảnh chụp hoặc đầu ra khi chạy thử); vấn đề còn lại hoặc rủi ro; bước tiếp theo dự kiến.
4. **Chỉ sang bước tiếp theo khi chủ dự án đồng ý rõ ràng.** Đồng ý một bước không áp dụng cho bước khác.
5. Cần đổi kế hoạch hoặc làm ngoài phạm vi bước thì dừng lại hỏi trước.
6. Mỗi bước được duyệt thì **commit riêng** (một bước một commit), để dễ xem lại và quay lui.

**Danh sách bước của Giai đoạn 0** (các giai đoạn sau được chia bước khi bắt đầu giai đoạn đó):

| Bước | Nội dung | Kiểm thử | Cần chủ dự án |
| :--- | :--- | :--- | :--- |
| **0.1** | Khởi tạo repo: `LICENSE` (MIT), `README.md` ngắn, `.gitignore`, commit đầu; tạo repo `research-data` trên GitHub và đẩy lên | `.env` và PDF không bị theo dõi; repo hiện trên GitHub, đủ file | Tạo repo / đăng nhập GitHub; xác nhận tên, email commit |
| **0.2** | Dựng monorepo (pnpm workspaces, TypeScript, Vitest, ESLint); gỡ `schema.js` cũ khỏi luồng chính (giữ lại để tham khảo) | `pnpm install`, `pnpm typecheck`, `pnpm test` (một test mẫu) đều qua | — |
| **0.3** | Supabase local: `supabase init`, migration đầu tiên (bảng tối thiểu cho bộ khung) | `supabase start` chạy được; migration áp dụng được từ đầu; kết nối và truy vấn được | Cài Docker Desktop |
| **0.4** | Bộ khung (1): đọc text layer PDF theo trang, xác định `printed_page` | Unit test trên PDF tự tạo; chạy trên 1 bài OA thật, in ra số trang và đoạn đầu mỗi trang | Đưa 1–2 bài PDF Open Access |
| **0.5** | Bộ khung (2): gọi Gemini Pro trích 3–4 trường (cỡ mẫu, thiết kế, một giả thuyết kèm β, p và bằng chứng) | Kết quả qua Zod schema; in chi phí lượt gọi; chạy trên bài thật | Kiểm tra `.env` có Gemini API key |
| **0.6** | Bộ khung (3): máy đối chiếu câu trích và con số với text layer | Unit test các trường hợp khớp / không khớp / dạng số khác nhau; chạy trên kết quả của 0.5 | — |
| **0.7** | Bộ khung (4): ghi kết quả vào Supabase local | Đọc lại từ database đúng với dữ liệu ghi vào | — |
| **0.8** | Bộ khung (5): trang web đơn giản hiển thị dữ liệu + PDF, bấm vào giá trị thì PDF nhảy đúng trang | Test end-to-end (Playwright); ảnh chụp màn hình | Mở thử trên máy |
| **0.9** | Tách tài liệu kế hoạch sang `docs/` + `CHANGELOG.md` | Không mất mục nào (đối chiếu danh sách mục); mọi liên kết nội bộ đúng | Đọc lướt |
| **0.10** | Codebook v1.0 (Claude Code soạn) | Script kiểm tra: mọi trường trong schema đều có định nghĩa trong codebook | Đọc lướt, sửa định nghĩa khái niệm / lý thuyết (1–2 giờ) |
| **0.11** | `packages/schema` (Zod) đầy đủ theo Codebook | Mọi schema chuyển được sang `responseSchema`; ví dụ JSON mẫu qua validate | — |
| **0.12** | Kết nối Zotero: đọc collection `Research Data/Inbox` | Liệt kê đúng các bài trong Inbox; tải được 1 PDF | Tạo API key Zotero chỉ đọc, tạo collection |
| **0.13** | Bộ bài giả lập (PDF giả + đáp án) | Sinh được PDF; đáp án khớp nội dung PDF | — |
| **0.14** | Danh sách lý thuyết và khái niệm chuẩn khởi tạo cho miền | Mọi khái niệm / lý thuyết ở Mục 1.3 có mặt, không trùng lặp | Đọc lướt |

Bước 0.4–0.8 tạo thành **bộ khung chạy được** (Giai đoạn 0, mục 1). Sau bước 0.8 sẽ có một **điểm dừng lớn** để cùng xem lại 3 rủi ro kỹ thuật (schema Gemini, chất lượng text layer, tỷ lệ khớp) trước khi đi tiếp.

### 📍 Giai đoạn 0: Nền tảng & Bộ khung chạy được
1. **Bộ khung chạy được (làm đầu tiên, khoảng 2 tuần):** một lát cắt mỏng từ đầu đến cuối trên máy local: 1 bài OA → Gemini trích 3–4 trường → kiểm chứng câu trích → ghi vào Supabase local → một trang web đơn giản hiển thị kèm PDF. Mục đích: chứng minh các mắt xích nối được với nhau trước khi làm sâu từng phần.
2. Dựng monorepo; cài Docker Desktop + Supabase CLI (D13); khởi tạo repo GitHub `research-data` (public, MIT).
3. **Tách tài liệu kế hoạch:** `PROJECT_PLAN.md` chỉ giữ tổng quan, quyết định và lộ trình; chi tiết chuyển sang `docs/architecture.md`, `docs/data-schema.md`, `docs/quality-assurance.md`, `docs/ux-spec.md`, `docs/integrations.md`; lịch sử thay đổi chuyển sang `CHANGELOG.md`. Nội dung giữ nguyên.
4. **Claude Code soạn Codebook v1.0** (gán tầng T1/T2/T3 cho mọi trường); chủ dự án đọc lướt và sửa định nghĩa khái niệm / lý thuyết của miền (khoảng 1–2 giờ).
5. Viết `packages/schema` (Zod) từ Codebook; test chuyển đổi sang `responseSchema`.
6. Thiết lập Zotero: collection `Research Data/Inbox`, tag quy ước, API key chỉ đọc, Better BibTeX.
7. **Tạo bộ bài giả lập** (Mục 6.6): PDF giả với số liệu biết trước, nhiều kiểu trình bày bảng.
8. Khởi tạo danh sách lý thuyết chuẩn và khái niệm chuẩn cho miền khởi đầu (Claude Code soạn từ Codebook).
* **Bàn giao:** bộ khung chạy được, `docs/codebook.md`, `packages/schema`, `fixtures/synthetic/`.

### 📍 Giai đoạn 1: Bộ máy trích xuất & Dây chuyền kiểm chứng (Local Worker)
1. Supabase **local** (`dev`) + migrations đầu tiên (`pipeline_runs`, `extraction_runs`, `review_changes`, bảng nghiệp vụ).
2. Pipeline S1–S8 (Mục 6): một lượt trích xuất Pro, máy đối chiếu với PDF (kèm trích bổ sung mục thiếu, tính lại thống kê), kiểm tra chéo trong bài, gắn huy hiệu, ánh xạ khái niệm "không chắc thì tách".
3. Rate limiter, backoff, `estimate`, trần ngân sách; luồng Batch bất đồng bộ.
4. Lưu phiên bản model / prompt / schema / codebook, phản hồi thô và tín hiệu của từng lớp.

**Danh sách bước của Giai đoạn 1** (chốt khi bắt đầu giai đoạn; quy trình theo Mục 10.0):

| Bước | Nội dung | Kiểm thử | Cần chủ dự án |
| :--- | :--- | :--- | :--- |
| **1.1** | Migration đủ bảng nghiệp vụ theo Mục 5.2 (studies, theories + paper_theories, constructs + construct_aliases, measurements, paths, ma trận tương quan, ô điều kiện, evidence, `pipeline_runs`, `review_changes`); nạp sẵn danh sách 0.14 | `db:reset` sạch; RLS (khách chỉ đọc, không thấy trường ẩn); seed khớp `canonical-data.ts` | — |
| **1.2** | Khung pipeline S1–S3: Zotero Inbox → tải PDF → text layer; ghi `pipeline_runs` theo khóa `file_hash + schema + codebook + prompt`, chạy lại thì bỏ qua | Test với Zotero giả; chạy thật trên collection mẫu, lần hai bỏ qua hết | — |
| **1.3** | Trích xuất đầy đủ: 6 lượt gọi theo `EXTRACTION_SCHEMAS`, ghép Study (`assembleStudy`) | Generator giả trên bộ bài giả lập; gọi thật 1 bài | — |
| **1.4** | Máy đối chiếu mọi trường T1/T2 với PDF, gắn huy hiệu; xử lý ô bảng bị tách dòng trong text layer | Bộ bài giả lập đúng 100% (Mục 1.4) | — |
| **1.5** | Kiểm tra chéo trong bài, tính lại thống kê (t / F → p), phát hiện mục thiếu và trích bổ sung | Bài giả lập cài sẵn lỗi thống kê phải bị bắt | — |
| **1.6** | Ánh xạ khái niệm "không chắc thì tách": khớp tên + bí danh (embedding / item để sau khi có đủ bài) | Nhãn gần giống nhưng khác nghĩa được tách riêng | — |
| **1.7** | Rate limiter, backoff, `estimate`, trần ngân sách; luồng Batch bất đồng bộ | API giả: vượt trần thì dừng trước khi gọi | — |
| **1.8** | Lưu phiên bản model / prompt / schema / codebook, phản hồi thô (chỉ local) và tín hiệu từng lớp; publish đủ dữ liệu, không ghi đè trường đã khóa | Trích lại không đè trường đã sửa tay (rủi ro 22) | — |
| **1.9** | Chạy thật `pnpm worker extract` trên 5 bài đầu, đo đơn giá mỗi bài | Báo cáo chi phí so với trần ngân sách (D6) | Xem báo cáo chi phí |
* **Bàn giao:** `pnpm worker extract` chạy trên collection mẫu, sinh dữ liệu có điểm tin cậy + báo cáo chi phí. **Đơn giá thật mỗi bài đo trên 5 bài đầu** (trong trần ngân sách D6; đo được trung bình 0,88 USD/bài đồng bộ, xem CHANGELOG v3.9.9).

### 📍 Giai đoạn 1b: Chạy thử, chọn nguồn trích xuất & Chốt chất lượng ✅ (xong 20/10/2026)
**Đổi hướng ngày 19/10/2026 (D16):** vì chi phí Gemini API cao, **nguồn trích xuất chính chuyển sang Codex / Antigravity** (chủ dự án chạy tác tử trên gói việc), Claude Code nhập dữ liệu và đưa lên web; Gemini API thành dự phòng. Bộ thử là **các bài trong thư mục Zotero "Dissertation / 1 - Social Media Marketing Ethics"** (chủ dự án chỉ định, không lấy thêm bài ngoài thư mục này); 6 bài trong đó đã có bản Gemini Batch để so sánh.
1. Đã xong với Gemini (1b.1–1b.2): lệnh `quality`, đơn giá Batch thật, tỷ lệ ✓ / ⚠ / ẩn theo loại thiết kế.
2. **Thử khả thi nguồn chính (1b.7)** rồi **làm thật (1b.8)**, theo kế hoạch kiểm thử ở Mục 6.9.
3. Chỉnh prompt / codebook / quy tắc kiểm tra cho các loại trường hay mang ⚠ nhất, trên **gói prompt dùng chung** (Claude Code làm, chạy lại bộ bài giả lập để kiểm tra không làm hỏng chỗ khác).
4. Trang `/admin/quality` và danh sách "Cần chú ý" bản đơn giản.
* **Việc của chủ dự án:** chạy gói việc trên Codex / Antigravity; xem bảng tỷ lệ ✓ / ⚠ và kết quả so sánh. Không mã hóa, không duyệt từng trường.
* **Kết quả chốt ngày 20/10/2026:** nguồn chính là **Codex** (GPT 6.1 Sol medium); trên 6 bài thư mục "1 - Social Media Marketing Ethics" tỷ lệ vấn đề 17% so với 35% của các bài Gemini còn lại, cùng bài thì thấp hơn Gemini ở 4/6 bài, bằng ở 1 và cao hơn nhẹ ở 1 (past-present: 9,1% so với 8,3%); thời gian người làm 2–10 phút mỗi bài, trung vị 6 phút (100 bài ≈ 10 giờ, 300 bài ≈ 30 giờ); Gemini Batch trung bình 0,52 USD/bài làm dự phòng. Số liệu trong hình vẫn ẩn / ⚠ (mục hoãn).
* **Bàn giao:** nguồn trích xuất chính đã chọn kèm số liệu so sánh, prompt đã chỉnh, thời gian người làm mỗi bài; Gemini là dự phòng với đơn giá đã đo.

**Danh sách bước của Giai đoạn 1b** (duyệt ngày 19/10/2026, **sửa theo đổi hướng D16 cùng ngày**; quy trình theo Mục 10.0). Thứ tự làm: 1b.1 ✅, 1b.2 ✅, **1b.7 → 1b.8**, rồi 1b.4, 1b.5, 1b.6. Mục tiêu bộ thử: các bài trong thư mục "1 - Social Media Marketing Ethics"; Gemini chỉ giữ ngân sách đã chi (14,86/25 USD) và không chạy thêm trừ khi dùng dự phòng:

| Bước | Nội dung | Tốn API | Cần chủ dự án |
| :--- | :--- | :--- | :--- |
| **1b.1** | Lệnh `pnpm worker quality`: bảng tỷ lệ ✓ / ⚠ / ◇ / ẩn theo loại thiết kế, nhóm trường và lý do hỏng nhiều nhất; chạy trên các bài đã có | Không | Xem bảng |
| **1b.2** ✅ | Nạp 7 bài của thư mục "1 - Social Media Marketing Ethics" và chạy Batch 6 bài (bỏ bài 144 trang định tính); báo chi phí thật mỗi bài (tổng 0,92 USD) | 0,92 USD | Đã xong |
| **1b.3** ⛔ | ~~So Pro với Flash, đo Context Cache~~ — **bỏ** (D16): Gemini chuyển sang dự phòng, không đầu tư tối ưu thêm | — | — |
| **1b.4** (làm từng việc: 1 ✅ mã họ H1; 2 ✅ ma trận Φ; 3 ✅ số liệu trong hình: giữ nguyên, ghi vào mục hoãn) | Chỉnh prompt / codebook / quy tắc cho loại trường hay ⚠ nhất (làm sau 1b.8, trên gói prompt dùng chung cho cả hai nguồn); mỗi sửa có test và chạy lại bộ bài giả lập | Không | Duyệt danh sách sửa |
| **1b.5** ✅ | Trang `/admin/quality` và danh sách "Cần chú ý" bản đơn giản (web local, chỉ quản trị) | Không | Xem trang |
| **1b.6** ✅ | Chốt nguồn chính (so Codex, Antigravity, Gemini theo Mục 6.9), thời gian người làm mỗi bài; trần Gemini D6 chỉ còn cho dự phòng | Không | Đồng ý lựa chọn |
| **1b.7** ✅ Codex | **Nguồn chính D16, thử khả thi** (Mục 4.5, kế hoạch kiểm thử Mục 6.9): script tạm (không vào repo) tạo gói việc cho các bài thư mục "1 - Social Media Marketing Ethics" đã có bản Gemini; giao cho **Codex** và **Antigravity**; kiểm tra JSON bằng schema thật và so với bản Gemini theo tiêu chí `compare`. Không ghi database | Không | Chạy gói trên Codex và Antigravity; duyệt kết quả so sánh |
| **1b.8** | **Nguồn chính D16, làm thật** (chỉ khi 1b.7 đạt): lệnh `manual export` (gói việc), `manual check` (chỉ kiểm tra Zod, không database, để tác tử tự sửa lỗi), `manual import --all` (Zod, kiểm tra phiên bản, publish như luồng chính; **Claude Code chạy**), `AGENTS.md` cho gói việc, tên file đầy đủ trong gói, `compare` ghép khái niệm theo cặp số liệu (kết quả A1, Mục 6.9); có test tự động. Chạy thật các bài đến database và web | Không | Chạy gói trên hai công cụ; xem `quality` |

**Bước 1b.8 chia nhỏ (chủ dự án chốt các lựa chọn ngày 19/10/2026):** mỗi bước nhỏ làm riêng, kiểm thử, báo cáo, chờ duyệt (Mục 10.0).
* **1b.8a** ✅ `manual export` (gói việc, prompt **full-1.5.0**: tên file đầy đủ, **tối đa 8 mục** mỗi loại ở phần thảo luận, mỗi đối tượng phải có câu trích). **1b.8b** ✅ `manual check`. **1b.8c** ✅ `manual import --all`. **1b.8d** ✅ máy đối chiếu dung thứ gạch nối cuối dòng. **1b.8e** ✅ nâng `compare` và `quality`. **1b.8f** ✅ chạy thật các bài thư mục "1 - Social Media Marketing Ethics" qua Codex đến database và web local.
* **Bản Gemini của cùng bài bị thay bởi bản Codex** khi import: sao lưu database (`pg_dump`) trước, in bảng tóm tắt trước khi ghi; dòng đã khóa bằng sửa tay được giữ; bản Gemini vẫn nằm trong lịch sử trích xuất.
* Gói việc ở `C:\Projects\Research Data Packets` (biến `PACKETS_DIR`), ngoài repo; tên nhóm lệnh giữ là `manual`.

### 📍 Giai đoạn 3a: Web dùng thật trên máy (local, nhóm *Must*) ✅ (đóng 20/10/2026)
Chủ dự án là người dùng chính, nên **web chạy local với Supabase local đã đủ để dùng hằng ngày**. Cloud và Vercel chỉ cần khi chia sẻ công khai.
1. `apps/web` chạy local, đọc Supabase local; làm các hạng mục nhóm **Must** ở bảng MoSCoW (Giai đoạn 3b).
2. (Tùy chọn) Nút ✎ sửa trực tiếp cho quản trị (Mục 6.7); trường đã sửa được khóa theo khóa tự nhiên, không bị ghi đè khi trích xuất lại.
3. Chủ dự án **bắt đầu dùng thật cho nghiên cứu**: thêm bài vào Zotero Inbox, hệ thống tự xử lý; chủ dự án chỉ dùng kết quả và ghi lại góp ý giao diện.
* **Bàn giao:** web local dùng được cho Relationship Search, Split-Screen, xem PDF, xuất Excel. **Kết quả 3a.6 (20/10/2026):** làm lại 3 bài Gemini cũ bằng Codex (Serial Mediation, Ethical Brand, Green Purchase; 0 vòng sửa, số phút không đo): ⚠ 28→29, 17→4, 25→17; khung tô sáng định vị 61% / 100% / 76% số trường có câu trích. Một câu hỏi thật (Green perceived value → Green purchase intentions) được đánh giá hữu ích. Kho hiện 9 bài Codex + 12 bài Gemini; góp ý sau khi dùng nhiều ghi ở `docs/usage-log.md`. Việc còn treo: dòng tổng hợp "0 bài" khi mọi kiểm định đều ⚠; số trong hình không có khung; 12 bài Gemini cũ chưa làm lại.

**Danh sách bước của Giai đoạn 3a** (chủ dự án duyệt ngày 20/10/2026; quy trình theo Mục 10.0):

| Bước | Nội dung | Cần chủ dự án |
| :--- | :--- | :--- |
| **3a.1** ✅ | **Relationship Search làm trang chủ** (Mục 8.2b): Biến A ↔ Biến B, chiều, vai trò trực tiếp / trung gian / điều tiết; thanh tổng hợp "trong kho" (số bài, Study, kiểm định; kết quả giả thuyết; chiều tác động; số kiểm định ⚠ không được tính); danh sách nhóm theo bài; bộ lọc; URL chia sẻ được; trạng thái trống; danh sách bài chuyển sang `/library`. **Tìm theo tên biến tác giả dùng** (khái niệm chuẩn dùng thêm khi đã ánh xạ). Đọc qua quyền của khách (không thấy trường ẩn) | Dùng thử |
| **3a.2** ✅ | Split-Screen: tab (Tổng quan, Lý thuyết, Study & Mẫu, Đo lường, Kết quả, Tương quan, Đóng góp), bảng "Vì sao ✓", huy hiệu theo phần, thanh chia kéo được | Dùng thử |
| **3a.3** ✅ | Tô sáng câu / ô bảng trong PDF khi bấm một giá trị (pdf.js). Vị trí tính ở worker lúc đăng (cột `extracted_fields.highlight`), trình duyệt chỉ vẽ; không định vị được thì mở đúng trang, không vẽ khung và nói rõ | Dùng thử |
| **3a.4** ✅ | Xuất Excel cho đúng tập kết quả đã lọc (cột huy hiệu, số trang in, tuyên bố trách nhiệm); Word APA 7 để 3b | Mở file thử |
| **3a.5** ✅ | Xem và tải PDF theo quyền: chủ dự án tải mọi bài; quy tắc cho khách (OA có giấy phép mở) làm đủ ở Giai đoạn 2 | — |
| **3a.6** ✅ | Dùng thật cho nghiên cứu: thêm bài (Zotero → Codex → import), ghi góp ý giao diện | Góp ý |

* **Quyết định đã chốt ngày 20/10/2026:** tìm theo tên biến tác giả dùng (chỉ 4/410 đường dẫn đã ánh xạ về khái niệm chuẩn); Relationship Search là trang chủ; tô sáng PDF làm sau 3a.1 và 3a.2; **đăng nhập quản trị và giới hạn tốc độ theo IP để đến Giai đoạn 2 / 3b** (web local một người dùng, `/admin/quality` đã khóa chỉ chạy local); dùng kho hiện có (21 bài: Gemini + Codex trộn, huy hiệu phân biệt nguồn), thêm bài khi dùng thật.

### 📍 Giai đoạn 2: Đám mây & Đồng bộ hai chiều
1. Supabase `prod` (slot cloud còn lại): áp dụng migrations đã thử trên local; index, RLS (khách chỉ đọc, không đọc được trường bị ẩn; chỉ tài khoản quản trị được ghi), materialized views.
   * **Đã làm (23/10/2026):** 2.1 project Supabase prod, RLS kiểm bằng khóa khách; 2.2a–b bucket R2 private, token chỉ đọc cho web, presigned URL 5 phút; 2.2c Unpaywall và `license_source`; 2.3 nạp 36 bài từ local lên prod; 2.4 sao lưu hằng đêm lên R2 (đã thử phục hồi); 2.4b `backup-files`. Chi tiết và kết quả thử từng bước: [docs/step-log.md](docs/step-log.md). **Chưa làm:** ghi ngược Zotero, hỏi lại Unpaywall định kỳ, đưa bài mới từ local lên prod bằng một lệnh.
2. Bucket R2 private, CORS cho pdf.js; Unpaywall + `license_source` gán quyền truy cập PDF (Mục 7, D14).
3. Bước S8–S11: chuẩn hóa khái niệm, upload R2, publish, **ghi ngược Zotero** (tag + child note; bật quyền ghi cho API key Zotero ở bước này).
4. GitHub Actions (Mục 9.3): `pg_dump` hằng đêm lên R2; ping giữ Supabase hoạt động; kiểm tra bài bị rút hằng tháng (**chưa làm**, Mục 9.3).
5. Token R2 phân quyền: token **chỉ đọc** cho web, token **đọc/ghi** chỉ cho worker; mỗi token giới hạn trong bucket của dự án.
* **Bàn giao:** một lệnh `pnpm worker sync` đưa bài từ Zotero lên cloud và ghi kết quả ngược về Zotero.

**Đăng nhập quản trị và giới hạn tốc độ (chủ dự án duyệt 23/10/2026, 6 bước A.1 đến A.6, làm lần lượt):** A.1 cấu hình Supabase Auth và tạo tài khoản chủ · A.2 đăng nhập trên web bằng link email (`@supabase/ssr`, `getOwner()` kiểm phiên phía máy chủ và email cho phép; lối tắt máy dev giữ nguyên) · A.3 chính sách RLS "chủ đọc mọi hàng" và chuyển `/admin/quality` sang phiên của chủ · A.4 PDF cho chủ qua phiên, nút Đăng nhập, Đăng xuất · A.5 giới hạn tốc độ theo IP (bộ giới hạn sau một giao diện, kho đếm bằng bộ nhớ, gắn Upstash khi lên Vercel; băm IP, giữ tối đa 24 giờ; 429 kèm `Retry-After`) · A.6 thử thật trên prod rồi đóng D2.
   * **Đã làm A.1–A.6 (23/10/2026):** Supabase Auth tắt tự đăng ký, tài khoản chủ duy nhất; đăng nhập bằng link email (`/login`, `getOwner()`); chính sách RLS "chủ đọc mọi hàng" chỉ SELECT; PDF cho chủ qua phiên và bộ e2e chế độ production; giới hạn tốc độ theo IP; thử thật trên prod và đóng D2. Chi tiết: [docs/step-log.md](docs/step-log.md). **Chưa làm:** Turnstile cho trang đăng nhập.

### 📍 Giai đoạn 3b: Hoàn thiện Web MVP
Nhóm *Must* đã làm ở Giai đoạn 3a; giai đoạn này làm nhóm *Should* / *Could* và chỉnh giao diện **dựa trên trải nghiệm dùng thật** của chủ dự án (thay cho bước prototype riêng). Nhờ 2–3 đồng nghiệp / NCS dùng thử bằng tác vụ thật trước khi mở công khai.

**Ưu tiên theo MoSCoW** (làm xong nhóm *Must* là có bản dùng được):

| Mức | Hạng mục |
| :--- | :--- |
| **Must** ✅ | Relationship Search làm trang chủ; trang chi tiết Split-Screen; xem và tải PDF theo quyền; xuất Excel; đăng nhập quản trị cho chủ dự án; giới hạn tốc độ theo IP |
| **Should** | Ma trận Master-Detail + Word APA 7 ✅; đầy đủ facet của Thư viện ✅; Báo lỗi có Turnstile (chưa làm); trang "Giới thiệu & cách đọc dữ liệu" ✅ |
| **Could** | Saved views (lưu trong trình duyệt; chưa làm); copy câu tổng hợp ✅; hướng dẫn nhanh ✅ |
| **Không làm trong MVP** | Heatmap, tìm kiếm ngữ nghĩa, tải ZIP, bộ sưu tập theo tài khoản. *(Evidence Map và giao diện tiếng Anh đã làm sớm hơn dự kiến ở P5, 25/10/2026.)* |

1. `apps/web` dùng chung `packages/schema`; quy chuẩn hiển thị số liệu APA (8.1).
   **Truy cập (D2):** khách xem không cần đăng nhập; **chỉ chủ dự án có tài khoản** (Supabase Auth, magic link, tắt tự đăng ký) để vào `/admin`, sửa dữ liệu trực tiếp và tải PDF không OA. **Quy tắc hiển thị:** web hiển thị mọi dữ liệu kèm huy hiệu (✓ đã kiểm chứng tự động, ★ đã sửa / xác nhận, ⚠ AI chưa kiểm chứng, gồm cả trường T3). Trường **không khớp PDF** hoặc có lỗi nghiêm trọng bị **ẩn với khách**, chỉ hiện cho quản trị.
2. Thư viện lọc đa chiều (8.2).
3. **Relationship Search** (8.2b): tìm theo cặp biến, chiều và vai trò quan hệ; lọc theo kết quả giả thuyết và chiều tác động; xuất bảng; chia sẻ URL; cho nhập tự do.
4. Split-Screen Evidence Workspace (8.3), có nút ✎ **sửa trực tiếp** cho quản trị.
   **Xem và tải PDF gốc** theo quyền (Mục 7, 7.1): presigned URL từ R2, tên tệp dễ đọc, giới hạn tốc độ theo IP.
5. Ma trận Master-Detail + xuất Word APA 7 / Excel (8.4).
6. Trang "Giới thiệu & cách đọc dữ liệu" (8.9).
7. **Hướng dẫn nhanh** trên trang chủ cho khách lần đầu: 3 tác vụ mẫu (tìm quan hệ giữa hai biến, mở bằng chứng trong PDF, xuất bảng).

### 📍 Giai đoạn 3c: Không gian Tra cứu Scopus/WoS cho Social Media Marketing (đề xuất & duyệt 06/12/2026)
Hợp nhất Trang chủ (`/`) và Thư viện thành **một Không gian Tra cứu Scopus/WoS duy nhất** trên nền full-screen, khai thác toàn bộ các trường học thuật đã có trong Supabase (`prod`) mà chưa đưa lên bộ lọc:
* **3c.1** Tầng dữ liệu & bộ lọc sâu 6 tầng (`apps/web/lib/data.ts`, `apps/web/lib/discovery.ts`): bổ sung lý thuyết (`theory` + `application_role`), kỹ thuật phân tích (`analysis_method`: PLS-SEM, CB-SEM, PROCESS, ANOVA…), thiết kế thời gian (`time_design`), kiểm soát sai lệch (`cmb_statistical` / `cmb_weak_only`), cỡ mẫu `N`, loại khoảng trống (`gap_type`), miền khái niệm SMM (`constructs.domain`), hỗ trợ chọn (`include`) và loại trừ (`exclude`), cùng hàm đọc Ngân hàng Thang đo (`measurements`). Có unit test đầy đủ.
* **3c.2** Hợp nhất `/` thành Không gian Tra cứu 2 cột Full-screen: cột trái **Deep Facets 6 tầng** (có số đếm ngữ cảnh + chọn/loại trừ) + thanh truy vấn đa trường + chuyển đổi 4 góc nhìn (*Bài báo · Kiểm định · Thang đo · Ma trận*). Mặc định mở góc nhìn `Bài báo` khi duyệt kho, tự chuyển sang `Kiểm định` khi tìm `Biến A ↔ Biến B`; giữ `/library` và `/matrix` làm đường dẫn tương thích.
* **3c.3** Góc nhìn **Ngân hàng Thang đo (`Thang đo`)** so sánh định nghĩa, nguồn gốc, số item, `Reflective`/`Formative`, α/CR/AVE kèm link nhảy đúng trang PDF; thêm **Pivot Tags** bấm được trên trang `/papers/[id]`.
* **3c.4** **Giỏ Nghiên cứu (`Marked List`)** lưu trình duyệt + xuất Word APA 7 / Excel / RIS / BibTeX cho riêng tập bài đã chọn + **Phân tích nhanh (`Analyze Results`)** trên tập đang lọc.

### 📍 Giai đoạn 3d: Nâng cấp Toàn diện Ma trận Tổng hợp & Gap Studio (`/matrix`, chốt 06/12/2026)
Tách `/matrix` thành **Bàn làm việc Ma trận Tổng hợp & Phát hiện Khoảng trống** (giữ nguyên đường dẫn `/matrix` và dùng chung bộ lọc 6 tầng):
* **M.1** Tầng dữ liệu Ma trận mở rộng (`apps/web/lib/matrix.ts`, `apps/web/lib/data.ts`, `apps/web/lib/discovery.ts`): bổ sung tạp chí & quartile, lý thuyết chuẩn hóa (bỏ `mentioned` mặc định), sơ đồ biến `IV → Med/Mod → DV`, kỹ thuật phân tích & CMB, câu hỏi/kết luận (`paper_summaries`), gap/đóng góp/hạn chế (`paper_statements`), đơn vị dòng `Bài` / `Study`, lọc cặp `Biến A ↔ Biến B` ngay trên Ma trận, sắp xếp/nhóm dòng và tính Ma trận giao thoa 2 chiều. Kèm unit test đầy đủ.
* **M.2** Giao diện Bảng Ma trận Thế hệ mới & Presets Cột: ngăn lọc 6 tầng thu gọn được (drawer trên mobile/tablet, sửa lỗi tràn chữ VI), `sticky` 2 chiều (`thead` + cột đầu), 4 Preset cột (*Tổng quan · Lý thuyết & Mô hình · Phương pháp & CMB · Khoảng trống & Hướng nghiên cứu*) + *Tùy chọn cột / Saved Views*, sắp xếp cột, gom nhóm dòng, mở/đóng tất cả kiểm định, checkbox `Giỏ nghiên cứu`, nút `Copy câu` trong bảng kiểm định mở rộng, và giao diện thẻ cho mobile.
* **M.3** Chế độ **Ma trận Giao thoa 2 Chiều (`Cross-Tab Gap Matrix`)**: chọn trục Hàng × Cột (*Lý thuyết, Miền SMM, Thiết kế, Quốc gia, Kỹ thuật phân tích, Thập niên, Loại Gap*), tô màu mật độ + tỷ lệ `✓ ủng hộ`, làm nổi bật ô trống (`0` bài), bấm vào ô để lọc ngược sang bảng tổng hợp chi tiết.
* **M.4** Bộ Xuất bản Ma trận: nâng cấp `/matrix/word` xuất Word APA 7 động theo Preset/cột đang chọn (kèm tên lý thuyết chuẩn hóa) và bổ sung `/matrix/excel` xuất Excel 4 sheets (*Synthesis Matrix · Studies & Rigor · Hypothesis Tests · Scales*). Kèm unit test và e2e test.

### 📍 Giai đoạn 3e: Nâng cấp Toàn diện Trang Khái niệm & Đo lường (`/concepts` & `/concepts/[id]`, chốt 07/12/2026)
Nâng cấp `/concepts` từ bảng tĩnh P3.4 thành **Construct & Measurement Studio** (Mục 8.5), khai thác toàn bộ dữ liệu định nghĩa, thang đo (`items[]`, `α/CR/AVE/HTMT`), cấu trúc bậc cao và tương quan trong Supabase:
* **C.1** Tầng dữ liệu Khái niệm & Đo lường mở rộng (`apps/web/lib/concepts.ts`, `apps/web/lib/data.ts`, bảng phụ đề thuật ngữ tiếng Việt cho 41 khái niệm chuẩn): bổ sung `domain`, `parent_construct_id`, `definition_source`, `RETIRED_ALIASES`; chuẩn hóa bộ đếm kiểm định theo vai trò (`IV`, `DV`, `Med`, `Mod`) và huy hiệu (`✓/★` vs `⚠/◇`, loại `control`); gom thang đo + `items[]` + định nghĩa gốc từ `measurements`, lý thuyết đi kèm, tương quan/thực nghiệm, cảnh báo Jingle–Jangle và danh sách biến mở rộng chưa gộp (`Unmapped Variables`). Kèm unit test đầy đủ.
* **C.2** Giao diện Danh mục `/concepts` Thế hệ mới: thanh tổng quan độ phủ Ontology, tìm kiếm tức thì, lọc 4 miền nghiên cứu, **2 góc nhìn chính** (*Khái niệm chuẩn — gom nhóm các khái niệm gần nhau/cùng miền & cây Cha–Con* và *Biến mở rộng chưa gộp trong kho*), giữ nguyên 100% tên & định nghĩa chuẩn bằng tiếng Anh học thuật kèm **phụ đề thuật ngữ tiếng Việt ngắn** khi ở chế độ `VI`, sửa cuộn kép với `thead` `sticky` và giao diện thẻ trên mobile.
* **C.3** Trang Hồ sơ Khái niệm `/concepts/[id]` đầy đủ theo Mục 8.5: Construct Passport, hộp ranh giới khái niệm & cảnh báo Jingle–Jangle (`RETIRED_ALIASES` + họ hàng chưa gộp + đa dạng đo lường), **Mạng quan hệ 3 cột** (*Tiền tố → Khái niệm → Hệ quả*, kèm Trung gian/Điều tiết & lý thuyết đi cùng), bảng đối chiếu **Định nghĩa gốc & Ngân hàng Thang đo** (kèm câu hỏi `items[]` và link mở đúng trang PDF), dữ liệu tương quan/thực nghiệm, và xuất **Word APA 7 / Excel** hồ sơ khái niệm.
* **C.4** Liên thông toàn hệ thống (`/`, `/matrix`, `/map`, `/papers/[id]`): lọc đúng tab `Thang đo` theo `?a=`/`?b=`, sửa gợi ý trạng thái trống khi tìm 1 biến, nhảy thẳng tới kết quả không bị khuất bởi facets, gắn link chip khái niệm chuẩn từ trang bài báo và Evidence Map về `/concepts/[id]`. Kèm unit test và e2e test.

### 📍 Giai đoạn 3f: Nâng cấp Toàn diện Bản đồ Bằng chứng & Mạng Định danh (`/map`, chốt 07/12/2026)
Nâng cấp `/map` từ bảng HTML tĩnh P5.4 thành **Evidence Map & Nomological Gap Studio** (Mục 8.7–8.8), giữ trục chuẩn 41 khái niệm chuẩn và mở khóa dữ liệu trung gian, điều tiết, ma trận tương quan `r`, ô điều kiện thực nghiệm `condition_cells` và `gap_type` / `future_directions` / `problematization_hint`:
* **E.1** Tầng dữ liệu Bản đồ Mở rộng (`apps/web/lib/evidence-map.ts`, `apps/web/lib/forest.ts`, `apps/web/lib/data.ts`): hỗ trợ lọc theo 4 miền cho IV/DV, lớp bằng chứng (trực tiếp, trung gian, điều tiết, tất cả, tương quan gốc `r`), gộp chiều thành phần vào khái niệm bậc cao (`parent_construct_id`), hiện cả khái niệm chuẩn chưa có bài; tính Fisher's *z* & khoảng tin cậy 95% từ `r` và `n`; tính Cohen's *d* mô tả từ các cặp `condition_cells` (`M, SD, n`); tự động phát hiện 3 nhóm khoảng trống (*cặp đồng hiện/tương quan chưa kiểm định đường dẫn*, *cặp kết quả mâu thuẫn*, *cặp thiếu cơ chế trung gian/điều tiết*) và tổng hợp *gap/problematization* từ các bài. Kèm unit test đầy đủ.
* **E.2** Giao diện Heatmap 2D Sticky Thế hệ mới & Ngăn Soi Cặp Quan hệ Tại chỗ (`apps/web/app/map/`): sửa lỗi mất `thead` khi cuộn, lỗi tràn cột trái trên mobile (chuyển sang bộ chọn + danh sách thẻ trên `< 768px`), sửa ngược màu chú giải trắng/xám, ô tự giao `X → X` gạch chéo; bấm ô mở **Ngăn soi chi tiết bên phải `/map`** (Forest plot `r` từ ma trận tương quan, bảng hệ số `β` tách theo `estimate_type` kèm `model_covariates`, khung Cohen's *d* mô tả, phân nhóm bối cảnh kèm ghi chú *"So sánh mô tả, không phải kiểm định moderator"*, trung gian/điều tiết và link mở PDF).
* **E.3** Góc nhìn **Đồ thị Mạng Định danh (Nomological Network SVG)** dạng sơ đồ luồng phân tầng (*Tiền tố → Trung gian → Hệ quả*, kèm điều tiết và chế độ chọn tâm điểm 1–2 bước) & **Bàn Phát hiện Khoảng trống / Problematization** (Mục 8.8).
* **E.4** Xuất **CSV chuẩn cho `metafor` / `metaSEM` (R) & JASP** (cặp tương quan `r`, `n`, `fisher_z`, `vi_z`, `citekey`, `study_label`, `printed_page`, `release_id`) + liên thông hai chiều từ `/` và `/concepts/[id]` sang `/map`. Kèm unit test và e2e test.

### 📍 Giai đoạn 4: GitHub & Triển khai Vercel
**Danh sách bước (chủ dự án duyệt 23/10/2026, cùng bốn mặc định: vùng Singapore, lên bằng `*.vercel.app` trước, noindex tạm, CI chỉ lint, type-check, test đơn vị và build trước):** 4.1 chuẩn bị mã · 4.2 tài khoản Vercel và Upstash, dự án (Root Directory `apps/web`, vùng `sin1`; nhớ đặt `ENABLE_EXPERIMENTAL_COREPACK=1` vì `packageManager` là pnpm 12) · 4.3 biến môi trường production (không đưa mật khẩu database hay khóa quản trị lên Vercel) · 4.4 bản chạy đầu trên `*.vercel.app` (thêm địa chỉ vào CORS R2 và cấu hình Auth Supabase, chạy lại bộ kiểm A.6, kiểm `TRUST_PROXY` và 429 thật) · 4.5 bảo vệ GitHub (branch protection, secret scanning, push protection) · 4.6 thống kê không cookie · 4.7 đo hiệu năng thật · 4.8 tên miền thật và kênh liên hệ gỡ bỏ.
* **Đã làm (23–25/10/2026):** 4.1–4.8 (chuẩn bị mã, Vercel và Upstash, biến môi trường, bản chạy đầu, bảo vệ nhánh, thống kê không cookie, đo hiệu năng, địa chỉ gỡ bài, giữ `vercel.app`); P1 (metadata, tóm tắt trung thực, "Kho này gồm gì", đầu trang bài); tìm theo một khái niệm; P2 (N, SE/CI, loại ước lượng, bộ lọc, sắp xếp); P3 (khái niệm chuẩn 1.1.0, trang `/concepts`); P4 (bản dữ liệu, trích dẫn công cụ, CSV/RIS/BibTeX, liên kết cố định); đổi chính sách PDF; P5 (bản đồ bằng chứng, biểu đồ rừng, bản tiếng Anh); các góp ý trang bài và kết quả tìm kiếm. Chi tiết và kết quả thử từng bước: [docs/step-log.md](docs/step-log.md).
1. Kết nối Vercel với GitHub theo Mục 9.5 (Root Directory, Ignored Build Step, branch protection, biến môi trường tối thiểu).
2. GitHub Actions: `ci.yml` ✅ và `regression.yml` (chưa làm) (Mục 9.3); bật secret scanning + push protection.
3. Đo hiệu năng thực tế (trang < 0,8 s; lọc < 200 ms p95); bật thống kê truy cập không cookie (Cloudflare Web Analytics hoặc Vercel Analytics) để theo dõi mức sử dụng: số lượt Relationship Search, số lần mở bằng chứng trong PDF, số bảng được xuất.

### 📍 Giai đoạn 5: Lớp tổng hợp tri thức
1. Rà ánh xạ khái niệm chuẩn quy mô lớn (sửa hàng loạt các ánh xạ sai trên trang quản trị). *(Đã làm lô đầu ở P3: danh sách chuẩn 1.1.0, `pnpm worker map-labels`.)*
2. Trang Khái niệm (8.5) ✅ (`/concepts`, P3.4) và Trang Lý thuyết (8.6, chưa làm).
3. Quy trình vận hành "1 thao tác": thêm bài vào Zotero Inbox → `pnpm worker sync` → dữ liệu hiển thị trên web và trong Zotero.

### 📍 Giai đoạn 6: Phân tích nâng cao (khi kho có > 300 bài)
1. Evidence Map (8.7) ✅ (`/map`, P5.4) và xuất dữ liệu cho `metafor` / `metaSEM` (CSV giá trị gốc đã có ở P4.3; định dạng riêng cho hai gói này chưa làm).
2. Mạng quan hệ & Heatmap khoảng trống (8.8).
3. Tìm kiếm ngữ nghĩa (pgvector) kết hợp từ khóa.
4. Tải nhiều bài dạng ZIP qua Cloudflare Worker (7.1).
5. Mở rộng sang miền nghiên cứu thứ hai; bài tiếng Việt; nhánh trích xuất cho bài định tính / khái niệm. *(Giao diện tiếng Anh đã làm ở P5.)*

### Ngoài phạm vi MVP / hoãn lại
* **Số liệu chỉ có trong hình** (sơ đồ SEM, biểu đồ): lớp chữ của PDF không có số nên máy không đối chiếu được; các trường đó **vẫn ẩn hoặc ⚠** (chủ dự án chốt 20/10/2026, giữ nguyên quy tắc huy hiệu). Hai hướng đã cân nhắc và hoãn: nhãn "đọc từ hình, cần đối chiếu" thay vì ẩn (đổi quy tắc huy hiệu), và đọc ảnh bằng AI để kiểm chứng. Xét lại khi có số liệu về mức phổ biến của bài dựa vào hình (bài `satisfaction`: 15/51 đường dẫn từ Figure 2).
* Trích xuất sâu bài định tính, bài khái niệm, bài tổng quan; bài tiếng Việt.
* Tìm kiếm ngữ nghĩa trước khi có vài trăm bài.
* Evidence Map trước khi lớp khái niệm chuẩn ổn định và có đủ ma trận tương quan.
* OCR tự động cho PDF scan. *(Hiện có lệnh chạy tay `pnpm worker ocr --paper X`, Tesseract trên máy; chưa chạy tự động trong luồng nạp bài.)*
* Tài khoản người dùng cho khách, bộ sưu tập theo tài khoản (8.10).

### 10.1. Lịch dự kiến (5–10 giờ/tuần, trung bình ~7,5 giờ)

Chủ dự án **không mã hóa, không duyệt** (công cụ tham khảo, người dùng tự đối chiếu với bài gốc). Thời gian dưới đây là thời gian của chủ dự án để **làm việc cùng Claude Code** (giao việc, xem kết quả, xác nhận, cài đặt tài khoản / khóa API) và ra quyết định. Lịch theo tuần phụ thuộc chủ yếu vào khối lượng phát triển mà Claude Code làm trong các phiên đó.

| Giai đoạn | Việc chính của chủ dự án | Giờ ước tính | Tuần |
| :--- | :--- | :--- | :--- |
| 0 | Cài Docker, tạo tài khoản / khóa API (GitHub, Supabase, Gemini, Zotero), xem bộ khung chạy được, đọc lướt codebook | ~10–14 | 1–4 |
| 1 | Làm việc cùng Claude Code dựng pipeline; xem báo cáo chi phí 5 bài đầu | ~8–10 | 5–6 |
| 1b | Xem bảng tỷ lệ ✓ / ⚠; đồng ý trần ngân sách | ~2–3 | 7 |
| 3a | Dùng web local cho nghiên cứu thật; ghi góp ý giao diện | ~6 | 8–9 |
| 2 | Tạo bucket R2, project Supabase `prod`; kiểm tra đồng bộ cloud | ~4 | 10 |
| 3b | Góp ý hoàn thiện Web, nhờ 2–3 người dùng thử | ~6 | 11–12 |
| 4 | Kết nối Vercel, kiểm tra web công khai | ~3 | 13 |
| **Dùng được trên máy** | | | **từ tuần 8 (khoảng đầu tháng 12/2026)** |
| **Web MVP công khai** | | **~40–46 giờ** | **khoảng 3 tháng (giữa tháng 1/2027)** |

* **Thực tế:** nhanh hơn lịch dự kiến nhiều; dùng được trên máy từ 20/10/2026 và web công khai từ 23/10/2026 (bảng trên giữ lại để đối chiếu).
* Giai đoạn 5–6 lên lịch sau khi Web MVP được dùng thực tế.
* Sau khi vận hành: chủ dự án chỉ cần thêm bài vào Zotero; không có công việc duyệt định kỳ. Kiểm tra bài bị rút **chưa có** (dự kiến chạy tự động hằng tháng, Mục 9.3); trước khi có, người dùng tự kiểm trạng thái rút bài ở trang nhà xuất bản. Người dùng tự đối chiếu với bài gốc khi dùng dữ liệu.

---

## 13. CÁC QUYẾT ĐỊNH ĐÃ CHỐT

Mọi quyết định dưới đây đã chốt. Quyết định mới thêm một dòng vào bảng và ghi vào CHANGELOG.

| # | Quyết định | Ảnh hưởng đến | Đề xuất | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| D1 | Miền nghiên cứu khởi đầu | Codebook, khái niệm chuẩn (1.3, 5.3, 6.1) | Social media marketing, branding, ethics, hành vi khách hàng | ✅ Đã chốt |
| D2 | Đối tượng truy cập Web | Auth, RLS, bản quyền, Vercel (7, 8.10) | **Công khai**: ai có URL đều xem được, không cần đăng nhập; chỉ chủ dự án có tài khoản quản trị. Mục đích: công cụ cá nhân, chia sẻ công khai | ✅ Đã chốt (sửa ở v3.5); **✅ làm xong và thử thật 23/10/2026** (bước A.1 đến A.6, Giai đoạn 2): đăng nhập bằng link email, tắt tự đăng ký, quyền đọc của chủ qua RLS, giới hạn tốc độ theo IP |
| D3 | Người mã hóa thứ hai | — | Không cần | ⛔ Không áp dụng (v3.5) |
| D4 | Thư viện Zotero dùng cho dự án | Cấu hình API, chia sẻ PDF (3) | **Thư viện cá nhân**, bài dự án trong collection `Research Data`; worker chỉ đọc/ghi trong collection này (xem 3.3) | ✅ Đã chốt |
| D5 | Repository GitHub: tên, private / public | Giai đoạn 4 | `research-data`, **public**; chỉ chứa mã nguồn, không có dữ liệu có bản quyền (rủi ro 12, 12b) | ✅ Đã chốt |
| D6 | Ngân sách Gemini | `GEMINI_BUDGET_LIMIT` (4.3) | **25 USD cho pilot** (nâng từ 10 lên 20 rồi 25 USD ngày 19/10/2026), dùng để đo đơn giá thật, chạy thử khoảng 20 bài và so Pro với Flash; trần hằng tháng chốt sau Giai đoạn 1b. Lý do nâng: đo thật trên 5 bài (đồng bộ) cho trung bình 0,88 USD/bài (0,29–2,16; bài nhiều Study đắt gấp đôi ước tính), và khoảng 5,5 USD trong 10 USD đầu bị lãng phí do sự cố (Docker sập, chạy trùng) nên 10 USD không đủ cho 20–30 bài. Nâng lên 25 USD khi bắt đầu 1b: đã chi 13,94 USD cho 12 bài, còn 11,06 USD cho khoảng 11 bài thực nghiệm thêm (0,4–0,6 USD/bài Batch, bài nhiều Study đến 2,5 USD) và so sánh Flash (~1 USD) | ✅ Đã chốt (pilot, đã nâng); 20/10/2026: Gemini chỉ còn là dự phòng, không đặt trần hằng tháng, chạy thêm chỉ khi chủ dự án đồng ý |
| D7 | Thời gian dành cho dự án mỗi tuần | Mốc thời gian của lộ trình (10) | 5–10 giờ/tuần; xem lịch dự kiến ở Mục 10.1 | ✅ Đã chốt |
| D9 | Cách bảo đảm chất lượng | Mục 6 | **Công cụ tham khảo**: một lượt trích xuất + máy đối chiếu với PDF + huy hiệu; người dùng tự đối chiếu với bài gốc; không có bộ bài chuẩn hay bộ đối chứng | ✅ Đã chốt (sửa ở v3.8) |
| D8 | Tên dự án / tên miền web | Giao diện, Vercel, R2 custom domain | Tên "Research Data" + địa chỉ `research-data-five.vercel.app`; **không mua tên miền riêng lúc này** (chủ dự án chốt 25/10/2026, bước 4.8). Muốn đổi sau thì thêm tên miền ở Vercel, cập nhật `site_url` và Redirect URL của Supabase Auth, CORS của R2 | ✅ Đã chốt |
| D10 | Giấy phép mã nguồn (repo public) | File `LICENSE` | **MIT** | ✅ Đã chốt |
| D11 | Nơi chạy Web: Vercel hay Cloudflare Workers | Giai đoạn 3–4, Mục 3A | **Vercel** cho Web; **Cloudflare** cho R2, Turnstile, thống kê truy cập, tên miền; Workers chỉ cho tải ZIP sau này | ✅ Đã chốt |
| D12 | Gói Cloudflare đang dùng | Giới hạn Workers / R2 / Access | **Free**; nâng cấp khi chạm một trong các ngưỡng: R2 > 10 GB hoặc vượt hạn mức thao tác miễn phí; Workers > 100.000 request/ngày hoặc vượt giới hạn CPU khi ghép ZIP (Workers Paid); Access > 50 người dùng | ✅ Đã chốt |
| D13 | Không dùng Docker Desktop; giữ Supabase cloud | Giai đoạn 0–1, Mục 2, vận hành | **Sửa 06/12/2026:** giữ **Supabase cloud** (không chuyển Firebase), **ngừng dùng Docker Desktop / Supabase local**. Khi phát triển trên máy: `apps/web` đọc Supabase `prod` bằng khóa `anon` chỉ đọc (RLS chặn ghi), kiểm thử giao diện trên `localhost:3000` hoặc Vercel Preview; mọi thao tác ghi / migration lên `prod` luôn sao lưu trước. *(Trước đó ở Giai đoạn 0–2 dùng Docker Desktop + Supabase local.)* | ✅ Đã chốt (sửa 06/12/2026) |
| D14 | Chính sách tải PDF trên web công khai | Mục 7, 7.1 | Khách: **xem PDF của mọi bài** (chủ dự án quyết định 25/10/2026, thay cho quy tắc cũ chỉ xem bài OA) nhưng **chỉ tải bài OA có giấy phép mở**; bài không mở: không có nút tải, không có liên kết sang trình xem của trình duyệt (vì có nút Lưu), tải trực tiếp bị từ chối 403. Chủ dự án: tải mọi bài | ✅ Đã chốt (sửa 25/10/2026) |
| D15 | Model làm trọng tài | — | Không còn trọng tài trong v3.8 (chỉ một lượt trích xuất). Nếu sau này bật lại thì dùng Gemini | ⛔ Không áp dụng (v3.8) |
| D16 | Nguồn trích xuất (thứ tự ưu tiên từ 22/10/2026: tác tử Claude → Codex → Antigravity → Gemini API; xem CLAUDE.md và Mục 6.11) | Mục 4.5, 6.9, bước 1b.7–1b.8 | **Chủ dự án đổi hướng 19/10/2026 (chi phí Gemini API cao): nguồn chính là Codex / Antigravity** (ChatGPT web cho bài có bảng dạng ảnh) đọc PDF theo gói việc do hệ thống xuất và trả JSON; **Claude Code nhập (`manual import`), kiểm tra, publish lên web**; đi qua cùng các lớp đối chiếu và huy hiệu; `model_name` = `manual:<công cụ>:<model>`, không tính vào ngân sách D6. **Gemini API là dự phòng** (đã dựng sẵn, trần D6). Điều kiện: thử khả thi 1b.7 đạt tiêu chí Mục 6.9, chưa đạt thì dừng hỏi chủ dự án | ✅ Đã chốt hẳn (20/10/2026, bước 1b.6): **Codex là nguồn chính**; Antigravity hoãn thử lại với model mạnh |
