# Kiến trúc & Công nghệ

> Tài liệu này tách từ `PROJECT_PLAN.md` (v3.9) ở bước 0.9. Số mục giữ nguyên như kế hoạch gốc,
> nên mọi tham chiếu dạng "Mục x.y" trong dự án vẫn đúng. Mục lục chung: [PROJECT_PLAN.md](../PROJECT_PLAN.md#mục-lục-tài-liệu).

## 2. KIẾN TRÚC HỆ THỐNG VÀ LUỒNG DỮ LIỆU (DATA ARCHITECTURE 3.3)

```
[1. Nguồn tài liệu]
  ├─ Zotero (nguồn chính): collection "Research Data/Inbox" hoặc tag  rd:queue
  └─ Thư mục raw_papers/ (dự phòng cho tệp chưa có trong Zotero)
                       │
                       ▼
[2. Claude Code Resumable Batch Worker (Node.js + TypeScript, chạy local)]
  ├─ S1  ingest         : đồng bộ tăng dần từ Zotero (?since=<version>), tải PDF, SHA-256, loại trùng (hash + DOI + Zotero key)
  ├─ S2  metadata       : Crossref theo DOI (ưu tiên) → Zotero (dự phòng); Unpaywall → trạng thái OA; SJR/ABS/ABDC;
  │                       trạng thái rút bài (Crossref / Retraction Watch); cảnh báo tạp chí ngoài Scopus/SJR/ABDC
  ├─ S3  text_layer     : pdfjs-dist / unpdf → text theo trang; phát hiện PDF scan (needs_ocr);
  │                       xác định printed_page (PageLabels → Crossref + độ lệch → Gemini đọc header/footer)
  ├─ S4  llm_extract    : Gemini Pro, một lượt (Pass 1 cấu trúc + Pass 2 từng Study), kèm bằng chứng cho mỗi giá trị (Mục 6.2)
  │        (đồng bộ cho lượt nhỏ; Batch API bất đồng bộ submit → poll → ingest cho lượt lớn)
  ├─ S5  verify         : máy đối chiếu với PDF, độ đầy đủ + trích bổ sung mục thiếu, tính lại thống kê, Zod schema (Mục 6.3)
  ├─ S6  crosscheck     : kiểm tra chéo trong bài (Mục 6.4)
  ├─ S7  badge          : gắn huy hiệu ✓ / ⚠ / ◇ / ẩn cho từng trường (Mục 6.5)
  ├─ S8  normalize      : ánh xạ tên khái niệm → Canonical Construct (tự động khi chắc chắn; không chắc thì tách riêng)
  ├─ S9  upload         : PDF → Cloudflare R2 (khóa theo hash, bucket private)
  ├─ S10 publish        : ghi Supabase PostgreSQL (bảng chuẩn hóa + raw JSONB + embeddings)
  └─ S11 write_back     : ghi ngược vào Zotero (tag trạng thái, child note tóm tắt, link tới trang web)
                       │
                       ▼
[3. Vercel Web App (Next.js App Router, Server Components)]
  ├─ Truy vấn Supabase (RLS, anon key chỉ đọc), dữ liệu mới hiển thị ngay không cần deploy lại
  ├─ API route cấp Signed URL cho PDF từ R2 (theo quy tắc bản quyền)
  └─ Tìm kiếm: Full-text (tsvector) + bộ lọc facet; Semantic (pgvector) ở giai đoạn sau
                       │
                       ▼
[4. Trải nghiệm Người Dùng]
  ├─ Sửa trực tiếp + Cần chú ý (quản trị) ├─ Thư viện lọc đa chiều + Relationship Search (A ↔ B)
  ├─ Split-Screen Evidence Workspace  ├─ Ma trận tổng hợp + xuất Word APA 7 / Excel
  ├─ Trang Khái niệm & Lý thuyết      ├─ Evidence Map & Heatmap khoảng trống
  └─ Trang "Giới thiệu & cách đọc dữ liệu" (công khai) + /admin/quality (chỉ chủ dự án)
```

* Mỗi bước S1–S11 là **idempotent**, ghi trạng thái vào bảng `pipeline_runs` trên Supabase. Khóa xử lý: `file_hash + schema_version + codebook_version + prompt_version`.
* Dùng **Supabase ngay từ đầu**, không có tầng SQLite trung gian.
* **Ràng buộc gói Free:** mỗi tài khoản chỉ có **2 project đang hoạt động**, và chủ dự án **đã dùng 1 project** cho việc khác. Vì vậy:
  * **Môi trường `prod`:** dùng **slot cloud duy nhất còn lại**.
  * **Phát triển không dùng Docker (D13 sửa 06/12/2026):** ngừng dùng Supabase local / Docker Desktop. `apps/web` chạy trên máy đọc thẳng `prod` bằng khóa `anon` chỉ đọc (an toàn nhờ RLS), xem trước thay đổi qua Vercel Preview; các thao tác ghi dữ liệu hoặc áp dụng migration lên `prod` luôn sao lưu (`pg_dump`) trước. Nếu sau này cần môi trường `dev` tách biệt, dùng thêm một project Supabase cloud riêng thay vì Docker.
  * Project Free bị **tạm dừng sau khoảng 7 ngày không hoạt động**: workflow ping trong GitHub Actions (Mục 9.3) giữ project `prod` hoạt động.

---

## 9. CÔNG NGHỆ SỬ DỤNG & CẤU TRÚC MÃ NGUỒN

### 9.1. Tech stack

| Thành phần | Công nghệ |
| :--- | :--- |
| Ngôn ngữ | **TypeScript** toàn bộ, một runtime Node.js |
| Schema | **Zod 4** (`packages/schema`); chuyển sang JSON Schema cho Gemini và gói việc bằng hàm riêng `toGeminiJsonSchema` (`json-schema.ts`) |
| Worker | Node.js CLI (`pnpm worker <lệnh>`, chạy bằng `tsx`), chạy local, do Claude Code xây dựng và vận hành |
| Nguồn tài liệu | **Zotero Web API v3** (chỉ đọc) |
| Trích xuất | Tác tử theo gói việc (Claude, Codex, Antigravity; D16) → `manual import`; dự phòng Gemini API (`@google/genai`, đồng bộ hoặc Batch) |
| Text layer PDF | **`unpdf`** (pdf.js) ở worker và trình xem PDF của web; `pdfjs-dist` cho OCR; **`tesseract.js`** cho OCR chạy tay |
| Metadata | Crossref REST API, Unpaywall API; trích dẫn APA, RIS, BibTeX tự viết (`apps/web/lib/apa.ts`, `references.ts`) |
| Embedding | Chưa dùng (tìm kiếm ngữ nghĩa để Giai đoạn 6) |
| CSDL | Supabase PostgreSQL, RLS, Supabase Auth (link email, chỉ chủ dự án); **1 project cloud (`prod`)**, không dùng Docker local (D13 sửa 06/12/2026); migrations bằng Supabase CLI. Chưa dùng pgvector |
| Lưu trữ PDF phục vụ hiển thị | Cloudflare R2 (private) + presigned URL 5 phút (`@aws-sdk/client-s3`) |
| Web | Next.js 16 App Router, React 19, CSS thuần (`app/globals.css`), pdf.js qua `unpdf`; giới hạn tốc độ bằng Upstash Redis |
| Biểu đồ | SVG tự vẽ (biểu đồ rừng, bản đồ bằng chứng); chưa có mạng quan hệ |
| Xuất file | `exceljs`, `docx`, CSV, RIS, BibTeX |
| Triển khai & vận hành | GitHub → Vercel; GitHub Actions cho CI, kiểm thử hồi quy và mọi tác vụ định kỳ (Mục 9.3) |
| Kiểm thử | Vitest, Playwright (Mục 9.4) |

### 9.2. Cấu trúc monorepo (pnpm workspaces)

```
research-data/
├─ packages/
│  └─ schema/          ← Zod schema, enum theo codebook, danh sách khái niệm chuẩn (dùng chung)
├─ apps/
│  ├─ worker/          ← CLI `pnpm worker`: extract, manual export/check/import, republish, highlights, oa, metadata,
│  │                     map-labels, captions, summaries, release, backup-files, quality, ocr… (danh sách ở đầu src/cli/worker.ts)
│  └─ web/             ← Next.js (tìm quan hệ, thư viện, ma trận, khái niệm, bản đồ, trang bài; quản trị: chất lượng, lượt dùng)
├─ supabase/
│  ├─ migrations/      ← migrations SQL
│  └─ seed.sql         ← danh sách khái niệm và lý thuyết chuẩn (sinh bằng pnpm canonical:build)
├─ fixtures/synthetic/ ← bộ bài giả lập tự tạo (PDF giả + đáp án), commit được vào repo public
├─ scripts/            ← kiểm liên kết tài liệu, kiểm codebook, sao lưu prod, đặt biến môi trường / secrets
├─ docs/               ← codebook.md, quality-assurance.md, architecture.md, data-schema.md, ux-spec.md, integrations.md, usage.md…
├─ legacy/             ← schema.v1.js cũ, chỉ để tham khảo
├─ raw_papers/         ← (không commit) PDF dự phòng ngoài Zotero
└─ extracted_data/     ← (không commit) bản trích xuất đã lưu, OCR, sao lưu
```

* `.gitignore` loại: `extracted_data/`, `raw_papers/`, `.env*` (trừ `.env.example`), thư mục build.

### 9.3. Tác vụ định kỳ (GitHub Actions, MỚI)
Mọi tác vụ định kỳ đặt tập trung ở GitHub Actions để dễ theo dõi (Cloudflare Cron không dùng trong MVP).

| Workflow | Lịch | Việc làm |
| :--- | :--- | :--- |
| `backup.yml` ✅ | Hằng đêm 02:17 giờ Việt Nam (19:17 UTC), chạy tay được với `keep` | `scripts/backup-prod.sh`: `pg_dump -Fc` schema `public` của Supabase `prod` (qua pooler, ảnh `postgres:17`) → bucket R2 riêng `research-data-backups` thành `backups/db-<giờ UTC>.dump`, kiểm kích thước sau khi tải lên, giữ 30 bản mới nhất (chỉ xóa tệp đúng mẫu tên của chính nó). Bước đầu gọi API bật lại chính workflow này để GitHub không tự tắt lịch chạy sau 60 ngày repo không có hoạt động (repo public); bước đó lỗi thì sao lưu vẫn chạy |
| `keepalive.yml` | (không cần) | `backup.yml` mở database mỗi đêm nên đã giữ project Supabase Free không bị tạm dừng; chỉ làm workflow riêng nếu bỏ sao lưu hằng đêm |
| `retraction-check.yml` ⛔ chưa làm | Hằng tháng (dự kiến) | Kiểm tra lại trạng thái rút bài qua Crossref cho mọi bài; gắn cảnh báo lên bài và mọi kết quả liên quan. **Chưa có**: cột `papers.retraction_status` đã có trong database nhưng chưa có gì ghi vào, web chưa hiện cảnh báo |
| `ci.yml` ✅ | Mỗi pull request / push lên `main` | Type-check, lint, test đơn vị, `docs:check`, `codebook:check`, build web (Mục 9.4); chưa chạy test database và e2e |
| `regression.yml` ⛔ chưa làm | Khi `packages/schema` hoặc prompt thay đổi (dự kiến) | Chạy bộ bài giả lập (Mục 6.6); có trần chi phí riêng. **Chưa có**: bộ bài giả lập chỉ chạy trong test đơn vị với phản hồi giả lập |

Các khóa bí mật (Supabase, R2, Gemini) lưu trong **GitHub Actions Secrets**, không bao giờ in ra log.

**Sao lưu: khóa và quyền (bước 2.4).** Bản sao lưu nằm ở bucket riêng `research-data-backups`, tách khỏi bucket PDF; token R2 `research-data-backup-rw` (quyền "Workers R2 Storage Bucket Item: Edit") **chỉ thấy bucket này** (đã thử: không liệt kê hay ghi được bucket PDF và bucket của dự án khác). Bảy secrets của repo (`SUPABASE_PROD_REF`, `SUPABASE_PROD_DB_PASSWORD`, `SUPABASE_PROD_POOLER_HOST`, `R2_ACCOUNT_ID`, `R2_BACKUP_BUCKET`, `R2_BACKUP_ACCESS_KEY_ID`, `R2_BACKUP_SECRET_ACCESS_KEY`) được đặt bằng `scripts\set-github-secrets.ps1` từ `.env`, không in giá trị. Khóa nhập bằng `scripts\set-r2-keys.ps1 -Role backup`.

**Sao lưu bản trích xuất đã lưu (bước 2.4b, chạy tay).** `pnpm worker backup-files [--yes] [--keep N]` nén các tệp ở **gốc** `extracted_data/` (bản trích xuất đã lưu `*.full.json`, `*.gemini.json`, văn bản OCR, sổ gọi, khoảng 8,6 MB, nén còn 0,7 MB) thành `extracted/extracted-<giờ UTC>.tar.gz` trong bucket `research-data-backups` bằng token sao lưu; **không** lấy thư mục con `backups/` (các bản dump cũ, đã có sao lưu hằng đêm) và `audit/` (mẫu kiểm có câu trích từ bài có bản quyền). Không có `--yes` chỉ xem trước. Sau khi tải lên, lệnh tải lại bản đó và so SHA-256 mới tin; rồi giữ 12 bản mới nhất (chỉ xóa tệp đúng tên mẫu `extracted/extracted-*.tar.gz`, bản `backups/db-*.dump` của sao lưu hằng đêm nằm ở tiền tố khác nên không bị đụng). Khôi phục: `tar -xzf extracted-<ngày>.tar.gz -C extracted_data`. Đã thử giải nén bản trên R2: 67/67 tệp giống hệt bản local. Nên chạy sau mỗi đợt nhập bài mới.

**Phục hồi (đã thử ngày 23/10/2026).** Tải bản mới nhất từ R2 (bằng token sao lưu hoặc `wrangler r2 object get research-data-backups/backups/<tên>.dump --remote --file b.dump`), rồi:

```bash
pg_restore --no-owner --no-privileges -d <database đích> b.dump
```

Lệnh báo một lỗi vô hại `schema "public" already exists` (bản dump có lệnh tạo schema). Thử phục hồi bản sao lưu thật vào một database tạm: số dòng 9 bảng chính **khớp prod** (10.746 trường, 2.672 bằng chứng, 36 bài...). Bản dump chỉ có schema `public` (bảng, view, chính sách RLS và dữ liệu; chưa có schema `auth`, `storage` vì dự án chưa dùng). Số dòng đã đối chiếu sau phục hồi; **chính sách RLS chưa được kiểm riêng sau phục hồi**, nên sau một lần phục hồi thật hãy chạy lại phép kiểm khách ở Mục 2.1 (khách không đọc được trường ẩn). Kiểm tra phục hồi định kỳ (3 tháng một lần) là việc của chủ dự án.

### 9.3b. Phân chia lưu trữ giữa Supabase và Cloudflare R2 (chủ dự án yêu cầu 23/10/2026)
Cloudflare R2 (Free 10 GB) còn nhiều chỗ hơn Supabase (Free 500 MB cho database), nên **Supabase chỉ giữ dữ liệu cần truy vấn**, mọi thứ nặng đưa sang R2:

| Dữ liệu | Nơi lưu | Ghi chú |
| :--- | :--- | :--- |
| Bảng tra cứu (bài, Study, đường dẫn, trường, bằng chứng, ma trận, khái niệm) | **Supabase** | Hiện khoảng 34 MB cho 36 bài (extracted_fields chiếm 12 MB) |
| PDF gốc | **R2** (private) | Bước 2.2 |
| Bản trích xuất đã lưu (`<hash>.full.json`, `.gemini.json`, `.ocr.json`) và phản hồi thô của model | **R2** (private) | Hiện nằm ở `extracted_data/` trên máy, khoảng 400 MB gồm cả sao lưu và mẫu kiểm; không đưa lên Supabase |
| Sao lưu `pg_dump` hằng đêm và các bản dump dữ liệu | **R2** | Giữ 30 bản; không lưu sao lưu trong database |
| `extraction_runs.raw_text` (văn bản thô mỗi lượt trích xuất) | Supabase trong MVP (1,2 MB cho 36 bài); **chuyển sang R2 khi database vượt khoảng 300 MB** | Ngưỡng cảnh báo để còn dư địa dưới 500 MB |

Quy tắc: không thêm cột blob, PDF hay JSON lớn vào Supabase; khi cần lưu tệp thì lưu ở R2 và chỉ giữ khóa đối tượng trong database. Theo dõi dung lượng database ở Supabase Dashboard > Database trước mỗi lần nhập nhiều bài.

**Hiệu năng: lọc trong máy chủ web hay trong database (đo 19/11/2026).** Trang chủ, bản đồ và các lệnh xuất đọc **mọi** kiểm định khách được thấy rồi lọc bằng JavaScript (`lib/relations.ts`), mỗi hàm giữ kết quả 60 giây. Với 36 bài (987 kiểm định), dữ liệu khoảng 0,9 MB sau khi bỏ thông tin bài lặp lại ở từng dòng (trước là 1,4 MB); thời gian đến byte đầu trên `vercel.app` từ Việt Nam là 0,35–0,6 giây khi hàm đã chạy, khoảng 4 giây lần đầu sau deploy. Dữ liệu tăng gần tuyến tính theo số bài, nên ở mục tiêu 300 bài sẽ khoảng 8 MB mỗi lần tải. **Ngưỡng làm lại:** khi `path_results` vượt khoảng 5.000 dòng, hoặc thời gian đến byte đầu trung vị của trang tìm kiếm vượt 0,8 giây, thì chuyển phần lọc theo tên biến và bộ lọc vào database (view hoặc hàm SQL có chỉ mục), máy chủ web chỉ nhận các dòng khớp.

### 9.4. Chiến lược kiểm thử (MỚI)

| Loại | Phạm vi | Công cụ |
| :--- | :--- | :--- |
| Unit test | Bộ kiểm chứng (fuzzy match câu văn, khớp số `.35` / `0.35` / `0,35`, kiểm tra ma trận tương quan, kiểm tra `condition_cells`); xác định `printed_page`; quy tắc logic | Vitest |
| Schema test | Mọi schema Zod chuyển được sang `responseSchema` hợp lệ của Gemini; ví dụ JSON mẫu qua được validate | Vitest |
| Database test | Migrations chạy được từ đầu trên Supabase local; RLS: khách đọc được mọi dữ liệu trừ trường bị ẩn (không khớp PDF), không ghi được; chủ dự án đọc mọi hàng nhưng cũng không ghi qua web; đăng lại không đè trường đã sửa tay | `pnpm test:db` (Supabase local + Vitest) |
| End-to-end | Khách: tìm quan hệ → mở trang bài → xem PDF (tải chỉ bài giấy phép mở); xuất Excel, Word, CSV, RIS; đăng nhập chủ bằng link email (hộp thư thử Mailpit) | `pnpm test:e2e` (dev), `pnpm test:e2e:prod` (bản build production, giới hạn tốc độ) |
| Hồi quy chất lượng trích xuất | Bộ bài giả lập chạy qua bộ kiểm chứng với đáp án làm "phản hồi giả" (trong test đơn vị) | Vitest; gọi API thật (`regression.yml`) chưa làm |

* **CI** (`ci.yml`) chỉ chạy type-check, lint, test đơn vị, `docs:check`, `codebook:check` (so `docs/data-schema.md` với `docs/codebook.md`, chưa so với schema Zod) và build; test database và e2e cần Supabase local (Docker) nên chạy tay trên máy trước khi đẩy thay đổi lớn.

* **Dữ liệu dùng trong test phải là văn bản tự viết** (bài báo giả lập, PDF tự tạo). Repo public, nên không đưa nội dung bài báo có bản quyền vào test.
* Gọi Gemini trong test dùng phản hồi giả lập (mock); `regression.yml` (chưa làm, Mục 9.3) mới là nơi gọi API thật, có trần chi phí riêng.

### 9.5. Quy trình triển khai: GitHub → Vercel (MỚI)

**Luồng mã nguồn:**
```
Máy chủ dự án                   GitHub (research-data, public)        Vercel
(Claude Code viết code)                                                (chạy Web)
      │  git push                        │                                │
      ├─────────────────────────────────►│  webhook: có code mới          │
      │                                  ├───────────────────────────────►│  build apps/web (1–3 phút)
      │                                  │  ci.yml chạy test song song     │  → cập nhật trang web
```
* **Nhánh `main`** → Vercel cập nhật **bản chính** (production) mà nhóm đang dùng.
* **Nhánh khác / pull request** → Vercel tạo **bản xem trước** (preview) với địa chỉ riêng để thử; trang chính không bị ảnh hưởng.
* **Quy tắc gộp:** chỉ gộp vào `main` khi `ci.yml` qua hết và chủ dự án đã xác nhận (xem bản preview hoặc đồng ý trong chat). Bật **branch protection** cho `main`.
* **Quay lui:** bản mới bị lỗi thì dùng tính năng *Instant Rollback* của Vercel để quay về bản trước ngay lập tức, rồi mới sửa code.
* **Cấu hình Vercel:** Root Directory = `apps/web`; chỉ build lại khi `apps/web/`, `packages/schema/`, lockfile hoặc `package.json` / `pnpm-workspace.yaml` ở gốc thay đổi **so với bản deploy thành công gần nhất** (Ignored Build Step trong `apps/web/vercel.json`, dùng `VERCEL_GIT_PREVIOUS_SHA`; không xác định được bản trước thì luôn build). So với commit liền trước (`HEAD^`) là sai: đẩy nhiều commit một lần mà commit cuối không đụng web thì bản build bị bỏ qua. Biến môi trường (Supabase anon key, token R2 chỉ đọc, URL…) khai báo trong **Vercel Project Settings**, không nằm trong code.

**Luồng dữ liệu (không đi qua GitHub, không cần build lại):**
```
Zotero → Worker (máy chủ dự án) → Supabase (dữ liệu) + R2 (PDF) ← Web trên Vercel đọc trực tiếp khi người dùng truy cập
```
* Thêm bài mới → dữ liệu hiện trên web ngay, **không cần đẩy code**.
* Chỉ khi sửa giao diện hoặc tính năng mới cần đẩy code lên GitHub.

**Vai trò của GitHub:** kho mã nguồn gốc và lịch sử phiên bản; nguồn để Vercel triển khai; CI chặn code lỗi; nơi chạy tác vụ định kỳ (Mục 9.3); giữ khóa bí mật cho các tác vụ đó (Actions Secrets); chia sẻ mã nguồn mở theo giấy phép MIT.

**Việc của chủ dự án:** một lần lúc đầu (đăng nhập GitHub, bấm "Import from GitHub" trên Vercel); sau đó chỉ xem bản preview và xác nhận khi có tính năng mới. Commit, push, mở pull request do Claude Code thực hiện.
