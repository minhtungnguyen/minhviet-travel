import Link from "next/link";
import { SuggestionActions } from "@/components/admin/group-tours/suggestion-actions";
import { placeDiff, type PendingSuggestion } from "@/lib/group-tours/compare";
import { durationLabel } from "@/lib/group-tours/derive";
import { anyTourCode } from "@/lib/group-tours/tour-code";
import type { GroupTour } from "@/modules/group-tours/schemas/group-tour.schema";

const STATUS: Record<GroupTour["status"], string> = {
  DRAFT: "Nháp",
  PUBLISHED: "Đang hiện",
  ARCHIVED: "Lưu trữ",
};

function TourName({ t }: { t: GroupTour }) {
  return (
    <span className="min-w-0">
      <Link
        href={`/admin/tour-ghep/${t.id}`}
        className="font-medium text-primary hover:underline"
      >
        {t.name}
      </Link>
      <span className="block text-xs text-muted-foreground">
        {[
          anyTourCode(t),
          STATUS[t.status],
          t.compareGroup ? `nhóm ${t.compareGroup}` : "chưa có nhóm",
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
    </span>
  );
}

/** The pairs waiting on the Gợi ý gom nhóm page, each with Đồng ý / Bỏ qua. */
export function SuggestionList({
  pairs,
  canPublish,
}: {
  pairs: PendingSuggestion[];
  canPublish: boolean;
}) {
  return (
    <>
      {pairs.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Không còn gợi ý nào chờ duyệt.
        </p>
      ) : (
        <ul className="space-y-3">
          {pairs.map(({ a, b, overlap }) => {
            const diff = placeDiff(a, b);
            const locked =
              !canPublish &&
              (a.status === "PUBLISHED" || b.status === "PUBLISHED");
            return (
              <li
                key={`${a.id}-${b.id}`}
                className="space-y-3 rounded-2xl border border-border bg-card p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-900">
                    {durationLabel(a.durationDays, a.durationNights)} · trùng{" "}
                    {Math.round(overlap * 100)}% điểm đến
                  </span>
                  {locked ? (
                    <span className="text-xs text-muted-foreground">
                      Tour đang hiện trên web: cần quyền đăng tour để gom
                    </span>
                  ) : (
                    <SuggestionActions id={a.id} otherId={b.id} />
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <TourName t={a} />
                  <TourName t={b} />
                </div>
                <p className="text-xs text-muted-foreground">
                  Chung: {diff.shared.join(", ")}
                  {diff.onlyHere.length > 0 && (
                    <> · Chỉ tour trái: {diff.onlyHere.join(", ")}</>
                  )}
                  {diff.onlyThere.length > 0 && (
                    <> · Chỉ tour phải: {diff.onlyThere.join(", ")}</>
                  )}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
