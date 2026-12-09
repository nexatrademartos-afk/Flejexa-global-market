import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  getMyDeliveryNotifications,
  getMyWallet,
  listAvailableOffers,
  listMyDeliveryJobs,
  markDeliveryNotificationRead,
} from "@/lib/delivery-service/api";
import type {
  AvailableOffer,
  CourierProfileResult,
  CourierWallet,
  DeliveryJob,
  DeliveryNotification,
} from "@/lib/delivery-service/types";

export type Resource<T> = { data: T; loading: boolean; error: string; loaded: boolean };

const initial = <T,>(data: T): Resource<T> => ({ data, loading: true, error: "", loaded: false });
const message = (err: unknown, fallback: string) =>
  err instanceof Error && err.message ? err.message : fallback;

export const NOTIFICATION_PAGE = 20;
const POLL_MS = 30000;

type DeliveryServiceValue = {
  userId: string;
  offers: Resource<AvailableOffer[]>;
  jobs: Resource<DeliveryJob[]>;
  wallet: Resource<CourierWallet | null>;
  notifications: Resource<DeliveryNotification[]>;
  hasMoreNotifications: boolean;
  unreadCount: number;
  /** Last profile result returned by the backend in this session (no self-read endpoint exists). */
  profileResult: CourierProfileResult | null;
  setProfileResult: (r: CourierProfileResult) => void;
  refreshOffers: () => Promise<void>;
  refreshJobs: () => Promise<void>;
  refreshWallet: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  loadMoreNotifications: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  refreshAll: () => Promise<void>;
};

const Ctx = createContext<DeliveryServiceValue | null>(null);

export function DeliveryServiceProvider({
  userId,
  children,
}: {
  userId: string;
  children: ReactNode;
}) {
  const [offers, setOffers] = useState(initial<AvailableOffer[]>([]));
  const [jobs, setJobs] = useState(initial<DeliveryJob[]>([]));
  const [wallet, setWallet] = useState(initial<CourierWallet | null>(null));
  const [notifications, setNotifications] = useState(initial<DeliveryNotification[]>([]));
  const [hasMoreNotifications, setHasMore] = useState(false);
  const [profileResult, setProfileResult] = useState<CourierProfileResult | null>(null);
  const inFlight = useRef<Record<string, boolean>>({});

  const guarded = useCallback(async (key: string, task: () => Promise<void>) => {
    if (inFlight.current[key]) return;
    inFlight.current[key] = true;
    try {
      await task();
    } finally {
      inFlight.current[key] = false;
    }
  }, []);

  const refreshOffers = useCallback(
    () =>
      guarded("offers", async () => {
        setOffers((r) => ({ ...r, loading: true }));
        try {
          const data = await listAvailableOffers();
          setOffers({ data, loading: false, error: "", loaded: true });
        } catch (err) {
          setOffers((r) => ({
            ...r,
            loading: false,
            loaded: true,
            error: message(err, "Available deliveries couldn't be loaded."),
          }));
        }
      }),
    [guarded],
  );

  const refreshJobs = useCallback(
    () =>
      guarded("jobs", async () => {
        setJobs((r) => ({ ...r, loading: true }));
        try {
          const data = await listMyDeliveryJobs(userId);
          setJobs({ data, loading: false, error: "", loaded: true });
        } catch (err) {
          setJobs((r) => ({
            ...r,
            loading: false,
            loaded: true,
            error: message(err, "Your deliveries couldn't be loaded."),
          }));
        }
      }),
    [guarded, userId],
  );

  const refreshWallet = useCallback(
    () =>
      guarded("wallet", async () => {
        setWallet((r) => ({ ...r, loading: true }));
        try {
          const data = await getMyWallet();
          setWallet({ data, loading: false, error: "", loaded: true });
        } catch (err) {
          setWallet((r) => ({
            ...r,
            loading: false,
            loaded: true,
            error: message(err, "Wallet status couldn't be loaded."),
          }));
        }
      }),
    [guarded],
  );

  const refreshNotifications = useCallback(
    () =>
      guarded("notifications", async () => {
        setNotifications((r) => ({ ...r, loading: true }));
        try {
          const data = await getMyDeliveryNotifications(NOTIFICATION_PAGE, 0);
          setNotifications({ data, loading: false, error: "", loaded: true });
          setHasMore(data.length === NOTIFICATION_PAGE);
        } catch (err) {
          setNotifications((r) => ({
            ...r,
            loading: false,
            loaded: true,
            error: message(err, "Notifications couldn't be loaded."),
          }));
        }
      }),
    [guarded],
  );

  const loadMoreNotifications = useCallback(
    () =>
      guarded("notifications", async () => {
        const offset = notifications.data.length;
        setNotifications((r) => ({ ...r, loading: true }));
        try {
          const more = await getMyDeliveryNotifications(NOTIFICATION_PAGE, offset);
          setNotifications((r) => {
            const seen = new Set(r.data.map((n) => n.id));
            return {
              ...r,
              loading: false,
              error: "",
              data: [...r.data, ...more.filter((n) => !seen.has(n.id))],
            };
          });
          setHasMore(more.length === NOTIFICATION_PAGE);
        } catch (err) {
          setNotifications((r) => ({
            ...r,
            loading: false,
            error: message(err, "More notifications couldn't be loaded."),
          }));
        }
      }),
    [guarded, notifications.data.length],
  );

  const markRead = useCallback(async (id: string) => {
    await markDeliveryNotificationRead(id); // throws on failure; only then update locally
    const now = new Date().toISOString();
    setNotifications((r) => ({
      ...r,
      data: r.data.map((n) => (n.id === id && !n.read_at ? { ...n, read_at: now } : n)),
    }));
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([refreshOffers(), refreshJobs(), refreshWallet(), refreshNotifications()]);
  }, [refreshOffers, refreshJobs, refreshWallet, refreshNotifications]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  // Modest background refresh while visible; no duplicate timers.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void refreshOffers();
      void refreshNotifications();
      void refreshJobs();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [refreshOffers, refreshNotifications, refreshJobs]);

  const unreadCount = notifications.data.filter((n) => !n.read_at).length;

  const value = useMemo<DeliveryServiceValue>(
    () => ({
      userId,
      offers,
      jobs,
      wallet,
      notifications,
      hasMoreNotifications,
      unreadCount,
      profileResult,
      setProfileResult,
      refreshOffers,
      refreshJobs,
      refreshWallet,
      refreshNotifications,
      loadMoreNotifications,
      markRead,
      refreshAll,
    }),
    [
      userId,
      offers,
      jobs,
      wallet,
      notifications,
      hasMoreNotifications,
      unreadCount,
      profileResult,
      refreshOffers,
      refreshJobs,
      refreshWallet,
      refreshNotifications,
      loadMoreNotifications,
      markRead,
      refreshAll,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDeliveryService() {
  const value = useContext(Ctx);
  if (!value) throw new Error("useDeliveryService must be used inside DeliveryServiceProvider");
  return value;
}

export const isWalletActive = (wallet: CourierWallet | null) =>
  (wallet?.status || "").toLowerCase() === "active";
