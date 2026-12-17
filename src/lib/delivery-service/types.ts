/**
 * Verified frontend contracts for the FleJexa Delivery Service backend.
 *
 * These mirror the public RPCs and tables supplied by the backend owner. They
 * are not yet present in the generated Supabase types, so they live here,
 * narrowly scoped to delivery. Do not add fields that the backend does not
 * return.
 */

export type AvailableOffer = {
  delivery_id: string;
  order_reference: string | null;
  recipient_name: string | null;
  destination_address: string | null;
  parcel_summary: string | null;
  courier_earning_cents: number | null;
  distance_km: number | null;
  warehouse_name: string | null;
  offered_at: string | null;
};

export type DeliveryJob = {
  id: string;
  order_id: string | null;
  status: string;
  assigned_at: string | null;
  accepted_at: string | null;
  picked_up_at: string | null;
  out_for_delivery_at: string | null;
  arrived_at: string | null;
  completed_at: string | null;
  failed_at: string | null;
  failure_reason: string | null;
  created_at: string;
  updated_at: string | null;
  fulfillment_state: string | null;
  warehouse_id: string | null;
  preparation_started_at: string | null;
  ready_for_delivery_at: string | null;
  warehouse_released_at: string | null;
};

export const DELIVERY_JOB_COLUMNS =
  "id, order_id, status, assigned_at, accepted_at, picked_up_at, out_for_delivery_at, arrived_at, completed_at, failed_at, failure_reason, created_at, updated_at, fulfillment_state, warehouse_id, preparation_started_at, ready_for_delivery_at, warehouse_released_at";

export type AssignedDeliveryDetails = {
  delivery_id: string;
  order_reference: string | null;
  delivery_status: string | null;
  recipient_name: string | null;
  recipient_phone: string | null;
  destination_address: string | null;
  parcel_summary: string | null;
  courier_earning_cents: number | null;
  distance_km: number | null;
  warehouse_name: string | null;
  warehouse_address: string | null;
};

export type DeliveryEarning = {
  delivery_id: string;
  amount_cents: number | null;
  earning_status: string | null;
  created_at: string | null;
  credited_at: string | null;
};

export type DeliveryNotification = {
  id: string;
  delivery_id: string | null;
  notification_type: string | null;
  title: string | null;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
};

export type CourierWallet = {
  wallet_number: string | null;
  currency: string | null;
  status: string | null;
};

export type CourierProfileInput = {
  p_legal_first_name: string;
  p_legal_last_name: string;
  p_profile_photo_path: string;
  p_vehicle_type: string;
  p_vehicle_make_model: string | null;
  p_vehicle_registration: string | null;
  p_licence_expiry_date: string | null;
};

export type CourierProfileResult = {
  courier_profile_id: string;
  delivery_identity_code: string | null;
  verification_status: string | null;
};

export type CourierRegistrationSnapshot = {
  identity: {
    person_code: string | null;
    delivery_identity_code: string | null;
    full_name: string | null;
    email: string | null;
    email_verified: boolean;
    phone: string | null;
  };
  profile: {
    id: string;
    legal_first_name: string | null;
    legal_last_name: string | null;
    profile_photo_path: string | null;
    vehicle_type: string | null;
    vehicle_make_model: string | null;
    vehicle_registration: string | null;
    licence_required: boolean;
    licence_expiry_date: string | null;
    verification_status: string | null;
    delivery_identity_code: string | null;
  } | null;
  documents: Array<{
    id: string;
    document_type: string;
    storage_path: string;
    verification_status: string;
    issued_at: string | null;
    expires_at: string | null;
    review_note: string | null;
    created_at: string;
  }>;
  application: {
    id: string;
    status: string;
    application_message: string | null;
    created_at: string;
    updated_at: string | null;
    reviewed_at: string | null;
    review_notes: string | null;
  } | null;
};

export type CourierRegistrationDocumentInput = {
  document_type: string;
  storage_path: string;
  issued_at?: string | null;
  expires_at?: string | null;
};

export type CourierRegistrationInput = CourierProfileInput & {
  p_documents: CourierRegistrationDocumentInput[];
};

export type CollectionQr = {
  collection_id: string;
  qr_token: string;
  expires_at: string | null;
};

export type WarehouseCollectionStart = {
  collection_id: string;
  collection_pin: string;
  expires_at: string | null;
};

/** Fields the warehouse sees about the assigned courier. Shape beyond these is shown as returned. */
export type AssignedCourierProfile = {
  delivery_identity_code?: string | null;
  legal_first_name?: string | null;
  legal_last_name?: string | null;
  profile_photo_path?: string | null;
  phone?: string | null;
  vehicle_type?: string | null;
  vehicle_make_model?: string | null;
  vehicle_registration?: string | null;
  trust_level?: number | string | null;
  successful_deliveries?: number | null;
  [key: string]: unknown;
};

/** Every RPC the Delivery Service frontend is allowed to call, with its arguments. */
export type DeliveryRpcArgs = {
  courier_get_my_registration: Record<string, never>;
courier_submit_registration: CourierRegistrationInput;
  courier_list_available_offers: Record<string, never>;
  courier_accept_available_offer: { p_delivery_id: string };
  courier_get_assigned_delivery_details: { p_delivery_id: string };
  courier_advance_delivery: { p_delivery_id: string; p_action: string; p_note: string | null };
  courier_request_delivery_pin: { p_delivery_id: string; p_request_id: string };
  courier_verify_delivery_pin: { p_delivery_id: string; p_pin_code: string };
  courier_confirm_delivery_handover: { p_delivery_id: string };
  courier_get_my_delivery_earnings: { p_limit: number; p_offset: number };
  courier_create_or_update_my_profile: CourierProfileInput;
  courier_register_my_document: {
    p_document_type: string;
    p_storage_path: string;
    p_issued_at: string | null;
    p_expires_at: string | null;
  };
  courier_get_my_collection_qr: { p_delivery_id: string };
  courier_verify_warehouse_collection_pin: { p_collection_id: string; p_pin: string };
  courier_confirm_warehouse_collection: { p_collection_id: string };
  get_my_delivery_notifications: { p_limit: number; p_offset: number };
  mark_my_delivery_notification_read: { p_notification_id: string };
  warehouse_start_delivery_preparation: { p_delivery_id: string };
  warehouse_mark_delivery_ready: { p_delivery_id: string };
  warehouse_get_assigned_courier_profile: { p_delivery_id: string };
  warehouse_confirm_assigned_courier_review: {
    p_delivery_id: string;
    p_decision: string;
    p_review_note: string | null;
  };
  warehouse_begin_delivery_collection: { p_delivery_id: string };
  warehouse_scan_courier_collection_qr: { p_collection_id: string; p_qr_token: string };
  warehouse_approve_delivery_release: { p_collection_id: string };
};

export type DeliveryRpcName = keyof DeliveryRpcArgs;
