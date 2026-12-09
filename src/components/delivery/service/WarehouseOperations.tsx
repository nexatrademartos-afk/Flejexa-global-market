import {
  Building2,
  ClipboardCheck,
  PackageCheck,
  QrCode,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { NotConnected } from "@/components/states";
import { SectionHeader } from "./ui";

const STEPS = [
  "Order assigned to a warehouse",
  "Staff start preparation",
  "Parcel prepared",
  "Parcel marked ready",
  "Ready parcel offered to eligible couriers",
  "Courier accepts the offer",
  "Courier arrives in person",
  "Staff check the courier's identity and profile",
  "Required verification",
  "Collection PIN and QR verification",
  "Staff approve or reject release",
  "Courier confirms collection",
];

const AREAS = [
  { icon: Building2, title: "Incoming & assigned orders", what: "Warehouse order queues" },
  {
    icon: PackageCheck,
    title: "Preparing & ready for collection",
    what: "Preparation and ready queues",
  },
  {
    icon: UserCheck,
    title: "Assigned courier review",
    what: "Assigned courier profiles for your warehouse",
  },
  {
    icon: QrCode,
    title: "Collection verification",
    what: "Collection PINs and courier QR scanning",
  },
  { icon: ShieldCheck, title: "Parcel release approval", what: "Release approvals" },
  { icon: ClipboardCheck, title: "Warehouse activity", what: "Warehouse activity history" },
];

/**
 * Warehouse area inside the one Delivery workspace. The backend does not yet
 * expose a secure membership read or queue listing, so no warehouse action is
 * offered and no warehouse authorisation is assumed. The action RPCs are
 * already wrapped in `warehouseApi` for when those reads exist.
 */
export function WarehouseOperations() {
  return (
    <section aria-labelledby="warehouse-heading" className="space-y-4">
      <div id="warehouse-heading">
        <SectionHeader
          title="Warehouse operations"
          description="Prepare parcels, check couriers in person and approve parcel release. Warehouse staff have final say on every release."
        />
      </div>

      <div className="rounded-xl border border-gold/40 bg-gold/5 p-4 text-sm">
        <p className="font-semibold">Warehouse membership: not verified</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Warehouse tools open once FleJexa connects a secure way to confirm your warehouse
          membership and list its orders. Until then, no warehouse actions are available here.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {AREAS.map(({ icon: Icon, title, what }) => (
          <div key={title} className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <Icon className="h-4 w-4 text-gold" aria-hidden="true" /> {title}
            </h3>
            <NotConnected what={what} />
          </div>
        ))}
      </div>

      <details className="surface rounded-2xl border p-4">
        <summary className="cursor-pointer text-sm font-semibold">
          How warehouse collection works
        </summary>
        <ol className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
          {STEPS.map((step, i) => (
            <li key={step} className="flex items-start gap-2">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-gold/15 text-[10px] font-bold text-gold">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
