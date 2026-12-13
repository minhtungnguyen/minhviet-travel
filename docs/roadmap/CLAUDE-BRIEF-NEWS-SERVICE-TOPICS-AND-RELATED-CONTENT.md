# Claude Code Brief — News Service Topics & Related Editorial Content

> **Mục tiêu:** hoàn thiện luồng CMS và website để một bài viết có thể gắn đúng một chuyên mục biên tập chính nhưng liên quan đến nhiều nhóm dịch vụ; các landing dịch vụ có thể hiển thị đúng bài hữu ích từ cùng một nguồn CMS.
>
> Đây là brief triển khai có phạm vi riêng. Trước khi sửa code, tìm và đọc mọi `AGENTS.md` áp dụng (repo hiện tại có thể không có `AGENTS.md` ở thư mục gốc); nếu không tìm thấy, không dừng công việc—đọc `CLAUDE.md`, `README.md`, package scripts và các quy ước kiến trúc/migration/RBAC trong repo. Đọc brief tổng thể `docs/KE_HOACH_CLAUDE_MINH_VIET_TRAVEL_DIGITAL_PLATFORM.md` (đặc biệt mục 2E), kiến trúc CMS/News, migration policy, RBAC/RLS và trạng thái working tree hiện tại. Audit trước, trình bày phát hiện/thiết kế ngắn gọn, sau đó triển khai theo các cổng bên dưới. Không ghi đè công việc chưa commit của người khác.

## 1. Bối cảnh đã xác nhận

- CMS dùng `cms_pages`/`cms_page_versions` cho bài viết; News không phải một kho nội dung độc lập.
- UI hiện có trường “Chuyên mục” dạng dropdown đơn. `news_article_categories.page_id` là khóa chính và repository upsert theo `page_id`, nên mỗi bài hiện chỉ gắn được **một chuyên mục biên tập**.
- Không đổi trường “Chuyên mục” hiện tại thành multi-select. Giữ một chuyên mục chính cho phân loại/listing hiện hữu; bổ sung khái niệm riêng **“Chủ đề dịch vụ liên quan”** cho phép gắn nhiều chủ đề, ví dụ Vé máy bay, Vé vui chơi, Tour, Khách sạn & resort, Du thuyền, Thuê xe, Visa/Bảo hiểm, Combo, MICE.
- Mã nguồn trang `/ve-may-bay` có `FlightTravelGuideSection`, nhưng dữ liệu đang lấy từ seed tĩnh và href dùng `/cam-nang-bay/...`; repo hiện không có `app/cam-nang-bay`. Phải xác minh URL public thực tế trước khi đổi, không để link 404.
- `/ve-vui-choi` hiện chưa có section lấy bài từ News/CMS. Các landing dịch vụ khác cần audit trước khi mở rộng.
- Quy tắc nội dung: dữ liệu đã duyệt là nguồn chuẩn; bài chỉ hiển thị công khai khi published/current, đúng website/locale, còn hiệu lực và có URL đích thật. Không gọi AI để gắn topic/chọn bài theo từng lần render.

## 2. Kết quả cần đạt

1. Biên tập viên hiểu rõ hai trường khác nhau và gán nhiều chủ đề dịch vụ cho một bài một cách nhanh, rõ trên desktop lẫn mobile.
2. Dữ liệu quan hệ được lưu có cấu trúc, toàn vẹn tham chiếu, phân quyền và chính sách public/staff phù hợp; không lưu danh sách ID trong JSON nếu cần truy vấn quan hệ.
3. Mỗi landing dịch vụ có thể lấy các bài thật sự liên quan từ cùng CMS, theo cấu hình và quy tắc ổn định; không có nội dung thì ẩn section.
4. Section giúp khách tiếp tục hành trình tìm hiểu → đọc hướng dẫn → quay lại dịch vụ/gửi yêu cầu; không lấn át luồng tìm kiếm/sản phẩm/CTA.
5. Tạo liên kết nội bộ có ngữ cảnh, dễ crawl; không tuyên bố thứ hạng/GEO được bảo đảm.

## 3. Giai đoạn A — Audit và quyết định thiết kế

Đối chiếu source code và database thực tế trước khi thiết kế. Báo cáo ngắn các điểm sau:

- News category/article assignment, CMS versioning, publish/unpublish, locale, website scope và slug/public route.
- RLS/policies, server actions, permission checks, audit log và generated database types.
- Admin create form/editor/list filters; News homepage/list/article detail; mọi section bài viết/cẩm nang theo dịch vụ; route, canonical, sitemap, cache/revalidation.
- Đường đi hiện tại của `FlightArticle` seed và link `/cam-nang-bay/...`; kiểm tra route này trên repo và production nếu có quyền truy cập. Không thay link bằng phỏng đoán.
- Các bảng quan hệ nhiều-nhiều hiện có trong dự án (tour categories, attraction product categories) để tái sử dụng pattern phù hợp.

Đề xuất và ghi rõ trước khi migration:

- Giữ `news_categories`/`news_article_categories` làm **một chuyên mục biên tập chính**.
- Tạo/reuse taxonomy **service topics** riêng và quan hệ nhiều-nhiều article ↔ topic. Mỗi topic có key/slug ổn định, tên hiển thị, trạng thái, thứ tự; mỗi quan hệ có khóa ngoại, unique pair, index phục vụ truy vấn ngược và quy tắc xóa/an toàn. Không dùng tên hiển thị làm khóa logic.
- Phạm vi tối thiểu cho topic: vé máy bay, vé vui chơi, tour, khách sạn & resort, du thuyền, thuê xe, visa/bảo hiểm, combo, MICE. Audit sản phẩm/site hiện có để điều chỉnh danh sách hợp lý; không tạo topic không có trang/dịch vụ thật.
- Mô hình không được khóa cứng topic với một URL duy nhất nếu nhiều trang có thể phục vụ cùng chủ đề. Nêu cách map service key sang route/page config và cách vận hành khi URL đổi.
- Xác định migration additive, backfill an toàn và rollback. Không tự xóa/ghi đè category cũ. Nếu gán topic ban đầu từ chuyên mục hiện tại, chỉ backfill trường hợp ngữ nghĩa chắc chắn; danh sách không chắc phải để trống cho biên tập duyệt.

**Cổng A:** gửi sơ đồ ngắn, migration preview, permission/RLS plan, danh sách file dự kiến và rủi ro. Chỉ sang implementation sau khi thiết kế không trùng/không phá schema hiện hữu; không áp dụng migration production một cách âm thầm.

## 4. Giai đoạn B — CMS biên tập nhiều chủ đề

- Giữ “Chuyên mục chính” là một lựa chọn đơn, bắt buộc nếu quy tắc hiện tại yêu cầu.
- Bổ sung “Chủ đề dịch vụ liên quan” là multi-select dạng searchable chips/combobox phù hợp design system hiện có; có thể chọn 0–n chủ đề, hiển thị tên dễ hiểu, cho phép bỏ chọn, hỗ trợ bàn phím và mobile.
- Đặt helper text giải thích rõ: chuyên mục chính dùng phân loại bài; chủ đề dịch vụ dùng kết nối bài với các trang dịch vụ. Không chỉ dựa vào màu sắc để phân biệt.
- Hiển thị các topic đã chọn trong editor và trang quản trị danh sách/filter nếu hợp lý. Lưu nhiều lần phải idempotent, không tạo quan hệ trùng. Lỗi lưu phải giữ lựa chọn của người dùng và báo rõ.
- Validate website scope/active topic và permission phía server; RLS phải bảo vệ thao tác đọc/ghi. Không coi việc ẩn nút ở UI là kiểm soát quyền.
- Nếu dự án có version/draft, xác định rõ topic metadata thuộc page hay version theo ngữ nghĩa. Không làm nội dung nháp xuất hiện công khai; publish/revert phải cho kết quả nhất quán.
- Có audit event phù hợp khi thay đổi gán topic nếu convention hiện tại áp dụng; không thêm log dư thừa nếu hệ thống đã ghi đầy đủ.

## 5. Giai đoạn C — Truy vấn và section bài viết liên quan

- Tạo/reuse service/query chung phía server để nhận website, locale, service topic, limit và optional curated ordering; chỉ trả metadata công khai cần cho card. Không query N+1 và không đọc service-role secret ở client.
- Chỉ trả `cms_pages.deleted_at is null` + version current/published; kiểm tra locale/site; loại bài hết hạn nếu có expiry. Sắp xếp có quy tắc rõ (editorial priority/featured rồi ngày xuất bản) và tie-break ổn định; không gọi LLM.
- Dùng một section/component dùng chung, responsive, thường tối đa 3 card phù hợp. Card gồm ảnh có alt, tiêu đề, excerpt ngắn, ngày đăng/cập nhật nếu dữ liệu đáng tin, liên kết HTML crawlable. Kiểm tra ảnh hợp lệ/fallback theo chuẩn ảnh hiện có.
- Section tiêu đề theo ngữ cảnh, ví dụ “Cẩm nang vé máy bay” hoặc “Kinh nghiệm chọn vé vui chơi”; không lặp một heading rập khuôn trên mọi trang. Cho phép CMS bật/tắt/đặt heading/intro/vị trí/limit ở mức cần thiết, tránh biến mọi thứ thành cấu hình phức tạp.
- Không render section khi 0 bài phù hợp; không hiện placeholder “đang cập nhật”, tin chung chung, nội dung nháp hoặc card seed giả.
- Thiết kế vị trí theo UX từng trang, ưu tiên sau khi khách hiểu dịch vụ/sản phẩm và trước điểm kết thúc hợp lý; giữ CTA chính dễ thấy. Không đặt module bài viết lên trên công cụ tìm/booking nếu điều đó làm chậm mục tiêu mua.
- Triển khai pilot ở `/ve-may-bay` và `/ve-vui-choi` nếu audit thấy đủ bài phù hợp. Các landing khác phải có đề xuất/điểm số ưu tiên; không tự phủ tất cả routes trong đợt này.
- `/ve-may-bay`: chuyển nội dung seed sang nguồn CMS hoặc giữ seed chỉ cho preview không public; đảm bảo link dẫn tới route bài thật, canonical đúng và không trùng nội dung CMS. Xử lý các `/cam-nang-bay/...` theo quyết định route/redirect có căn cứ.
- `/ve-vui-choi`: hiển thị section chỉ khi có bài liên quan đã duyệt; không tạo nội dung chỉ để lấp section.

## 6. SEO, GEO, hiệu năng và biên tập

- SEO có cơ sở ở đây là crawlable internal links, anchor text tự nhiên/mô tả chính xác, route 200/canonical/sitemap chính xác, liên kết dịch vụ ↔ hướng dẫn có ngữ cảnh. Không nhồi từ khóa, tạo landing/article trùng ý định tìm kiếm hoặc nhân bản bài trên các đường dẫn khác nhau.
- GEO là mục tiêu về khả năng hiểu/truy xuất nội dung, không phải cam kết vị trí hiển thị. Bài cần trả lời vấn đề cụ thể, có nguồn/kinh nghiệm thật, tác giả/người rà soát và ngày cập nhật khi phù hợp; không thêm schema chỉ để “được AI chọn”. Chỉ dùng structured data phản ánh đúng nội dung nhìn thấy.
- Nội dung động lấy trên server; tránh tăng JS và gọi API từ browser khi không cần. Dùng query batch/index/cache phù hợp; publish, unpublish hoặc thay topic phải revalidate đúng landing/service page và cache liên quan.
- Không hiển thị thông tin thời hạn (giá vé, quy định hãng, chính sách, lịch/giờ mở cửa) quá hạn như dữ kiện đang đúng. Nếu CMS chưa có expiry/review workflow, ghi nhận gap và đề xuất phạm vi tối thiểu, không tự phát minh dữ liệu.
- Theo dõi baseline và sau pilot: số bài eligible mỗi topic, section impressions/clicks, CTR card, đọc tiếp, quay lại dịch vụ, click CTA, Lead/booking quy nguồn, broken links, thời gian tải. Kết quả SEO/GEO đo dài hạn; không quy kết do một section khi chưa đủ dữ liệu.

## 7. Tiêu chí nghiệm thu

- Bài viết vẫn có đúng một chuyên mục chính, đồng thời có thể gắn nhiều service topics và lưu/đọc lại chính xác sau refresh.
- Mọi quan hệ có khóa ngoại/unique/index cần thiết; RLS và server permission được kiểm tra; migration có preview/backfill/rollback và không làm mất category hiện hữu.
- Thao tác tạo/sửa bài, đổi chuyên mục chính, thêm/bớt nhiều topics, topic inactive, thiếu quyền và lỗi DB có trạng thái UX rõ ràng.
- Landing chỉ hiển thị bài published/current, đúng topic/site/locale và URL hợp lệ; không có bài phù hợp thì section biến mất; unpublish/removing topic phản ánh đúng sau revalidation.
- Link cẩm nang bay không dẫn 404; URL bài viết canonical/sitemap nhất quán; các link card là anchor crawlable.
- UI section hoạt động ở desktop/mobile, hỗ trợ keyboard/focus, không che Mascot/CTA/nội dung chính và không có layout shift đáng kể do ảnh thiếu kích thước.
- Claude cung cấp báo cáo gồm: audit evidence, quyết định mô hình, migrations áp dụng/chưa áp dụng, danh sách file, quyền/RLS, route/revalidation, kết quả kiểm tra hiện có, screenshot hoặc mô tả UI, rủi ro còn lại và cách rollback. Không tuyên bố production/deploy hoàn tất nếu chưa thực sự triển khai.

## 8. Ranh giới phạm vi

- Không viết hàng loạt bài mới trong task này; chỉ dùng bài hiện có để kiểm chứng luồng. Có thể liệt kê thiếu hụt nội dung theo topic để nhóm biên tập xử lý.
- Không tạo thêm kho tin, CMS, search engine hoặc AI agent song song.
- Không tự publish/deploy production hoặc áp migration production nếu chưa có quyền/phê duyệt theo quy trình repository.
- Không chạy công cụ hoặc script có thể xóa/sửa dữ liệu thật trong lúc audit. Trước mọi thao tác dữ liệu, xác định rõ môi trường và có bản rollback.
