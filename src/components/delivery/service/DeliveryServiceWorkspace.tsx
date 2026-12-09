import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, MoreHorizontal, Truck, X } from "lucide-react";
import { WorkspaceSwitcher } from "@/components/WorkspaceSwitcher";
import { CourierWelcome } from "@/components/delivery/CourierWelcome";
import { CourierDashboard } from "@/components/delivery/CourierDashboard";
import { DeliveryServiceProvider, useDeliveryService } from "@/hooks/use-delivery-service";
import type { DeliveryNotification } from "@/lib/delivery-service/types";
import { humanise } from "@/lib/delivery-service/format";
import {
  DELIVERY_SECTIONS,
  MOBILE_PRIMARY,
  isDeliverySection,
  type DeliverySectionId,
} from "./sections";
import { DeliveryOverview } from "./DeliveryOverview";
import { AvailableDeliveries } from "./AvailableDeliveries";
import { WarehouseOperations } from "./WarehouseOperations";
import { CollectionVerification } from "./CollectionVerification";
import { EarningsWallet } from "./EarningsWallet";
import { CourierProfileDocuments } from "./CourierProfileDocuments";
import { DeliveryNotifications } from "./DeliveryNotifications";
import { DeliveryHelp } from "./DeliveryHelp";

/** Map a notification to the delivery screen it belongs to (only internal delivery sections). */
export function sectionForNotification(
  n: Pick<DeliveryNotification, "link" | "notification_type" | "delivery_id">,
): DeliverySectionId {
  const hash = n.link?.match(/^\/workspace\/delivery#([a-z]+)$/)?.[1];
  if (isDeliverySection(hash)) return hash;
  const type = (n.notification_type || "").toLowerCase();
  if (type.includes("offer") || type.includes("available")) return "available";
  if (type.includes("collection") || type.includes("warehouse")) return "collection";
  if (type.includes("earning") || type.includes("wallet")) return "earnings";
  if (type.includes("document") || type.includes("verification") || type.includes("profile"))
    return "profile";
  return n.delivery_id ? "mine" : "notifications";
}

const readHash = (): DeliverySectionId => {
  if (typeof window === "undefined") return "overview";
  const h = window.location.hash.replace(/^#/, "");
  return isDeliverySection(h) ? h : "overview";
};

export function DeliveryServiceWorkspace({
  userId,
  name,
  accountCode,
  footer,
}: {
  userId: string;
  name: string;
  accountCode: string | null;
  /** Existing workspace-switch section, rendered unchanged under the content. */
  footer?: ReactNode;
}) {
  return (
    <DeliveryServiceProvider userId={userId}>
      <Shell userId={userId} name={name} accountCode={accountCode} footer={footer} />
    </DeliveryServiceProvider>
  );
}

function Shell({
  userId,
  name,
  accountCode,
  footer,
}: {
  userId: string;
  name: string;
  accountCode: string | null;
  footer?: ReactNode;
}) {
  const [section, setSection] = useState<DeliverySectionId>("overview");
  const [moreOpen, setMoreOpen] = useState(false);
  const [collectionId, setCollectionId] = useState<string | null>(null);
  const { unreadCount, profileResult, refreshJobs, refreshOffers } = useDeliveryService();

  useEffect(() => {
    setSection(readHash());
    const onHash = () => setSection(readHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const go = useCallback((next: DeliverySectionId) => {
    setSection(next);
    setMoreOpen(false);
    if (typeof window !== "undefined") {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}#${next}`,
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const identity = profileResult?.delivery_identity_code || accountCode;
  const current = DELIVERY_SECTIONS.find((s) => s.id === section)!;

  const navButton = (id: DeliverySectionId, compact = false) => {
    const s = DELIVERY_SECTIONS.find((x) => x.id === id)!;
    const Icon = s.icon;
    const activeNow = section === id;
    const badge = id === "notifications" && unreadCount > 0;
    return compact ? (
      <button
        key={id}
        type="button"
        onClick={() => go(id)}
        aria-current={activeNow ? "page" : undefined}
        className={`relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${activeNow ? "text-gold" : "text-muted-foreground"}`}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
        {s.short}
        {badge && (
          <span
            className="absolute right-[22%] top-1.5 min-w-4 rounded-full bg-gold px-1 text-[10px] font-bold leading-4 text-black"
            aria-label={`${unreadCount} unread`}
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>
    ) : (
      <button
        key={id}
        type="button"
        onClick={() => go(id)}
        aria-current={activeNow ? "page" : undefined}
        className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium transition-colors ${
          activeNow
            ? "bg-gold/15 text-gold"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
        }`}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="flex-1">{s.label}</span>
        {badge && (
          <span
            className="rounded-full bg-gold px-2 text-[11px] font-bold leading-5 text-black"
            aria-label={`${unreadCount} unread`}
          >
            {unreadCount}
          </span>
        )}
      </button>
    );
  };

  const openNotification = (n: DeliveryNotification) => go(sectionForNotification(n));

  return (
    <div className="w-full min-w-0 pb-24 lg:pb-0">
      <div className="lg:grid lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-6">
        <aside className="hidden lg:block" aria-label="Delivery Service navigation">
          <div className="surface sticky top-20 space-y-4 rounded-2xl border p-4">
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-gold/15 text-gold">
                <Truck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">
                  FleJexa
                </p>
                <p className="text-sm font-bold">Delivery Service</p>
              </div>
            </div>
            <div className="rounded-xl border p-3 text-xs">
              <p className="truncate font-semibold">{name}</p>
              <p className="mt-1 font-mono text-gold">{identity || "Identity not available"}</p>
              <p className="mt-1 text-muted-foreground">
                Verification:{" "}
                {profileResult ? humanise(profileResult.verification_status) : "Not available"}
              </p>
            </div>
            <nav className="space-y-1">{DELIVERY_SECTIONS.map((s) => navButton(s.id))}</nav>
            <div className="space-y-2 border-t pt-3">
              <WorkspaceSwitcher variant="row" />
              <a
                href="/shop"
                className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to marketplace
              </a>
            </div>
          </div>
        </aside>

        <div className="min-w-0 space-y-5">
          <CourierWelcome name={name} accountCode={identity} />
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold lg:hidden">
            {current.label}
          </p>
          <main>
            {section === "overview" && <DeliveryOverview go={go} />}
            {section === "available" && (
              <AvailableDeliveries onAccepted={() => void refreshJobs()} />
            )}
            {section === "mine" && (
              <CourierDashboard
                userId={userId}
                onOpenCollection={(id) => {
                  setCollectionId(id);
                  go("collection");
                }}
                onChanged={() => {
                  void refreshJobs();
                  void refreshOffers();
                }}
              />
            )}
            {section === "warehouse" && <WarehouseOperations />}
            {section === "collection" && (
              <CollectionVerification selectedId={collectionId} onSelect={setCollectionId} />
            )}
            {section === "earnings" && <EarningsWallet />}
            {section === "profile" && <CourierProfileDocuments />}
            {section === "notifications" && <DeliveryNotifications onOpen={openNotification} />}
            {section === "help" && <DeliveryHelp />}
          </main>
          {footer}
        </div>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Delivery Service sections"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {MOBILE_PRIMARY.map((id) => navButton(id, true))}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-expanded={moreOpen}
          aria-current={!MOBILE_PRIMARY.includes(section) ? "page" : undefined}
          className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            !MOBILE_PRIMARY.includes(section) ? "text-gold" : "text-muted-foreground"
          }`}
        >
          <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
          More
        </button>
      </nav>

      {moreOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="More delivery sections"
        >
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-black/60"
            onClick={() => setMoreOpen(false)}
          />
          <div className="absolute inset-x-0 bottom-0 max-h-[80vh] space-y-1 overflow-y-auto rounded-t-3xl border-t bg-background p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-bold">Delivery Service</p>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="grid h-11 w-11 place-items-center rounded-full"
                aria-label="Close"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {DELIVERY_SECTIONS.filter((s) => !MOBILE_PRIMARY.includes(s.id)).map((s) =>
              navButton(s.id),
            )}
            <div className="space-y-2 border-t pt-3">
              <WorkspaceSwitcher variant="row" />
              <a
                href="/shop"
                className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm text-muted-foreground"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to marketplace
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
