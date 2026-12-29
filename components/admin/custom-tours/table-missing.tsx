/** Shown while the website runs on the built-in list because SQL 0078 has not been run on this database. */
export function ProgramsTableMissing() {
  return (
    <div className="max-w-2xl space-y-3">
      <h1 className="font-display text-2xl font-bold text-foreground">Tour đoàn thiết kế riêng</h1>
      <p role="alert" className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Máy chủ chưa chạy SQL 0078 (bảng chương trình mẫu), nên chưa sửa được ở đây. Khách vẫn xem trang chương trình mẫu bình thường. Chạy xong SQL thì tải lại trang này.
      </p>
    </div>
  )
}
