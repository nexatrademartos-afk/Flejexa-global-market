import { supabase } from "@/integrations/supabase/client";
import type {
  CourierRegistrationInput,
CourierRegistrationSnapshot,
  AssignedCourierProfile,
  AssignedDeliveryDetails,
  AvailableOffer,
  CollectionQr,
  CourierProfileInput,
  CourierProfileResult,
  CourierWallet,
  DeliveryEarning,
  DeliveryJob,
  DeliveryNotification,
  DeliveryRpcArgs,
  DeliveryRpcName,
  WarehouseCollectionStart,
} from "./types";
import { DELIVERY_JOB_COLUMNS } from "./types";

/**
 * All Delivery Service backend access goes through this module.
 * The backend (RPCs + RLS) is the authority for every action; nothing here
 * simulates a result. Errors are thrown as DeliveryApiError so screens can
 * show the genuine backend message.
 */

export class DeliveryApiError extends Error {
  code: string | null;
  constructor(message: string, code: string | null = null) {
    super(message);
    this.name = "DeliveryApiError";
    this.code = code;
  }
  get isPermission() {
    return this.code === "42501" || /permission|not authori[sz]ed|forbidden/i.test(this.message);
  }
}

type RpcResponse = { data: unknown; error: { message?: string; code?: string } | null };
type RpcCaller = (fn: string, args?: Record<string, unknown>) => PromiseLike<RpcResponse>;
type QueryBuilder = PromiseLike<RpcResponse> & {
  select: (cols: string) => QueryBuilder;
  eq: (col: string, value: unknown) => QueryBuilder;
  order: (col: string, opts: { ascending: boolean }) => QueryBuilder;
  limit: (n: number) => QueryBuilder;
  maybeSingle: () => PromiseLike<RpcResponse>;
};

// The delivery RPCs and columns are not in the generated types yet. This is
// the single, narrowly typed bridge to them.
const client = supabase as unknown as {
  rpc: RpcCaller;
  from: (table: string) => QueryBuilder;
  storage: {
    from: (bucket: string) => {
      upload: (
        path: string,
        file: File,
        opts: { upsert: boolean; contentType?: string },
      ) => PromiseLike<{ data: { path: string } | null; error: { message?: string } | null }>;
    };
  };
};

function toError(error: { message?: string; code?: string } | null, fallback: string) {
  return new DeliveryApiError(error?.message || fallback, error?.code ?? null);
}

export async function callDeliveryRpc<T>(
  name: DeliveryRpcName,
  args: DeliveryRpcArgs[DeliveryRpcName],
): Promise<T> {
  let response: RpcResponse;
  try {
    response = await client.rpc(name, args as Record<string, unknown>);
  } catch (err) {
    throw new DeliveryApiError(
      err instanceof Error && err.message
        ? err.message
        : "Network error. Check your connection and try again.",
    );
  }
  if (response.error) throw toError(response.error, "The delivery service rejected this request.");
  return response.data as T;
}

const asRows = <T>(data: unknown): T[] =>
  Array.isArray(data) ? (data as T[]) : data ? [data as T] : [];
const firstRow = <T>(data: unknown): T | null => asRows<T>(data)[0] ?? null;

// ---- Courier ---------------------------------------------------------------

export async function listAvailableOffers() {
  return asRows<AvailableOffer>(await callDeliveryRpc("courier_list_available_offers", {}));
}

export async function acceptAvailableOffer(deliveryId: string) {
  return callDeliveryRpc<unknown>("courier_accept_available_offer", { p_delivery_id: deliveryId });
}

export async function listMyDeliveryJobs(userId: string): Promise<DeliveryJob[]> {
  const { data, error } = await client
    .from("delivery_jobs")
    .select(DELIVERY_JOB_COLUMNS)
    .eq("assigned_courier_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw toError(error, "We couldn't load your deliveries.");
  return asRows<DeliveryJob>(data);
}

export async function getAssignedDeliveryDetails(deliveryId: string) {
  return firstRow<AssignedDeliveryDetails>(
    await callDeliveryRpc("courier_get_assigned_delivery_details", { p_delivery_id: deliveryId }),
  );
}

export async function advanceDelivery(deliveryId: string, action: string, note: string | null) {
  return callDeliveryRpc<unknown>("courier_advance_delivery", {
    p_delivery_id: deliveryId,
    p_action: action,
    p_note: note,
  });
}

export async function requestDeliveryPin(deliveryId: string, requestId: string) {
  return firstRow<{ challenge_id?: string; expires_at?: string | null }>(
    await callDeliveryRpc("courier_request_delivery_pin", {
      p_delivery_id: deliveryId,
      p_request_id: requestId,
    }),
  );
}

export async function verifyDeliveryPin(deliveryId: string, pin: string) {
  const result = await callDeliveryRpc<unknown>("courier_verify_delivery_pin", {
    p_delivery_id: deliveryId,
    p_pin_code: pin,
  });
  return result === true;
}

export async function confirmDeliveryHandover(deliveryId: string) {
  return callDeliveryRpc<unknown>("courier_confirm_delivery_handover", {
    p_delivery_id: deliveryId,
  });
}

export async function getMyDeliveryEarnings(limit: number, offset: number) {
  return asRows<DeliveryEarning>(
    await callDeliveryRpc("courier_get_my_delivery_earnings", { p_limit: limit, p_offset: offset }),
  );
}

export async function getMyWallet(): Promise<CourierWallet | null> {
  const { data, error } = await client
    .from("wallets")
    .select("wallet_number, currency, status")
    .maybeSingle();
  if (error) throw toError(error, "We couldn't load your wallet status.");
  return (data as CourierWallet | null) ?? null;
}

export async function saveMyCourierProfile(input: CourierProfileInput) {
  const row = firstRow<CourierProfileResult>(
    await callDeliveryRpc("courier_create_or_update_my_profile", input),
  );
  if (!row)
    throw new DeliveryApiError("The delivery service did not confirm your profile was saved.");
  return row;
}

export async function getMyCourierRegistration() {
  return callDeliveryRpc<CourierRegistrationSnapshot>(
    "courier_get_my_registration",
    {},
  );
}

export async function submitMyCourierRegistration(
  input: CourierRegistrationInput,
) {
  return callDeliveryRpc<{
    application_id: string;
    courier_profile_id: string;
    delivery_identity_code: string;
    profile_verification_status: string;
    application_status: string;
    saved: boolean;
  }>("courier_submit_registration", input);
                                         }

export const DELIVERY_PRIVATE_BUCKET = "delivery-private";

/** Build a private storage path whose first folder is the signed-in user's ID (required by the bucket policy). */
export function privateDeliveryPath(
  userId: string,
  folder: "profile" | "documents",
  fileName: string,
  now = Date.now(),
) {
  const safe =
    fileName
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(-80) || "file";
  return `${userId}/${folder}/${now}-${safe}`;
}

export async function uploadPrivateDeliveryFile(path: string, file: File) {
  const { data, error } = await client.storage
    .from(DELIVERY_PRIVATE_BUCKET)
    .upload(path, file, file.type ? { upsert: false, contentType: file.type } : { upsert: false });
  if (error || !data) throw toError(error, "The file could not be uploaded.");
  return data.path;
}

export async function registerMyDocument(args: DeliveryRpcArgs["courier_register_my_document"]) {
  return callDeliveryRpc<unknown>("courier_register_my_document", args);
}

export async function getMyCollectionQr(deliveryId: string) {
  const row = firstRow<CollectionQr>(
    await callDeliveryRpc("courier_get_my_collection_qr", { p_delivery_id: deliveryId }),
  );
  if (!row?.collection_id || !row.qr_token)
    throw new DeliveryApiError("No collection code was issued for this delivery.");
  return row;
}

export async function verifyWarehouseCollectionPin(collectionId: string, pin: string) {
  return callDeliveryRpc<unknown>("courier_verify_warehouse_collection_pin", {
    p_collection_id: collectionId,
    p_pin: pin,
  });
}

export async function confirmWarehouseCollection(collectionId: string) {
  return callDeliveryRpc<unknown>("courier_confirm_warehouse_collection", {
    p_collection_id: collectionId,
  });
}

// ---- Notifications ---------------------------------------------------------

export async function getMyDeliveryNotifications(limit: number, offset: number) {
  return asRows<DeliveryNotification>(
    await callDeliveryRpc("get_my_delivery_notifications", { p_limit: limit, p_offset: offset }),
  );
}

export async function markDeliveryNotificationRead(id: string) {
  return callDeliveryRpc<unknown>("mark_my_delivery_notification_read", { p_notification_id: id });
}

// ---- Warehouse (ready for connection; requires verified membership) --------

export const warehouseApi = {
  startPreparation: (deliveryId: string) =>
    callDeliveryRpc<unknown>("warehouse_start_delivery_preparation", { p_delivery_id: deliveryId }),
  markReady: (deliveryId: string) =>
    callDeliveryRpc<unknown>("warehouse_mark_delivery_ready", { p_delivery_id: deliveryId }),
  getAssignedCourierProfile: async (deliveryId: string) =>
    firstRow<AssignedCourierProfile>(
      await callDeliveryRpc("warehouse_get_assigned_courier_profile", {
        p_delivery_id: deliveryId,
      }),
    ),
  beginCollection: async (deliveryId: string) =>
    firstRow<WarehouseCollectionStart>(
      await callDeliveryRpc("warehouse_begin_delivery_collection", { p_delivery_id: deliveryId }),
    ),
  scanCourierQr: (collectionId: string, qrToken: string) =>
    callDeliveryRpc<unknown>("warehouse_scan_courier_collection_qr", {
      p_collection_id: collectionId,
      p_qr_token: qrToken,
    }),
  approveRelease: (collectionId: string) =>
    callDeliveryRpc<unknown>("warehouse_approve_delivery_release", {
      p_collection_id: collectionId,
    }),
};
