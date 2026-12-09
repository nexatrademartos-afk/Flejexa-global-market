import { useRef, useState, type FormEvent } from "react";
import { FileUp, IdCard, ShieldCheck } from "lucide-react";
import { NotConnected } from "@/components/states";
import { useDeliveryService } from "@/hooks/use-delivery-service";
import {
  privateDeliveryPath,
  registerMyDocument,
  saveMyCourierProfile,
  uploadPrivateDeliveryFile,
} from "@/lib/delivery-service/api";
import { ErrorBox, SectionHeader, StatusPill, SuccessBox } from "./ui";

// Labels are shown to couriers; the backend validates the type value and decides which documents apply.
export const DOCUMENT_TYPES = [
  { value: "identity_document", label: "ID document or passport" },
  { value: "drivers_licence", label: "Driver's licence" },
  { value: "vehicle_registration", label: "Vehicle registration" },
  { value: "proof_of_address", label: "Proof of address" },
  { value: "other", label: "Other supporting document" },
];

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";

export function CourierProfileDocuments() {
  const { userId, profileResult, setProfileResult } = useDeliveryService();

  return (
    <section aria-labelledby="profile-heading" className="space-y-4">
      <div id="profile-heading">
        <SectionHeader
          title="My profile & documents"
          description="Your delivery identity and verification documents. FleJexa reviews every submission."
        />
      </div>

      {profileResult ? (
        <div className="surface grid gap-3 rounded-2xl border p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">Delivery identity</p>
            <p className="font-mono font-bold text-gold">
              {profileResult.delivery_identity_code || "Not issued yet"}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Verification status</p>
            <StatusPill value={profileResult.verification_status} />
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <IdCard className="h-4 w-4 text-gold" aria-hidden="true" /> Saved profile & document
            history
          </h3>
          <NotConnected what="Your saved courier profile and documents" />
          <p className="text-xs text-muted-foreground">
            Saved details can't be shown here yet. Submitting the form below sends a full update of
            your profile, so only submit it when you want to set or change your details.
          </p>
        </div>
      )}

      <ProfileForm userId={userId} onSaved={setProfileResult} />
      <DocumentForm userId={userId} />
    </section>
  );
}

function ProfileForm({
  userId,
  onSaved,
}: {
  userId: string;
  onSaved: (r: NonNullable<ReturnType<typeof useDeliveryService>["profileResult"]>) => void;
}) {
  const [form, setForm] = useState({
    first: "",
    last: "",
    vehicleType: "",
    makeModel: "",
    registration: "",
    licenceExpiry: "",
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [confirmUpdate, setConfirmUpdate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const lock = useRef(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (lock.current) return;
    setError("");
    setSuccess("");
    if (!form.first.trim() || !form.last.trim())
      return setError("Enter your legal first and last name.");
    if (!confirmUpdate) return setError("Confirm that you want to submit these profile details.");
    if (photo && (photo.size > MAX_BYTES || !photo.type.startsWith("image/")))
      return setError("Profile photo must be an image under 10 MB.");
    lock.current = true;
    setBusy(true);
    try {
      const photoPath = photo
        ? await uploadPrivateDeliveryFile(privateDeliveryPath(userId, "profile", photo.name), photo)
        : null;
      const result = await saveMyCourierProfile({
        p_legal_first_name: form.first.trim(),
        p_legal_last_name: form.last.trim(),
        p_profile_photo_path: photoPath,
        p_vehicle_type: form.vehicleType || null,
        p_vehicle_make_model: form.makeModel.trim() || null,
        p_vehicle_registration: form.registration.trim().toUpperCase() || null,
        p_licence_expiry_date: form.licenceExpiry || null,
      });
      onSaved(result);
      setConfirmUpdate(false);
      setPhoto(null);
      setSuccess(
        "Profile submitted. Your delivery identity and verification status are shown above.",
      );
    } catch (err) {
      setError(
        err instanceof Error && err.message ? err.message : "Your profile couldn't be saved.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="surface space-y-3 rounded-2xl border p-4" noValidate>
      <h3 className="flex items-center gap-2 text-sm font-bold">
        <ShieldCheck className="h-4 w-4 text-gold" aria-hidden="true" /> Courier profile
      </h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold">
          Legal first name
          <input
            className="field mt-1"
            value={form.first}
            onChange={set("first")}
            autoComplete="given-name"
            required
          />
        </label>
        <label className="text-xs font-semibold">
          Legal last name
          <input
            className="field mt-1"
            value={form.last}
            onChange={set("last")}
            autoComplete="family-name"
            required
          />
        </label>
        <label className="text-xs font-semibold">
          Vehicle type
          <select className="field mt-1" value={form.vehicleType} onChange={set("vehicleType")}>
            <option value="">Not specified</option>
            <option value="bicycle">Bicycle</option>
            <option value="motorcycle">Motorcycle / scooter</option>
            <option value="car">Car</option>
            <option value="bakkie">Bakkie / van</option>
            <option value="on_foot">On foot</option>
          </select>
        </label>
        <label className="text-xs font-semibold">
          Vehicle make & model (if any)
          <input className="field mt-1" value={form.makeModel} onChange={set("makeModel")} />
        </label>
        <label className="text-xs font-semibold">
          Vehicle registration (if any)
          <input
            className="field mt-1 uppercase"
            value={form.registration}
            onChange={set("registration")}
          />
        </label>
        <label className="text-xs font-semibold">
          Driver's licence expiry (if you drive)
          <input
            type="date"
            className="field mt-1"
            value={form.licenceExpiry}
            onChange={set("licenceExpiry")}
          />
        </label>
        <label className="text-xs font-semibold sm:col-span-2">
          Profile photo (optional, kept private)
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="field mt-1"
            onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
          />
        </label>
      </div>
      <label className="flex min-h-10 items-start gap-2 text-xs">
        <input
          type="checkbox"
          checked={confirmUpdate}
          onChange={(e) => setConfirmUpdate(e.target.checked)}
          className="mt-0.5 h-4 w-4"
        />
        I want to submit these details as my courier profile.
      </label>
      {error && <ErrorBox message={error} />}
      {success && <SuccessBox>{success}</SuccessBox>}
      <button type="submit" disabled={busy} className="btn btn-primary min-h-11 w-full">
        {busy ? "Submitting…" : "Submit profile"}
      </button>
    </form>
  );
}

function DocumentForm({ userId }: { userId: string }) {
  const [type, setType] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [issued, setIssued] = useState("");
  const [expires, setExpires] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [inputKey, setInputKey] = useState(0);
  const lock = useRef(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (lock.current) return;
    setError("");
    setSuccess("");
    if (!type) return setError("Choose the document type.");
    if (!file) return setError("Choose a file to upload.");
    if (file.size > MAX_BYTES) return setError("Files must be under 10 MB.");
    if (!ACCEPT.split(",").includes(file.type))
      return setError("Upload a JPG, PNG, WebP or PDF file.");
    lock.current = true;
    setBusy(true);
    try {
      const path = await uploadPrivateDeliveryFile(
        privateDeliveryPath(userId, "documents", file.name),
        file,
      );
      await registerMyDocument({
        p_document_type: type,
        p_storage_path: path,
        p_issued_at: issued || null,
        p_expires_at: expires || null,
      });
      setSuccess("Document uploaded privately and submitted for review.");
      setFile(null);
      setIssued("");
      setExpires("");
      setInputKey((k) => k + 1);
    } catch (err) {
      setError(
        err instanceof Error && err.message ? err.message : "The document couldn't be submitted.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="surface space-y-3 rounded-2xl border p-4" noValidate>
      <h3 className="flex items-center gap-2 text-sm font-bold">
        <FileUp className="h-4 w-4 text-gold" aria-hidden="true" /> Upload a verification document
      </h3>
      <p className="text-xs text-muted-foreground">
        Which documents you need depends on how you deliver — for example, a licence only if you
        drive. Files are stored privately and only reviewed by FleJexa.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold">
          Document type
          <select className="field mt-1" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Choose…</option>
            {DOCUMENT_TYPES.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold">
          File (JPG, PNG, WebP or PDF, max 10 MB)
          <input
            key={inputKey}
            type="file"
            accept={ACCEPT}
            className="field mt-1"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>
        <label className="text-xs font-semibold">
          Issued on (optional)
          <input
            type="date"
            className="field mt-1"
            value={issued}
            onChange={(e) => setIssued(e.target.value)}
          />
        </label>
        <label className="text-xs font-semibold">
          Expires on (if it expires)
          <input
            type="date"
            className="field mt-1"
            value={expires}
            onChange={(e) => setExpires(e.target.value)}
          />
        </label>
      </div>
      {error && <ErrorBox message={error} />}
      {success && <SuccessBox>{success}</SuccessBox>}
      <button type="submit" disabled={busy} className="btn btn-primary min-h-11 w-full">
        {busy ? "Uploading…" : "Upload document"}
      </button>
    </form>
  );
}
