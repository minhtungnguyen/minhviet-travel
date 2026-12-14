import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { hasPermission, resolveActor } from "@/shared/auth/session";
import { AdminUnauthorized } from "@/components/admin/admin-unauthorized";
import { SuggestionList } from "@/components/admin/group-tours/suggestion-list";
import { loadGroupTourAdmin } from "@/app/admin/tour-ghep/load";
import {
  pendingSuggestions,
  SUGGEST_MIN_OVERLAP,
} from "@/lib/group-tours/compare";
import type { GroupTourMarket } from "@/modules/group-tours/schemas/group-tour.schema";

export const metadata: Metadata = {
  title: "Gợi ý gom nhóm tour | Minh Việt Travel Admin",
};

/**
 * Bước D1 (phương án B): every pair the system thinks is the same route,
 * waiting for a person. Like sorting the post: the machine reads the
 * address, a person checks the odd ones before they go in one bag.
 */
export default async function GroupSuggestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ market?: string; websiteId?: string }>;
}) {
  const params = await searchParams;
  const market: GroupTourMarket =
    params.market === "DOMESTIC" ? "DOMESTIC" : "INTERNATIONAL";
  const actor = await resolveActor();
  if (!hasPermission(actor, "group_tour.manage")) return <AdminUnauthorized />;
  const { service, websiteId } = await loadGroupTourAdmin(params.websiteId);
  const tours = websiteId
    ? await service.listForAdmin(actor, websiteId, market)
    : [];
  const pairs = pendingSuggestions(tours);
  const canPublish = hasPermission(actor, "group_tour.publish");

  return (
    <div className="max-w-5xl space-y-6">
      <Link
        href={`/admin/tour-ghep?market=${market}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Tour ghép
      </Link>
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">
          Gợi ý gom nhóm cùng hành trình
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Hệ thống gợi ý khi hai tour cùng số ngày, cùng nơi khởi hành và trùng
          từ {Math.round(SUGGEST_MIN_OVERLAP * 100)}% điểm đến. Chỉ nhóm đã bấm
          Đồng ý mới hiện cho khách so sánh trên trang tour. Bỏ qua thì cặp đó
          không được gợi ý lại.
        </p>
      </div>
      <div className="inline-flex rounded-full bg-secondary p-1 text-sm">
        {(["INTERNATIONAL", "DOMESTIC"] as const).map((m) => (
          <Link
            key={m}
            href={`?market=${m}`}
            className={`rounded-full px-4 py-1.5 font-semibold ${m === market ? "bg-background shadow-sm" : "text-muted-foreground"}`}
          >
            {m === "INTERNATIONAL" ? "Quốc tế" : "Trong nước"}
          </Link>
        ))}
      </div>

      <SuggestionList pairs={pairs} canPublish={canPublish} />
    </div>
  );
}
