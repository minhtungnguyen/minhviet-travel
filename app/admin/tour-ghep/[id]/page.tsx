import { tourListBackHref } from "@/lib/group-tours/admin-list";
import type { Metadata } from "next";
import { hasPermission, resolveActor } from "@/shared/auth/session";
import { AdminUnauthorized } from "@/components/admin/admin-unauthorized";
import { GroupTourForm } from "@/components/admin/group-tours/group-tour-form";
import { CostPanel } from "@/components/admin/group-tours/cost-panel";
import { SupplierSeatsPanel } from "@/components/admin/group-tours/supplier-seats-panel";
import { PickupPanel } from "@/components/admin/group-tour-pickups/pickup-panel";
import { PickupCostPanel } from "@/components/admin/group-tour-pickups/pickup-cost-panel";
import { pickupPriceText, summarizePickups } from "@/lib/group-tour-pickups/schema";
import { pickupPriceSources } from "@/lib/group-tour-pickups/price-check";
import { CompareGroupPanel } from "@/components/admin/group-tours/compare-group-panel";
import { toGroupPanelModel } from "@/lib/group-tours/compare";
import { todayInVietnam } from "@/lib/group-tours/derive";
import {
  loadGroupTourAdmin,
  loadTourCosts,
  loadTourFormExtras,
  loadTourPickups,
  loadTourSeats,
} from "@/app/admin/tour-ghep/load";

export const metadata: Metadata = {
  title: "Sửa tour ghép | Minh Việt Travel Admin",
};

export default async function EditGroupTourPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ve?: string | string[] }>;
}) {
  const { id } = await params;
  const { ve } = await searchParams;
  const actor = await resolveActor();
  if (!hasPermission(actor, "group_tour.read")) return <AdminUnauthorized />;
  const { service } = await loadGroupTourAdmin();
  const tour = await service.getForAdmin(actor, id);
  const extras = await loadTourFormExtras(actor, tour.websiteId);
  const costs = await loadTourCosts(actor, tour.id);
  const pickup = await loadTourPickups(actor, tour.websiteId, tour.id);
  const seats = await loadTourSeats(tour.id);
  const sameMarket = await service.listForAdmin(actor, tour.websiteId, tour.market);
  const canManage = hasPermission(actor, "group_tour.manage");
  const canPublish = hasPermission(actor, "group_tour.publish");
  const readOnly =
    !canManage || (tour.status === "PUBLISHED" && !canPublish);
  // Bước D1: nhóm cùng hành trình (needs migration 0052, already on prod).
  const groupPanel = extras.pricingReady ? (
    <CompareGroupPanel
      tourId={tour.id}
      model={toGroupPanelModel(
        tour,
        sameMarket,
        todayInVietnam(),
      )}
      readOnly={readOnly}
    />
  ) : null;
  const form = (
    <GroupTourForm
      websiteId={tour.websiteId}
      market={tour.market}
      tour={tour}
      canManage={canManage}
      canPublish={canPublish}
      pickupSummary={pickup ? summarizePickups(pickup.pickups) : undefined}
      backHref={tourListBackHref(ve, tour.market)}
      {...extras}
    />
  );
  return (
    <div className="space-y-6">
      {form}
      <SupplierSeatsPanel
        seats={seats.rows}
        webDates={tour.departures.map((d) => d.departureDate)}
        now={seats.now}
      />
      {pickup && (
        <PickupPanel
          websiteId={tour.websiteId}
          tourId={tour.id}
          pickups={pickup.pickups}
          areas={pickup.areas}
          places={pickup.places}
          otherTours={sameMarket
            .filter((t) => t.id !== tour.id)
            .map((t) => ({ id: t.id, name: t.name }))}
          prices={pickupPriceSources(tour)}
          readOnly={readOnly}
        />
      )}
      {groupPanel}
      {costs && (
        <CostPanel
          websiteId={tour.websiteId}
          tourId={tour.id}
          costs={costs.rows}
          canUpdate={costs.canUpdate}
          basePrice={
            tour.recurrence?.priceAdult ?? tour.priceOptions[0]?.priceAdult
          }
          departures={tour.departures
            .filter((d) => d.id)
            .map((d) => ({
              id: d.id as string,
              departureDate: d.departureDate,
              priceAdult: d.priceAdult,
            }))}
        />
      )}
      {pickup?.costs && pickup.pickups.length > 0 && (
        <PickupCostPanel
          tourId={tour.id}
          points={pickup.pickups.map((p) => ({
            id: p.id,
            label: [
              pickup.areas.find((a) => a.id === p.areaId)?.name,
              pickup.places.find((x) => x.id === p.placeId)?.name,
            ]
              .filter(Boolean)
              .join(": "),
            price: pickupPriceText(p),
          }))}
          costs={pickup.costs}
          canUpdate={hasPermission(actor, "group_tour.cost.update")}
        />
      )}
    </div>
  );
}
