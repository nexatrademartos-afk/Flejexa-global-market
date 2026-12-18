// Admin applicant dossier: types, validation and the isolated secure-account loader.
// Account identity (FJX ID, email, registration and verification dates, roles) must come only from the
// separately reviewed RPC below. Nothing here reads authentication tables directly or grants access; the database decides.
import { supabase } from "@/integrations/supabase/client";

// Future authorised RPC. Not installed yet: until it is, the dossier reports the account section as unavailable.
export const ROLE_APPLICATION_DOSSIER_RPC = "admin_get_role_application_dossiers";

export interface AdminApplicationDossier {
  application_id: string;
  applicant_id: string;
  fjx_id: string | null;
  account_email: string | null;
  account_created_at: string | null;
  account_confirmed_at: string | null;
  profile_full_name: string | null;
  profile_phone: string | null;
  assigned_roles: string[];
}

export type DeliveryVehicleType = "motorcycle" | "scooter" | "car";

export interface DeliveryApplicationData {
  legal_first_name: string;
  legal_last_name: string;
  vehicle_type: DeliveryVehicleType;
  vehicle_make_model: string;
  vehicle_registration: string;
  licence_expiry_date: string;
  delivery_experience: string;
  suitability_statement: string;
}

export const DELIVERY_APPLICATION_FIELDS = [
  { key: "legal_first_name", label: "Legal first name" },
  { key: "legal_last_name", label: "Legal last name" },
  { key: "vehicle_type", label: "Vehicle type" },
  { key: "vehicle_make_model", label: "Vehicle make and model" },
  { key: "vehicle_registration", label: "Vehicle registration" },
  { key: "licence_expiry_date", label: "Driver's licence expiry date" },
  { key: "delivery_experience", label: "Delivery experience" },
  { key: "suitability_statement", label: "Suitability statement" },
] as const satisfies readonly { key: keyof DeliveryApplicationData; label: string }[];

export type DeliveryFieldKey = (typeof DELIVERY_APPLICATION_FIELDS)[number]["key"];

/** Every submitted field as text, or null when missing/empty. `complete` holds the fully valid record. */
export interface ParsedDeliveryApplication {
  values: Record<DeliveryFieldKey, string | null>;
  missing: DeliveryFieldKey[];
  /** True when vehicle_type was submitted but is not one of the known values; the raw value is still shown. */
  unknownVehicleType: boolean;
  complete: DeliveryApplicationData | null;
}

const VEHICLE_TYPES: readonly DeliveryVehicleType[] = ["motorcycle", "scooter", "car"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  if (typeof value === "string") return value.trim() || null;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

function isVehicleType(value: string): value is DeliveryVehicleType {
  return (VEHICLE_TYPES as readonly string[]).includes(value);
}

/** Validates unknown application_data JSON. Returns null when it is not an object at all. */
export function parseDeliveryApplicationData(raw: unknown): ParsedDeliveryApplication | null {
  if (!isRecord(raw)) return null;
  const values = {} as Record<DeliveryFieldKey, string | null>;
  for (const field of DELIVERY_APPLICATION_FIELDS) values[field.key] = text(raw[field.key]);
  const missing = DELIVERY_APPLICATION_FIELDS.map((f) => f.key).filter(
    (key) => values[key] === null,
  );
  const vehicle = values.vehicle_type;
  const unknownVehicleType = vehicle !== null && !isVehicleType(vehicle);

  let complete: DeliveryApplicationData | null = null;
  if (missing.length === 0 && vehicle !== null && isVehicleType(vehicle)) {
    complete = {
      legal_first_name: values.legal_first_name ?? "",
      legal_last_name: values.legal_last_name ?? "",
      vehicle_type: vehicle,
      vehicle_make_model: values.vehicle_make_model ?? "",
      vehicle_registration: values.vehicle_registration ?? "",
      licence_expiry_date: values.licence_expiry_date ?? "",
      delivery_experience: values.delivery_experience ?? "",
      suitability_statement: values.suitability_statement ?? "",
    };
  }
  return { values, missing, unknownVehicleType, complete };
}

/** Submitted legal name for display, or null. Never used as the registered account name. */
export function submittedLegalName(parsed: ParsedDeliveryApplication | null): string | null {
  if (!parsed) return null;
  const name = [parsed.values.legal_first_name, parsed.values.legal_last_name]
    .filter(Boolean)
    .join(" ");
  return name || null;
}

/** application_data is not in the generated types yet; read it from the row without casting the whole row. */
export function readApplicationData(row: object): unknown {
  return "application_data" in row
    ? (row as { application_data?: unknown }).application_data
    : undefined;
}

const ROLE_TITLES: Record<string, string> = {
  delivery: "Delivery",
  warehouse: "Warehouse",
  partner: "Business Partner",
  commission: "Commission Partner",
  finance: "Finance",
  security: "Security",
  admin: "Administration",
  ceo: "CEO",
  customer: "Customer",
};

export function roleLabel(role: string): string {
  const known = ROLE_TITLES[role];
  if (known) return known;
  return (
    role
      .split(/[_\s-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ") || "Role"
  );
}

export function applicationTitle(role: string): string {
  return `${roleLabel(role)} Application`;
}

/** Short, safe reference derived from the application UUID (not the applicant's account ID). */
export function applicationReference(applicationId: string): string {
  return `APP-${applicationId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

export function statusLabel(status: string): string {
  switch (status.toLowerCase()) {
    case "pending":
      return "Pending Review";
    case "approved":
      return "Approved";
    case "rejected":
      return "Rejected";
    default:
      return status ? status.charAt(0).toUpperCase() + status.slice(1) : "Unknown";
  }
}

/** Account age from a real registration timestamp, e.g. "2 years, 3 months" or "12 days". */
export function accountAge(createdAt: string | null, now: Date = new Date()): string | null {
  if (!createdAt) return null;
  const start = new Date(createdAt);
  if (Number.isNaN(start.getTime()) || start > now) return null;
  let months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  if (now.getDate() < start.getDate()) months -= 1;
  if (months >= 1) {
    const years = Math.floor(months / 12);
    const rest = months % 12;
    const parts: string[] = [];
    if (years) parts.push(`${years} year${years === 1 ? "" : "s"}`);
    if (rest) parts.push(`${rest} month${rest === 1 ? "" : "s"}`);
    return parts.join(", ");
  }
  const days = Math.floor((now.getTime() - start.getTime()) / 86_400_000);
  if (days < 1) return "Less than a day";
  return `${days} day${days === 1 ? "" : "s"}`;
}

/** Validates RPC rows. Rows missing an application/applicant ID are dropped rather than guessed. */
export function parseDossierRows(raw: unknown): AdminApplicationDossier[] {
  if (!Array.isArray(raw)) return [];
  const rows: AdminApplicationDossier[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const applicationId = text(item["application_id"]);
    const applicantId = text(item["applicant_id"]);
    if (!applicationId || !applicantId) continue;
    const roles = Array.isArray(item["assigned_roles"])
      ? item["assigned_roles"].filter(
          (role): role is string => typeof role === "string" && role.trim() !== "",
        )
      : [];
    rows.push({
      application_id: applicationId,
      applicant_id: applicantId,
      fjx_id: text(item["fjx_id"]),
      account_email: text(item["account_email"]),
      account_created_at: text(item["account_created_at"]),
      account_confirmed_at: text(item["account_confirmed_at"]),
      profile_full_name: text(item["profile_full_name"]),
      profile_phone: text(item["profile_phone"]),
      assigned_roles: roles,
    });
  }
  return rows;
}

/** Only trust a dossier row that belongs to this exact application and applicant. */
export function dossierFor(
  application: { id: string; applicant_id: string },
  dossiers: readonly AdminApplicationDossier[],
): AdminApplicationDossier | null {
  const row = dossiers.find((d) => d.application_id === application.id);
  return row && row.applicant_id === application.applicant_id ? row : null;
}

export type DossierLoadResult =
  | { status: "ok"; rows: AdminApplicationDossier[] }
  | { status: "unavailable"; message: string }
  | { status: "denied"; message: string }
  | { status: "error"; message: string };

type UntypedRpc = (
  fn: string,
  args: { p_application_ids: string[] },
) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;

/** Isolated loader for the secure dossier RPC. Never substitutes data when the RPC is missing or refuses. */
export async function loadRoleApplicationDossiers(
  applicationIds: readonly string[],
): Promise<DossierLoadResult> {
  const ids = Array.from(new Set(applicationIds.filter(Boolean)));
  if (!ids.length) return { status: "ok", rows: [] };
  // The RPC is not in the generated Database types until the backend is installed and types regenerated.
  const rpc = supabase.rpc.bind(supabase) as unknown as UntypedRpc;
  const { data, error } = await rpc(ROLE_APPLICATION_DOSSIER_RPC, { p_application_ids: ids });
  if (error) {
    if (error.code === "PGRST202" || error.code === "42883") {
      return {
        status: "unavailable",
        message:
          "Secure account records are not connected yet. The account lookup is waiting for its backend update.",
      };
    }
    if (error.code === "42501") {
      return {
        status: "denied",
        message: "Your account is not permitted to view these applicant account records.",
      };
    }
    return {
      status: "error",
      message: `Could not load applicant account records: ${error.message}`,
    };
  }
  return { status: "ok", rows: parseDossierRows(data) };
}
