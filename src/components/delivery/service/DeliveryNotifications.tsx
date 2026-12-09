import { useRef, useState } from "react";
import { Bell } from "lucide-react";
import { useDeliveryService } from "@/hooks/use-delivery-service";
import type { DeliveryNotification } from "@/lib/delivery-service/types";
import { formatDateTime, humanise } from "@/lib/delivery-service/format";
import { CardSkeleton, EmptyCard, ErrorBox, SectionHeader } from "./ui";

export function DeliveryNotifications({ onOpen }: { onOpen: (n: DeliveryNotification) => void }) {
  const {
    notifications,
    hasMoreNotifications,
    unreadCount,
    refreshNotifications,
    loadMoreNotifications,
    markRead,
  } = useDeliveryService();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const pending = useRef<Record<string, boolean>>({});

  async function open(n: DeliveryNotification) {
    if (!n.read_at && !pending.current[n.id]) {
      pending.current[n.id] = true;
      try {
        await markRead(n.id);
      } catch (err) {
        setErrors((e) => ({
          ...e,
          [n.id]: err instanceof Error && err.message ? err.message : "Couldn't mark as read.",
        }));
      } finally {
        pending.current[n.id] = false;
      }
    }
    onOpen(n);
  }

  return (
    <section aria-labelledby="notifications-heading" className="space-y-4">
      <div id="notifications-heading">
        <SectionHeader
          title="Notifications"
          description={unreadCount ? `${unreadCount} unread` : "Delivery updates sent to you."}
          onRefresh={() => void refreshNotifications()}
          refreshing={notifications.loading && notifications.loaded}
        />
      </div>
      {!notifications.loaded ? (
        <CardSkeleton label="Loading notifications" />
      ) : notifications.error && notifications.data.length === 0 ? (
        <ErrorBox message={notifications.error} onRetry={() => void refreshNotifications()} />
      ) : notifications.data.length === 0 ? (
        <EmptyCard
          icon={<Bell className="h-10 w-10" aria-hidden="true" />}
          title="No notifications yet"
          body="Delivery updates will appear here."
        />
      ) : (
        <>
          <ul className="space-y-2">
            {notifications.data.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => void open(n)}
                  className={`surface flex w-full min-h-14 items-start gap-3 rounded-2xl border p-4 text-left hover:border-gold/50 ${n.read_at ? "" : "border-gold/40"}`}
                >
                  <span
                    className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${n.read_at ? "bg-muted" : "bg-gold"}`}
                    aria-label={n.read_at ? "Read" : "Unread"}
                  />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm ${n.read_at ? "" : "font-bold"}`}>
                      {n.title || humanise(n.notification_type, "Delivery update")}
                    </span>
                    {n.body && (
                      <span className="mt-0.5 block break-words text-xs text-muted-foreground">
                        {n.body}
                      </span>
                    )}
                    <span className="mt-1 block text-[11px] text-muted-foreground">
                      {formatDateTime(n.created_at)}
                    </span>
                    {errors[n.id] && (
                      <span className="mt-1 block text-[11px] text-red-500">{errors[n.id]}</span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {notifications.error && <ErrorBox message={notifications.error} />}
          {hasMoreNotifications && (
            <button
              type="button"
              onClick={() => void loadMoreNotifications()}
              disabled={notifications.loading}
              className="btn btn-outline min-h-11 w-full"
            >
              {notifications.loading ? "Loading…" : "Load more"}
            </button>
          )}
        </>
      )}
    </section>
  );
}
