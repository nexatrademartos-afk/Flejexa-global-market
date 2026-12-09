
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
import { compressCourierProfilePhoto } from "@/lib/delivery-image";
import { ErrorBox, SectionHeader, StatusPill, SuccessBox } from "./ui";

export const DOCUMENT_TYPES = [
  { value: "identity_document", label: "ID document or passport" },
  { value: "driver_licence", label: "Driver's licence" },
  { value: "vehicle_registration", label: "Vehicle registration" },
  { value: "roadworthy_certificate", label: "Roadworthy certificate" },
  { value: "insurance_certificate", label: "Vehicle insurance certificate" },
  { value: "other", label: "Other supporting document" },
];

const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const MAX_PROFILE_ORIGINAL_BYTES = 20 * 1024 * 1024;
const DOCUMENT_ACCEPT = "image/jpeg,image/png,application/pdf";

export function CourierProfileDocuments() {
  const { userId, profileResult, setProfileResult } = useDeliveryService();

  return (
    <section aria-labelledby="profile-heading" className="space-y-4">
      <div id="profile-heading">
        <SectionHeader
          title="My profile & documents"
          description="Complete your courier profile and submit the documents required for FleJexa verification."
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
            <IdCard className="h-4 w-4 text-gold" aria-hidden="true" />
            Saved profile & document history
          </h3>
          <NotConnected what="Your saved courier profile and documents" />
          <p className="text-xs text-muted-foreground">
            Saved profile and document history are not yet available to display here.
            Submitting the profile form sends a full profile update, so only submit it
            when you intend to set or change your details.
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

    if (!form.first.trim() || !form.last.trim()) {
      return setError("Enter your legal first and last name.");
    }

    if (!form.vehicleType) {
      return setError("Please select your delivery vehicle type.");
    }

    if (
      ["motorcycle", "car", "van"].includes(form.vehicleType) &&
      !form.licenceExpiry
    ) {
      return setError(
        "A driver's licence expiry date is required for this vehicle type.",
      );
    }

    if (!photo) {
      return setError("A profile photo is required to register as a courier.");
    }

    if (
      photo.size > MAX_PROFILE_ORIGINAL_BYTES ||
      !["image/jpeg", "image/png"].includes(photo.type)
    ) {
      return setError("Upload a JPG or PNG profile photo up to 20 MB.");
    }

    if (!confirmUpdate) {
      return setError("Confirm that you want to submit these profile details.");
    }

    lock.current = true;
    setBusy(true);

    try {
      const compressedPhoto = await compressCourierProfilePhoto(photo);

      if (
        compressedPhoto.type !== "image/jpeg" ||
        compressedPhoto.size > 150 * 1024
      ) {
        throw new Error("The compressed profile photo did not meet the upload requirements.");
      }

      const baseName = photo.name.replace(/\.[^.]+$/, "") || "courier-profile";
      const compressedFile = new File(
        [compressedPhoto],
        `${baseName}.jpg`,
        {
          type: "image/jpeg",
          lastModified: Date.now(),
        },
      );

      const photoPath = await uploadPrivateDeliveryFile(
        privateDeliveryPath(userId, "profile", compressedFile.name),
        compressedFile,
      );

      if (!photoPath.startsWith(`${userId}/profile/`)) {
        throw new Error("The profile photo was not saved in your private delivery folder.");
      }

      const result = await saveMyCourierProfile({
        p_legal_first_name: form.first.trim(),
        p_legal_last_name: form.last.trim(),
        p_profile_photo_path: photoPath,
        p_vehicle_type: form.vehicleType,
        p_vehicle_make_model: form.makeModel.trim() || null,
        p_vehicle_registration: form.registration.trim().toUpperCase() || null,
        p_licence_expiry_date: form.licenceExpiry || null,
      });

      onSaved(result);
      setConfirmUpdate(false);
      setPhoto(null);
      setSuccess(
        "Profile submitted successfully. FleJexa must verify your profile and required documents before operational access is granted.",
      );
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Your profile couldn't be saved.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="surface space-y-3 rounded-2xl border p-4" noValidate>
      <h3 className="flex items-center gap-2 text-sm font-bold">
        <ShieldCheck className="h-4 w-4 text-gold" aria-hidden="true" />
        Courier profile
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
          <select
            className="field mt-1"
            value={form.vehicleType}
            onChange={set("vehicleType")}
            required
          >
            <option value="">Select vehicle type</option>
            <option value="bicycle">Bicycle</option>
            <option value="motorcycle">Motorcycle / scooter</option>
            <option value="car">Car</option>
            <option value="van">Van</option>
            <option value="other">Other / on foot</option>
          </select>
        </label>

        <label className="text-xs font-semibold">
          Vehicle make & model (if any)
          <input
            className="field mt-1"
            value={form.makeModel}
            onChange={set("makeModel")}
          />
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
          Driver's licence expiry (required if you use a motorcycle, car or van)
          <input
            type="date"
            className="field mt-1"
            value={form.licenceExpiry}
            onChange={set("licenceExpiry")}
          />
        </label>

        <label className="text-xs font-semibold sm:col-span-2">
          Profile photo (required — compressed and stored privately)
          <input
            type="file"
            accept="image/jpeg,image/png"
            required
            className="field mt-1"
            onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
          />
          <span className="mt-1 block font-normal text-muted-foreground">
            JPG or PNG, maximum 20 MB before compression. The system converts it
            to an optimised JPEG before upload.
          </span>
        </label>
      </div>

      <label className="flex min-h-10 items-start gap-2 text-xs">
        <input
          type="checkbox"
          checked={confirmUpdate}
          onChange={(e) => setConfirmUpdate(e.target.checked)}
          className="mt-0.5 h-4 w-4"
        />
        I confirm that these details are accurate and want to submit my courier profile.
      </label>

      {error && <ErrorBox message={error} />}
      {success && <SuccessBox>{success}</SuccessBox>}

      <button type="submit" disabled={busy} className="btn btn-primary min-h-11 w-full">
        {busy ? "Compressing photo and submitting…" : "Submit profile"}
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
    if (file.size > MAX_DOCUMENT_BYTES) {
      return setError("Verification documents must be 10 MB or smaller.");
    }

    if (!DOCUMENT_ACCEPT.split(",").includes(file.type)) {
      return setError("Upload a JPG, PNG or PDF file.");
    }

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

      setSuccess(
        "Document uploaded privately and submitted for FleJexa review. It does not grant operational access until approved.",
      );
      setFile(null);
      setIssued("");
      setExpires("");
      setInputKey((k) => k + 1);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "The document couldn't be submitted.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="surface space-y-3 rounded-2xl border p-4" noValidate>
      <h3 className="flex items-center gap-2 text-sm font-bold">
        <FileUp className="h-4 w-4 text-gold" aria-hidden="true" />
        Upload a verification document
      </h3>

      <p className="text-xs text-muted-foreground">
        Required documents depend on your delivery method. For example, a driver's
        licence is required for motorcycle, car and van couriers. Documents are
        stored privately and reviewed by FleJexa. Upload a clear, readable image
        or PDF; document scans are not aggressively compressed.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold">
          Document type
          <select
            className="field mt-1"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="">Choose…</option>
            {DOCUMENT_TYPES.map((document) => (
              <option key={document.value} value={document.value}>
                {document.label}
              </option>
            ))}
          </select>
        </label>

        <label className="text-xs font-semibold">
          File (JPG, PNG or PDF, max 10 MB)
          <input
            key={inputKey}
            type="file"
            accept={DOCUMENT_ACCEPT}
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
