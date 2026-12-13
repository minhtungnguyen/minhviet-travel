import Link from "next/link";
import type {
  StaffListItem,
  Department,
  Position,
} from "@/modules/access-control/infrastructure/staff.repository";
import { STAFF_STATUS } from "@/lib/admin/staff-labels";

type Row = StaffListItem & { email: string };

function lastLogin(value: string | null) {
  if (!value) return "Chưa đăng nhập";
  return new Date(value).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    dateStyle: "short",
    timeStyle: "short",
  });
}

export function StaffListView({
  rows,
  departments,
  positions,
  selfId,
}: {
  rows: Row[];
  departments: Department[];
  positions: Position[];
  selfId: string;
}) {
  const deptName = new Map(departments.map((d) => [d.id, d.name]));
  const posName = new Map(positions.map((p) => [p.id, p.title]));

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
        Không có nhân viên nào khớp bộ lọc.
      </div>
    );
  }

  return (
    <>
      <ul className="space-y-3 md:hidden">
        {rows.map((r) => {
          const status = STAFF_STATUS[r.accountStatus];
          return (
            <li key={r.id}>
              <Link
                href={`/admin/users/${r.id}`}
                className="block rounded-xl border border-border bg-card p-4 active:bg-secondary/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-foreground">
                      {r.displayName}
                      {r.id === selfId && (
                        <span className="ml-2 rounded bg-secondary px-1.5 py-0.5 text-[11px] font-normal text-muted-foreground">
                          Bạn
                        </span>
                      )}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {r.email || "Không có email"}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${status.tone}`}
                  >
                    {status.label}
                  </span>
                </div>
                <div className="mt-2 text-sm text-muted-foreground">
                  {r.departmentId
                    ? (deptName.get(r.departmentId) ?? "—")
                    : "Chưa gán phòng ban"}
                  {r.positionId && ` · ${posName.get(r.positionId)}`}
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {r.roleNames.map((n) => (
                    <span
                      key={n}
                      className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800 ring-1 ring-sky-200"
                    >
                      {n}
                    </span>
                  ))}
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  Đăng nhập gần nhất: {lastLogin(r.lastLoginAt)}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="hidden overflow-x-auto rounded-xl border border-border bg-card md:block">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Nhân viên</th>
              <th className="px-4 py-3">Phòng ban · Chức vụ</th>
              <th className="px-4 py-3">Vai trò</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3">Đăng nhập gần nhất</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => {
              const status = STAFF_STATUS[r.accountStatus];
              return (
                <tr key={r.id} className="hover:bg-secondary/30">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/users/${r.id}`}
                      className="font-semibold text-foreground hover:text-primary hover:underline"
                    >
                      {r.displayName}
                    </Link>
                    {r.id === selfId && (
                      <span className="ml-2 rounded bg-secondary px-1.5 py-0.5 text-[11px] text-muted-foreground">
                        Bạn
                      </span>
                    )}
                    <div className="text-xs text-muted-foreground">
                      {r.email || "Không có email"}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {r.departmentId ? (
                      (deptName.get(r.departmentId) ?? "—")
                    ) : (
                      <span className="italic">Chưa gán phòng ban</span>
                    )}
                    {r.positionId && (
                      <span> · {posName.get(r.positionId)}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {r.roleNames.length === 0 ? (
                        <span className="text-xs italic text-muted-foreground">
                          Chưa có vai trò
                        </span>
                      ) : (
                        r.roleNames.map((n) => (
                          <span
                            key={n}
                            className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800 ring-1 ring-sky-200"
                          >
                            {n}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${status.tone}`}
                    >
                      {status.label}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                    {lastLogin(r.lastLoginAt)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
