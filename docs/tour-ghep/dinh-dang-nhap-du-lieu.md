# Định dạng nhập dữ liệu tour ghép (AI Import)

Admin → Tour ghép → **Nhập hàng loạt** nhận hai loại file. Mọi file được kiểm tra trước khi ghi vào cơ sở dữ liệu; trang nhập hiện bản xem trước và lỗi theo từng dòng.

Mã nguồn kiểm tra: `lib/group-tours/import-format.ts`. Bảng dữ liệu: `database/migrations/0031_group_tours.sql`.

## Quy tắc chung

- Tour đi vào trang và khối trang chủ theo trường `market`:
  - `INTERNATIONAL` → `/tour-ghep-quoc-te` và khối "Tour ghép quốc tế";
  - `DOMESTIC` → `/tour-ghep-trong-nuoc` và khối "Tour ghép trong nước".
- Tour được nhận diện theo `code` (mã tour) nếu có, nếu không theo `market` + `slug`. Không có `slug` thì tự tạo từ tên.
- Tour **mới** luôn vào ở dạng **nháp**. Người có quyền duyệt (`group_tour.publish`) bấm hiển thị trong Admin.
- Tour **đã có**: nội dung được thay bằng nội dung trong file, trạng thái giữ nguyên, lịch khởi hành được **gộp theo ngày** (ngày trùng thì cập nhật, ngày mới thì thêm, ngày không có trong file thì giữ nguyên, không bao giờ xóa).
- Tour đang hiển thị mà người nhập không có quyền duyệt: bị bỏ qua và ghi lý do trong kết quả.
- Lịch khởi hành không giới hạn số tháng. Ngày đã qua vẫn lưu nhưng tự ẩn trên web.
- Ngày: `YYYY-MM-DD` hoặc `DD/MM/YYYY`. Tiền (VND): `14990000`, `"14.990.000"` hoặc `"14.990.000đ"`.
- Giá trẻ em/em bé dạng phần trăm (`"90%"`) được chuyển thành ghi chú "90% giá người lớn".
- Không có giá thì để trống: web hiện "Liên hệ báo giá". **Không bịa giá, ngày, khách sạn, hãng bay.**
- `internalNote` và `sourceRef` chỉ nhân viên thấy: ghi giá net, nhà điều hành, điểm cần xác nhận ở đây, không ghi vào các trường công khai.

## 1. JSON cả tour

```json
{
  "format": "minhviet.group-tours.v1",
  "tours": [
    {
      "market": "DOMESTIC",
      "code": "HL-2N1D",
      "name": "Hạ Long – Ngủ đêm du thuyền 2N1Đ",
      "route": "Hà Nội – Hạ Long – Hà Nội",
      "summary": "Hai ngày trên vịnh, ngủ đêm trên du thuyền, chèo kayak hang Luồn.",
      "durationDays": 2,
      "durationNights": 1,
      "departureCities": ["Hà Nội"],
      "region": "Miền Bắc",
      "countries": ["Quảng Ninh"],
      "destinations": ["Vịnh Hạ Long", "Hang Luồn"],
      "themes": ["Du thuyền"],
      "transportModes": ["BUS", "CRUISE"],
      "carrier": "Xe 29 chỗ",
      "transportLegs": [],
      "hotelStarsMin": 4,
      "hotelStarsMax": 4,
      "hotelNote": "Cabin đôi trên du thuyền 4 sao",
      "highlights": ["Ngắm hoàng hôn trên boong"],
      "itinerary": [
        { "day": 1, "title": "Hà Nội – Hạ Long", "meals": "Trưa, Tối", "description": "…", "overnight": "Du thuyền" },
        { "day": 2, "title": "Hang Sửng Sốt – Hà Nội", "meals": "Sáng, Trưa", "description": "…" }
      ],
      "includes": ["Xe đưa đón", "Cabin đôi"],
      "excludes": ["Đồ uống"],
      "childPolicy": ["Dưới 5 tuổi miễn phí"],
      "notes": [],
      "cancellationPolicy": [],
      "gallery": [{ "src": "https://…/anh.webp", "alt": "Du thuyền trên vịnh" }],
      "departures": [
        { "departureDate": "05/12/2026", "priceAdult": "2.590.000", "priceChild": "75%", "seatsAvailable": 12 },
        { "departureDate": "12/12/2026", "priceAdult": "2.590.000", "status": "LIMITED", "note": "Cuối tuần" }
      ],
      "internalNote": "Giá net, nhà điều hành: chỉ nhân viên thấy"
    }
  ]
}
```

Bắt buộc: `market`, `name`, `summary`, `durationDays`, `durationNights`, `region`. Còn lại không bắt buộc.

| Trường | Ý nghĩa |
|---|---|
| `transportModes` | `FLIGHT` (máy bay), `TRAIN` (tàu hỏa), `HIGH_SPEED_TRAIN` (tàu hỏa cao tốc), `BUS` (xe du lịch), `SLEEPER_BUS` (xe giường nằm), `CRUISE` (du thuyền), `FAST_FERRY` (tàu thủy cao tốc), `SPEEDBOAT` (cano cao tốc). Bộ lọc Phương tiện; ghi phương tiện chính trước |
| `carrier` | Hãng bay / nhà xe (bộ lọc Hãng bay) |
| `hotelStarsMin`, `hotelStarsMax` | 1–5 (bộ lọc Khách sạn) |
| `transportLegs[]` | `code`, `from`, `to`, `departTime`, `arriveTime`, `note` |
| `departures[].status` | `OPEN` (nhận khách), `LIMITED` (sắp đầy), `FULL` (hết chỗ), `CANCELLED` (ẩn) |
| `departures[]` khác | `returnDate`, `priceAdult`, `priceChild`/`priceChildNote`, `priceInfant`/`priceInfantNote`, `singleSupplement`, `seatsTotal`, `seatsAvailable`, `note` |
| `isFeatured`, `position` | Lên đầu danh sách và trang chủ; thứ tự (số nhỏ lên trước) |

Có thể dán thẳng một mảng tour (`[ {...}, {...} ]`) thay cho cả object.

Nút **Tải JSON tour hiện có** xuất toàn bộ tour theo đúng định dạng này: sửa rồi nhập lại được.

### Tour khởi hành hàng ngày, hàng tuần

Không cần liệt kê từng ngày. Thêm `recurrence`; ngày lễ, Tết có giá riêng vẫn ghi trong `departures`:

```json
"recurrence": {
  "pattern": "WEEKLY",
  "weekdays": [5],
  "priceAdult": 3150000,
  "priceChildNote": "75% giá người lớn (5 – 9 tuổi)",
  "note": "Không áp dụng lễ, Tết"
}
```

| Trường | Ý nghĩa |
| --- | --- |
| `pattern` | `DAILY` (hàng ngày) hoặc `WEEKLY` (hàng tuần) |
| `weekdays` | Chỉ cho `WEEKLY`: 0 = Chủ nhật, 1 = Thứ 2 … 6 = Thứ 7. Để `[]` nếu chưa rõ thứ |
| `startDate`, `endDate` | Tùy chọn, giới hạn mùa (YYYY-MM-DD) |
| khác | `priceAdult`, `priceChild`/`priceChildNote`, `priceInfant`/`priceInfantNote`, `singleSupplement`, `note` (giá là số, VND) |

### Bảng giá theo lựa chọn

Tour có nhiều mức giá theo lựa chọn của khách (hạng khách sạn, có hay không ăn trưa, điểm đón, đi xe hay tàu...): thêm `priceOptions`, web hiện bảng "Bảng giá theo lựa chọn" và lấy mức thấp nhất làm "Giá từ". Giá trẻ em, người cao tuổi của từng lựa chọn ghi trong `note`.

```json
"priceOptions": [
  { "label": "Khách sạn 3 sao phố", "priceAdult": 1950000, "note": "Happy, Maison hoặc tương đương" },
  { "label": "Khách sạn, resort khác", "note": "Giá tour không gồm khách sạn cộng giá phòng thực tế" }
]
```

Chỉ dùng giá bán cho khách lẻ, không nhập giá đối tác hay tên nhà cung cấp. Nếu nguồn là bảng giá đối tác, giá bán = giá bảng + mức cộng thêm đã thống nhất (tour Đà Nẵng: trong ngày +150.000đ; combo 2 ngày +250.000đ, 3 ngày +350.000đ, 4 ngày +450.000đ, 5 ngày +550.000đ, áp cho mọi mức giá kể cả trẻ em).

### Gợi ý câu lệnh cho AI

> Đọc chương trình tour đính kèm và trả về JSON đúng định dạng `minhviet.group-tours.v1` (xem ví dụ). Chỉ dùng thông tin có trong file. Trường nào không có thì bỏ trống, không tự đoán giá, ngày, năm, khách sạn hay hãng bay. Giá net, hoa hồng, tên nhà điều hành, mã đối tác: chỉ ghi vào `internalNote`.

## 2. CSV lịch khởi hành

Dùng khi chỉ cần cập nhật ngày, giá, chỗ trống cho tour đã có. Dấu phân cách `,` hoặc `;`. Cột `tour` là mã tour hoặc slug.

```csv
tour,departure_date,price_adult,price_child,price_child_note,price_infant,price_infant_note,single_supplement,seats_total,seats_available,status,note
dai-loan-cao-hung-dai-trung-dai-bac,20/01/2027,14.990.000,90%,,25%,,,,,OPEN,
dai-loan-cao-hung-dai-trung-dai-bac,27/01/2027,14.990.000,90%,,25%,,,,8,OPEN,
```

Bắt buộc: `tour`, `departure_date`. Có thể thêm cột `return_date`.
