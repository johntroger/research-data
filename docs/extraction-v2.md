# Khung bóc tách v2 (lõi + phần sâu) và kế hoạch bài thử

> **Trạng thái: đề xuất, chờ bài thử** (chủ dự án yêu cầu 19/11/2026). Chỉ áp dụng cho **bài mới**; 36 bài đã nhập giữ nguyên dữ liệu đầy đủ. Chỉ được dùng cho số lượng lớn khi bài thử ở mục 7 đạt mọi tiêu chí. Khi chốt sẽ có phiên bản prompt `core-2.0` và schema mới, ghi vào CHANGELOG.
>
> Căn cứ: số đo trên 15 gói việc đã có câu trả lời (tác tử Claude và Codex, trung bình 18 trang). Token trong tài liệu này **ước bằng số ký tự chia 4**; số thật chỉ có sau bài thử.

## 1. Mục tiêu

Mỗi bài cho ra **thẻ cốt lõi**: đủ để nhà nghiên cứu nắm bài trong 30 giây, đánh giá trong 3 phút, và dùng lại cho nghiên cứu của mình (đo lường, khoảng trống). Tìm theo quan hệ, Ma trận và Bản đồ bằng chứng vẫn chạy được. Phần chỉ cần cho meta-analysis thì chạy riêng khi cần.

## 2. Phân loại bài trước khi trích

| Loại (`paper_type`) | Đường đi |
| :--- | :--- |
| `empirical_quant`, `mixed` | **Lõi đầy đủ** (mục 3) |
| `empirical_qual`, `conceptual`, các loại tổng quan, `meta_analysis` | **Thẻ nhẹ**: các mục cấp bài của mục 3.1, không có bảng giả thuyết |
| Bản scan không có lớp chữ | `pnpm worker ocr --paper X` trước |
| Trùng mã băm PDF | Bỏ qua |

Không chắc thì xếp vào định lượng (thà trích thừa còn hơn mất dữ liệu).

## 3. Phạm vi lõi

### 3.1. Cấp bài (một tệp `paper.json`)

| Mục | Trường | Ghi chú |
| :--- | :--- | :--- |
| Câu tóm lược | `one_line_summary` (mới) | Một câu "X ảnh hưởng Y qua Z ở bối cảnh C"; ◇, kèm câu trích |
| Khoảng trống, câu hỏi nghiên cứu | `research_gap`, `research_question` | Câu hỏi nghiên cứu đang ở lượt "tóm tắt" riêng: **gộp vào đây**, bỏ lượt đó |
| Đóng góp | `theoretical_contributions` | **Tối đa 3** (hiện 8) |
| Lý thuyết | `theories` | Chỉ vai trò `framing`, `hypothesis_derivation`, `tested`, `extended`; **bỏ `mentioned`** |
| Bối cảnh | `country_iso`, `industry_code`, `platform` (mới), `sample_type` | `platform`: Instagram, TikTok, Facebook, website…; null khi không có |
| Kết quả đáng chú ý | `key_findings` (mới) | **Tối đa 5**, ◇, kèm câu trích; luôn gồm giả thuyết bị bác bỏ |
| Hàm ý thực tiễn | `practical_implications` | Tối đa 2 |
| Giới hạn, hướng nghiên cứu | `limitations`, `future_directions` | Tối đa 3 mỗi loại |

### 3.2. Cấp study (một tệp `study_<i>.json`, thay 4 tệp hiện nay)

* **Thiết kế và mẫu:** `research_design`, `experimental_design`, `time_design`, `n` (kèm bằng chứng), `analysis_method`, `software`, CMB (`cmb_procedural`, `cmb_statistical`).
* **Đo lường** các khái niệm trong mô hình: `construct_label_original`, `definition` (khi có), `scale_source`, `n_items`, `alpha`, `CR`, `AVE`, `order`, `parent_label_original`, bằng chứng.
* **Kiểm định** (giữ cả kiểm định không đặt giả thuyết: 56% số kiểm định nhưng chỉ 11% đầu ra, làm Tìm theo quan hệ rộng hơn):
  * luôn ghi: `hypothesis_code`, `iv_label_original`, `dv_label_original`, `mediator_labels`, `moderator_labels`, `effect_type`, `estimate_type`, `estimate`, `p_reported_as`, `status`, `evidence`;
  * ghi khi bài có: `se`, `ci_low`, `ci_high`, `ci_method`, `t_or_z`, `r2_dv`, `indirect_effect`, `boot_ci` (SE, CI, t chỉ khoảng 15 token một kiểm định, 7% bản ghi; cần cho lớp tính lại p và biểu đồ rừng);
  * **mới, cho bài thực nghiệm:** `test_stat` (loại F / t / χ², giá trị, df) và `effect_size` (η², d…, loại và giá trị). Số đo: 76/169 kiểm định của các study thực nghiệm (45%) không có hệ số nào, chỉ 15 có thống kê kiểm định, vì schema hiện nay không có chỗ ghi F, df, η²;
  * **bỏ khỏi đầu ra** (máy tự suy ra hoặc thường trống): `significant`, `observed_sign`, `p_value` (suy từ `p_reported_as` và `estimate`), `hypothesized_direction`, `mediation_type`, `interaction_type`, `f2`; biến kiểm soát (`effect_type = control`) và `model_covariates`.
* **Ma trận tương quan và thống kê mô tả:** giữ trong lõi (trung vị 226 token mỗi bài; 9/15 bài có), nền cho bản đồ bằng chứng và meta-analysis.
* **Ô điều kiện thực nghiệm:** chỉ các ô của biến phụ thuộc có giả thuyết.

### 3.3. Phần sâu (không chạy mặc định)

Chạy khi chủ dự án yêu cầu cho từng bài (ví dụ để làm meta-analysis): các ô điều kiện còn lại, `simple_slopes`, `index_moderated_mediation`, nội dung item (`items`), `HTMT_max`, biến kiểm soát và `model_covariates`, kiểm tra thao tác, `exclusion_rate`, `endogeneity_method`.

Lưu ý từ số đo: phần sâu **không** chiếm phần lớn đầu ra của bài điển hình (ô thực nghiệm nặng ở 4/15 bài, trung vị gần 0; riêng một bài là 37.000 token). Mức tiết kiệm đầu ra ước khoảng **25–35%**, chủ yếu nhờ bỏ các trường tự suy ra hoặc thường trống.

## 4. Cách đọc cho tác tử

* **Một tệp văn bản** cho cả bài (mọi trang, theo thứ tự đọc), thay 18 tệp trang. Dạng theo dòng hiển thị **chỉ cho trang có bảng** (30% số trang). Hiện mỗi trang được chép hai lần: 20.800 token trùng mỗi bài.
* **Schema thu gọn** (bỏ khoảng trắng định dạng): 19.000 → khoảng 9.000 token, không mất chữ nào.
* Mở PDF chỉ cho bảng hoặc hình khó đọc từ văn bản.
* Đọc một lần, viết `paper.json` và một tệp cho mỗi study.

Ước tính đầu vào một bài 18 trang: khoảng 62.000 → 38.000 token. Chưa tính phần ngữ cảnh gửi lại sau mỗi lần gọi công cụ (chưa đo).

## 5. Kiểm chứng

Giữ nguyên các lớp máy (Mục 6.3–6.5) và ngưỡng tự nhập: tỷ lệ vấn đề ≤ 20%. Mục AI diễn đạt lại (`one_line_summary`, `key_findings`) luôn ◇. Thêm:

* **Hồ sơ trích** của mỗi bài: `full` (36 bài cũ), `core`, `core+deep`. Web và các con số chất lượng không so lẫn các hồ sơ.
* **Kiểm mù định kỳ khi chạy hàng loạt:** cứ 20 bài kiểm 1 bài (một tác tử model khác liệt kê mọi kiểm định và chấm 10 giá trị ✓); kết quả vào báo cáo lô. Lớp kiểm độ đầy đủ hiện chỉ dựa vào mã giả thuyết (H1…) và chú thích bảng, nên kiểm định không đánh mã có thể bị sót mà máy không biết.

## 6. Chạy hàng loạt (sau khi chốt)

Thả bài vào Zotero → một lệnh nạp và phân loại → xuất gói hàng loạt → vài tác tử chạy song song → tự kiểm, tự nhập bài đạt ngưỡng → đưa lên prod → báo cáo lô (đạt, giữ lại và lý do, kết quả kiểm mù). Chủ dự án chỉ xem bài bị giữ lại. Ánh xạ khái niệm chuyển sang máy đề xuất, chủ dự án duyệt theo lô.

## 7. Bài thử

**Bài:** 8–10 bài chia theo loại: 2 khảo sát PLS-SEM, 2 khảo sát CB-SEM, 2 thực nghiệm (ít nhất 1 bài không đánh mã giả thuyết), 1 bài nhiều study, 1 bài khái niệm hoặc tổng quan; thêm 1 bản scan nếu có.

**Bài có sẵn (rà Zotero ngày 19/11/2026):** các thư mục được phép có 40 mục, 36 đã trong kho; chỉ còn **4 bài mới**, đều là khảo sát: Romani et al. (2013, CSR và gratitude), Simon & Tossan (2018, brand–consumer social sharing), Kumar et al. (2023, perceived brand ethicality và engagement), Soscia (2007, gratitude, delight, guilt). Không đủ loại, nên có hai cách:

* **Ghép bài cũ (đề xuất):** 4 bài mới + 4–6 bài đã trích đầy đủ để đủ loại (thực nghiệm, nhiều study, không đánh mã giả thuyết, khái niệm). Bản đầy đủ đã có làm mốc so độ đầy đủ và giá trị, nên lượt C chỉ cần chạy lại trên 2–3 bài để đo token thật. Dữ liệu web của bài cũ giữ nguyên; bản lõi chỉ dùng để so.
* **Chờ thêm bài mới:** chủ dự án thêm bài thực nghiệm và bài khái niệm vào các thư mục được phép (hoặc đồng ý thư mục khác).

**Đã chọn: ghép bài cũ** (chủ dự án quyết định 19/11/2026). Danh sách 9 bài; bài cũ ưu tiên bản hiện có do tác tử Claude trích để so cùng nguồn:

| Bài | Mới / cũ | Loại | Phủ tầng nào | Lượt |
| :--- | :--- | :--- | :--- | :--- |
| Romani et al. (2013), Journal of Business Ethics | Mới | Thực nghiệm hiện trường, trung gian và điều tiết | Thực nghiệm | A, B, C |
| Kumar et al. (2023), Journal of Retailing and Consumer Services | Mới | Khảo sát, N = 397 | Khảo sát SEM | A, B, C |
| Simon & Tossan (2018), Journal of Business Research | Mới | Khảo sát (khung quan hệ) | Khảo sát SEM | A, B |
| Soscia (2007), Psychology & Marketing | Mới | Khảo sát (thẩm định, cảm xúc, hành vi) | Khảo sát | A, B |
| Sansome et al. (2024) | Cũ (Claude, 1% ⚠) | Khảo sát PLS-SEM, 8 giả thuyết | PLS-SEM | A, B, C |
| Palmatier et al. (2009) | Cũ (Claude, 4% ⚠) | Thực nghiệm phòng lab + khảo sát CB-SEM, 2 study | Thực nghiệm, CB-SEM | A, B |
| Cambier & Poncin (2020) | Cũ (Claude, 3% ⚠) | 6 study, thực nghiệm trực tuyến + khảo sát | Nhiều study | A, B |
| Siegel et al. (2014) | Cũ (Claude, 10% ⚠) | 4 study, thực nghiệm, **không đánh mã giả thuyết** | Không mã giả thuyết | A, B |
| Kietzmann et al. (2011) | Cũ (Codex) | Khái niệm | Thẻ nhẹ | A, B |

Thiết kế và phương pháp của 4 bài mới ghi theo abstract trong Zotero; xác nhận khi phân loại bài. Lượt C chạy trên 3 bài (2 mới, 1 cũ): vừa đo token thật của cách hiện nay, vừa cho mốc so độ đầy đủ của 2 bài mới (bài cũ đã có mốc). Bản lõi của 5 bài cũ chỉ dùng để so, **không thay dữ liệu đang hiện trên web**.

**Lượt chạy:**

| Lượt | Bài | Mục đích |
| :--- | :--- | :--- |
| A. Lõi v2, Opus | Tất cả | Chất lượng của lõi |
| B. Lõi v2, Sonnet | Tất cả | Model rẻ hơn có đạt không |
| C. Cách hiện nay (đầy đủ), Opus | 3 bài | So token và độ đầy đủ trên cùng bài |

**Tiêu chí đạt (đặt trước khi chạy):**

1. Tỷ lệ vấn đề ≤ 20% ở **mọi** bài, trung vị ≤ 10%.
2. **Không sót giả thuyết có mã nào**; kiểm định không đánh mã bị sót ≤ 5%, theo kiểm mù độ đầy đủ.
3. Kiểm mù 10 giá trị ✓ mỗi bài: **0 giá trị sai**.
4. Bài thực nghiệm: mọi kiểm định có giả thuyết đều có hệ số hoặc thống kê kiểm định.
5. **Token thật** (từ báo cáo sử dụng của tác tử, không ước theo ký tự) của lượt A giảm ≥ 30% so với lượt C trên cùng bài.
6. Sonnet được làm mặc định khi đạt tiêu chí 1–4; nếu không, Opus.

Đạt hết thì chốt `core-2.0` cho số lượng lớn. Trượt tiêu chí nào thì sửa đúng chỗ đó và chạy lại phần liên quan.

## 8. Công cụ cho bài thử (đã code 19/11/2026)

| Thành phần | Tệp | Ghi chú |
| :--- | :--- | :--- |
| Schema lõi | `packages/schema/src/core.ts` (`CorePaper`, `CoreStudy`, phiên bản `2.0.0-pilot`) | Danh sách giới hạn bằng schema (tối đa 3 / 2 / 3 / 3 / 5); lý thuyết "chỉ nhắc tên" bị từ chối; trường thường trống là tùy chọn |
| Prompt lõi | `apps/worker/src/extract/core-prompt.ts` (`core-2.0-pilot`) | Dùng lại quy tắc 1–13 của trích đầy đủ; thay quy tắc danh sách bằng quy tắc 14–20 |
| Gói việc lõi | `apps/worker/src/manual/packet-core.ts` | `paper.txt` một tệp; dạng theo dòng chỉ cho trang có chú thích bảng ở đầu dòng hoặc dày đặc số; hai schema thu gọn |
| Chuyển lõi sang dạng đầy đủ | `apps/worker/src/manual/core.ts` | Chỉ điền giá trị máy suy ra được (p chính xác, có ý nghĩa, chiều, t từ thống kê in sẵn, CMB yếu); phần chưa có chỗ trong database (câu tóm lược, câu hỏi nghiên cứu, kết quả đáng chú ý, nền tảng, F/χ², độ lớn tác động) để riêng |
| Lệnh | `pnpm worker manual export --pdf FILE --code NAME --profile core` | Xuất gói thẳng từ PDF, **không cần database** |
| | `pnpm worker manual check <gói>` | Nhận biết gói lõi qua `profile` trong `packet.json` |
| | `pnpm worker manual score <gói>` | Chạy các lớp máy kiểm **không cần database**: huy hiệu, tỷ lệ vấn đề, độ đầy đủ, kiểm định thực nghiệm thiếu kết quả, câu AI diễn đạt có câu trích khớp trang, kích thước câu trả lời, token thật (đọc từ `usage.json` do người chạy ghi); ghi `score.json`. Dùng được cho cả gói đầy đủ (lượt C) |

**Đo trên gói thật** (bài Sansome 2024, 15 trang, chưa chạy tác tử): gói lõi khoảng 46.000 token (văn bản 35.200, schema 9.700, hướng dẫn 1.400) so với 73.800 của gói cũ (−38%); 6/15 trang kèm dạng theo dòng.

**Chưa làm (để sau khi bài thử đạt):** lưu các trường mới vào database và hiện lên web; nhập gói lõi vào database (`manual import` hiện chỉ nhận gói đầy đủ); kiểm F/χ² bằng lớp tính lại p.

## 9. Kết quả bài thử (20/11/2026; chưa đủ để chốt)

Đã chạy **20/21 lượt**: A (lõi, Opus) 9 bài, B (lõi, Sonnet) 9 bài, C (đầy đủ, Opus) 2 bài (Kumar, Romani). Lượt C của Sansome bị hạn mức tuần cắt giữa chừng (ghi được 4/6 tệp, số token không đo sạch được), chưa chạy lại. Kiểm mù độ đầy đủ và giá trị: 4 bài. Số liệu lấy từ `manual score` (không cần database) và `usage.json` do người chạy ghi từ báo cáo của tác tử. Chỉ có số liệu, không có câu trích (repo công khai); câu trả lời nằm ở `Research Data Packets/pilot-*/out/`, ngoài repo.

| Bài | Lượt | Study | Trường | ✓ | ⚠ | Ẩn | Tỷ lệ vấn đề | Kiểm định (có giả thuyết) | Sót (máy) | Câu AI khớp | Token thật | Lượt gọi |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- | ---: | :--- | ---: | ---: |
| Romani 2013 | A lõi, Opus | 1 | 325 | 269 | 38 | 3 | 13,2% | 42 (16) | 0 | 7/7 | 168.525 | 9 |
| Romani 2013 | B lõi, Sonnet | 1 | 304 | 248 | 43 | 1 | 15,1% | 30 (16) | 0 | 6/6 | 175.321 | 12 |
| Romani 2013 | C đầy đủ, Opus | 1 | 449 | 384 | 34 | 7 | 9,6% | 49 (10) | 0 | - | 180.590 | 17 |
| Kumar 2023 | A lõi, Opus | 1 | 188 | 166 | 4 | 4 | 4,6% | 9 (9) | 0 | 6/6 | 154.786 | 10 |
| Kumar 2023 | B lõi, Sonnet | 1 | 228 | 204 | 4 | 6 | 4,7% | 9 (9) | 0 | 6/6 | 173.281 | 16 |
| Kumar 2023 | C đầy đủ, Opus | 1 | 215 | 188 | 4 | 4 | 4,1% | 9 (9) | 0 | - | 183.105 | 14 |
| Simon & Tossan 2018 | A lõi, Opus | 1 | 130 | 104 | 8 | 1 | 8,0% | 8 (2) | 0 | 7/7 | 158.125 | 13 |
| Simon & Tossan 2018 | B lõi, Sonnet | 1 | 130 | 106 | 8 | 0 | 7,0% | 8 (6) | 1 | 7/7 | 147.151 | 19 |
| Soscia 2007 | A lõi, Opus | 1 | 343 | 237 | 50 | 41 | **27,7%** | 60 (26) | 4 | 7/7 | 174.438 | 13 |
| Soscia 2007 | B lõi, Sonnet | 1 | 184 | 106 | 34 | 31 | **38,0%** | 24 (23) | 4 | 7/7 | 163.317 | 18 |
| Sansome 2024 | A lõi, Opus | 1 | 326 | 307 | 4 | 1 | 1,6% | 21 (8) | 0 | 7/7 | 189.269 | 16 |
| Sansome 2024 | B lõi, Sonnet | 1 | 369 | 334 | 8 | 14 | 6,2% | 21 (8) | 0 | 7/7 | 193.133 | 22 |
| Palmatier 2009 | A lõi, Opus | 3 | 448 | 407 | 16 | 11 | 6,2% | 29 (14) | 0 | 7/7 | 196.630 | 15 |
| Palmatier 2009 | B lõi, Sonnet | 3 | 422 | 342 | 65 | 1 | 16,2% | 29 (14) | 0 | 7/7 | 211.061 | 22 |
| Cambier & Poncin 2020 | A lõi, Opus | 6 | 418 | 378 | 14 | 12 | 6,4% | 39 (21) | 3 | 7/7 | 199.198 | 18 |
| Cambier & Poncin 2020 | B lõi, Sonnet | 5 | 290 | 262 | 11 | 3 | 5,1% | 35 (19) | 0 | 7/7 | 194.572 | 25 |
| Siegel 2014 | A lõi, Opus | 4 | 285 | 234 | 34 | 5 | 14,3% | 27 (14) | 0 | 7/7 | 183.043 | 13 |
| Siegel 2014 | B lõi, Sonnet | 4 | 243 | 202 | 26 | 6 | 13,7% | 14 (12) | 0 | 7/7 | 191.370 | 32 |
| Kietzmann 2011 | A lõi, Opus | 0 | 10 | 2 | 0 | 0 | 0,0% | 0 (0) | 0 | 7/7 | 128.212 | 6 |
| Kietzmann 2011 | B lõi, Sonnet | 0 | 9 | 2 | 0 | 0 | 0,0% | 0 (0) | 0 | 7/7 | 136.060 | 6 |

**Tổng hợp:** lượt A: tỷ lệ vấn đề trung vị 6,4%, cao nhất 27,7% (Soscia), 8/9 bài dưới 20%, token trung bình 172.470. Lượt B: trung vị 7,0%, cao nhất 38,0% (Soscia), 8/9 bài dưới 20%, token trung bình 176.140 (nhiều hơn Opus khoảng 2%).

### 9.1. Kiểm mù (4 bài, bản lõi của Opus; chọn có chủ đích các bài khó nên không ngẫu nhiên)

Một tác tử Sonnet chỉ thấy văn bản bài (không thấy bản trích) làm hai việc: liệt kê mọi kiểm định của bài, và chấm đúng sai 10 giá trị ✓ rút ngẫu nhiên (hạt giống cố định) cho mỗi bài, không kèm câu trích.

| Bài | Giá trị đúng | Kiểm định: mù / bản trích | Nhận xét |
| :--- | :--- | :--- | :--- |
| Simon & Tossan 2018 | 10/10 | 7 / 8 | Không sót kiểm định nào, nhưng **phân loại giả thuyết sai**: bài có 4 giả thuyết thành phần (H1a, H1b, H2a, H2b, bốn đường trực tiếp); bản trích chỉ ghi H1 và H2 như hai hiệu ứng gián tiếp, còn bốn đường đó thành "không đặt giả thuyết". Lớp máy không bắt được vì danh sách mã giả thuyết cũng ghi sai |
| Siegel 2014 | 10/10 | 31 / 27 | **Sót 4/31 (13%)**: so sánh cặp chỉ nêu trong lời văn, không có bảng (Gratitude so với Serenity và Control trên hai biến phụ thuộc) |
| Soscia 2007 | 10/10 | 77 / 60 | Chênh 17; tác tử mù đếm riêng các đối chiếu kế hoạch ("contrast") và chú thích bảng ("fn") nên **chưa kết luận được** sót hay không (chưa đối chiếu từng kiểm định) |
| Cambier & Poncin 2020 | 10/10 | 43 / 39 | 6 trong 43 là phân tích gộp (meta-analysis) của chính bài, bị quy tắc 11 loại; 37 còn lại không nhiều hơn 39 nên **không thấy sót** |

**Giá trị: 40/40 đúng.** Hai báo động của lớp máy kiểm độ đầy đủ ("thiếu H1, H2" ở Soscia; "thiếu H5, H6, H7" ở Cambier) có vẻ là báo động giả: bản trích đã liệt kê H1a…H5b và H5a…H8 đầy đủ. Chưa kiểm cơ chế của báo động.

### 9.2. Đối chiếu với 6 tiêu chí (mục 7)

| # | Tiêu chí | Tình hình |
| :--- | :--- | :--- |
| 1 | Tỷ lệ vấn đề ≤ 20% ở mọi bài, trung vị ≤ 10% | **Chưa đạt** cả hai model vì Soscia (Opus 27,7%, Sonnet 38,0%); trung vị đạt (6,4% và 7,0%). Nguyên nhân Soscia: lớp chữ của PDF năm 2007 làm mất dấu trừ (11 trường bị ẩn, lỗi của bản PDF, xảy ra với mọi cách trích); tác tử chọn câu trích không chứa mã giả thuyết hay giá trị p (26 ⚠, 10 ẩn); thang đo không kèm bằng chứng (20 ẩn) |
| 2 | Không sót giả thuyết có mã; kiểm định không mã sót ≤ 5% (kiểm mù) | **Chưa đạt:** Siegel sót 13%; Simon phân loại sai 4 giả thuyết; Soscia chưa kết luận được; chỉ 4 bài được kiểm |
| 3 | Kiểm mù 10 giá trị ✓ mỗi bài: 0 sai | **Đạt** trên 4 bài (40/40) |
| 4 | Bài thực nghiệm: mọi kiểm định có giả thuyết đều có hệ số hoặc thống kê | Opus **4/5** (trượt Soscia: 7/26); Sonnet **3/5** (trượt Cambier: 5, Soscia: 4) |
| 5 | Token thật giảm ≥ 30% so với đầy đủ, cùng bài | **Chưa đạt:** Kumar −15%, Romani −7% (2 cặp; cặp thứ ba chưa chạy được) |
| 6 | Sonnet làm mặc định khi đạt 1–4 | **Chưa nên.** Sonnet ngang Opus ở bài khảo sát đơn giản (Kumar, Simon, Kietzmann) nhưng kém ở Palmatier (16,2% so với 6,2%), Soscia, Sansome (6,2% so với 1,6%), và **trích ít hơn hẳn ở bài thực nghiệm** (Siegel 14 so với 27 kiểm định, mù đếm 31; Soscia 24 so với 60) mà tỷ lệ vấn đề và cột "sót (máy)" không phản ánh |

### 9.3. Điều đã rút ra

* **Token không giảm vì chi phí nằm ở vòng làm việc của tác tử**, không ở gói việc hay câu trả lời. Bài khái niệm Kietzmann chỉ có câu trả lời khoảng 1.400 token, văn bản bài khoảng 12.000 token, vẫn tốn 128.000–136.000 token qua 6 lượt gọi công cụ (khoảng 21.000 token mỗi lượt gọi: mỗi lần gọi gửi lại toàn bộ ngữ cảnh). Rút gọn gói và câu trả lời giảm đầu ra 39–52% nhưng tổng token chỉ giảm 7–15%. Muốn giảm token thật phải giảm số lượt gọi hoặc chuyển sang một lời gọi API duy nhất; đây không phải việc của schema lõi.
* **Tỷ lệ vấn đề và cột "sót (máy)" không đo được độ đầy đủ.** Siegel bản Sonnet trích 14 kiểm định so với 31 của bài mà vẫn có tỷ lệ vấn đề 13,7% và "sót 0". Kiểm mù mẫu phải là một phần bắt buộc của quy trình hàng loạt (đã có trong mục 5), và quyết định chọn model phải dựa vào số kiểm định tìm được, không chỉ tỷ lệ vấn đề.
* **Tác tử xử lý chưa tốt:** (a) giả thuyết thành phần H1a, H1b…, (b) so sánh cặp chỉ nêu trong lời văn, (c) câu trích không chứa mã giả thuyết hoặc giá trị p, (d) thang đo không kèm bằng chứng, (e) tự xếp trạng thái giả thuyết khi tác giả không kết luận (Cambier, Study 4: p = .057 thành "ủng hộ một phần"). Cần sửa hướng dẫn rồi chạy lại các bài trượt.
* Lõi chạy nhanh hơn và cho câu trả lời ngắn một nửa; ở Opus chất lượng lõi tốt (trung vị 6,4%, giá trị 40/40).
* Gửi 12 tác tử cùng lúc làm cạn hạn mức 5 giờ chỉ sau vài phút; hạn mức tuần cũng đã chạm một lần. Chạy tối đa 3 tác tử một lúc.
* **Sonnet bỏ khóa `p_reported_as` ở 2 kiểm định** (bài Sansome) làm gói không qua kiểm lần đầu; đã nới schema cho khóa này tùy chọn (commit e4dd060). Các gói cũ vẫn chứa schema cũ (khóa bắt buộc).

### 9.4. Hạn chế của bài thử

9 bài (4 mới, 5 cũ) và chỉ 4 bài được kiểm mù, do một model (Sonnet) làm; chưa đối chiếu từng kiểm định ở Soscia; lượt C chỉ có 2 bài. Các tác tử dùng chung thư mục tạm nên script của nhau bị ghi đè, và một tác tử đã đọc 20 dòng script của gói khác (báo không dùng gì từ đó). Số token lấy từ báo cáo tổng của tác tử, không tách được phần ngữ cảnh gửi lại với phần làm việc.

**Còn phải làm:** chạy lại lượt C cho Sansome (hoặc bỏ, đã có 2 cặp); đối chiếu từng kiểm định ở Soscia; sửa hướng dẫn theo 9.3 rồi chạy lại các bài trượt (Soscia, Siegel, Simon); kiểm mù 5 bài còn lại; sau đó chốt hoặc sửa theo từng tiêu chí trượt.

## 10. Việc cần chủ dự án quyết

* ~~Chọn cách lấy đủ bài thử (mục 7)~~: đã chọn ghép bài cũ (19/11/2026).
* **Điều khoản nhà xuất bản:** gửi toàn văn hàng trăm bài có bản quyền cho công cụ AI có thể vướng điều khoản thuê bao của thư viện (Mục 7, `docs/ux-spec.md`). Rủi ro tăng theo số bài; đây là quyết định của chủ dự án.
