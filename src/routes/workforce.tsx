
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Check,
  CircleHelp,
  Copy,
  ShieldCheck,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchVerifiedNexaIdForUser } from "@/lib/customer-identity";

export const Route = createFileRoute("/workforce")({
  component: WorkforceLandingPage,
});

function WorkforceLandingPage() {
  const navigate = useNavigate();

  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fullName, setFullName] = useState("");
  const [jobSeekerCode, setJobSeekerCode] = useState("");
  const [error, setError] = useState("");
  const [showIdInfo, setShowIdInfo] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [copyError, setCopyError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadWorkerDashboard() {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!active) return;

        if (!user) {
          setAuthenticated(false);
          setChecking(false);
          await navigate({ to: "/sign-in", replace: true });
          return;
        }

        setAuthenticated(true);
        setChecking(false);

        const metadataName =
          typeof user.user_metadata?.full_name === "string"
            ? user.user_metadata.full_name.trim()
            : "";

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", user.id)
          .maybeSingle();

        if (profileError) throw profileError;
        if (!active) return;

        setFullName(profile?.full_name?.trim() || metadataName);

        // Read the identity belonging to this authenticated user.
        // The worker ID below is a display-only role label.
        const canonicalCode = await fetchVerifiedNexaIdForUser(user.id);

        if (!active) return;

        // Preserve the underlying identity and number.
        // Only change the role segment for this dashboard's display.
        const identityMatch = canonicalCode?.match(/^FJX-CUST-(\d+)$/i);

        setJobSeekerCode(
          identityMatch ? `FJX-JOB-${identityMatch[1]}` : "",
        );
      } catch {
        if (active) {
          setError(
            "We couldn't load all your account details. Please refresh and try again.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadWorkerDashboard();

    return () => {
      active = false;
    };
  }, [navigate]);

  async function handleCopyJobSeekerId() {
    if (!jobSeekerCode) return;

    try {
      await navigator.clipboard.writeText(jobSeekerCode);
      setCopiedId(true);
      setCopyError("");

      window.setTimeout(() => {
        setCopiedId(false);
      }, 2000);
    } catch {
      setCopiedId(false);
      setCopyError(
        "Unable to copy your ID. Please select and copy it manually.",
      );
    }
  }

  if (checking || !authenticated) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <p role="status" className="text-sm text-muted-foreground">
          {checking
            ? "Verifying your workforce account..."
            : "Taking you to sign in..."}
        </p>
      </main>
    );
  }

  const firstName = fullName.trim().split(/\s+/)[0] || "there";
  const jobCodeParts = jobSeekerCode.match(/^(.*?)(\d+)$/);

  return (
    <main className="mx-auto w-full max-w-6xl space-y-4 px-4 py-4 pb-8 sm:space-y-5 sm:py-6">
      <section className="w-full px-1 py-2 sm:px-2">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-300 sm:text-base">
            WELCOME BACK
          </p>

          <span className="text-sm font-medium text-slate-400 sm:text-base">
            |
          </span>

          <h1 className="bg-gradient-to-r from-gold via-[#e6d6ad] to-slate-300 bg-clip-text font-display text-[15px] font-extrabold tracking-tight text-transparent sm:text-[17px]">
            {loading ? "..." : firstName}
          </h1>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-border/70 pt-3">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-300 sm:text-xs">
              YOUR FJX JOB SEEKER ID
            </p>

            <p className="mt-1 break-all font-mono text-sm font-bold tracking-wide sm:text-base">
              {loading ? (
                <span className="text-slate-300">Loading...</span>
              ) : jobSeekerCode ? (
                jobCodeParts ? (
                  <>
                    <span className="text-slate-300">
                      {jobCodeParts[1]}
                    </span>
                    <span className="text-gold">
                      {jobCodeParts[2]}
                    </span>
                  </>
                ) : (
                  <span className="text-slate-300">{jobSeekerCode}</span>
                )
              ) : (
                <span className="text-slate-300">ID unavailable</span>
              )}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyJobSeekerId()}
              disabled={loading || !jobSeekerCode}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                copiedId
                  ? "border-gold text-gold"
                  : "border-slate-400/50 text-slate-300"
              }`}
            >
              {copiedId ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {copiedId ? "Copied" : "Copy"}
            </button>

            <button
              type="button"
              aria-label="About your FJX Job Seeker ID"
              aria-expanded={showIdInfo}
              aria-controls="job-seeker-id-information"
              title="About your ID"
              onClick={() => setShowIdInfo((current) => !current)}
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                showIdInfo
                  ? "border-gold text-gold"
                  : "border-slate-400/50 text-slate-300"
              }`}
            >
              {showIdInfo ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <CircleHelp className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
          <ShieldCheck className="h-4 w-4 text-gold" aria-hidden="true" />
          Signed in
        </span>

        {copyError && (
          <p role="alert" className="mt-2 text-xs text-red-500">
            {copyError}
          </p>
        )}

        {showIdInfo && (
          <p
            id="job-seeker-id-information"
            className="mt-3 rounded-xl bg-muted/50 p-3 text-sm leading-5 text-muted-foreground"
          >
            Your FJX Job Seeker ID identifies your job seeker role
            on FleJexa. It uses the same underlying FJX account
            identity as your other roles. This display label does
            not create a new account or replace your customer ID.
            Keep your sign-in details private.
          </p>
        )}
      </section>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-500/40 p-3 text-sm text-red-500"
        >
          {error}
        </p>
      )}

      <section className="space-y-3">
        <div>
          <h2 className="text-base font-bold sm:text-lg">
            Your next opportunity starts here
          </h2>

          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Explore opportunities, discover new possibilities
            and take the next step in your career with FleJexa.
          </p>
        </div>

        <Link
          to="/jobs"
          className="group flex min-h-32 flex-col justify-between rounded-2xl border border-gold/50 bg-gold-soft p-4 transition-colors hover:border-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:p-5"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gold">
              OPPORTUNITIES
            </p>

            <h3 className="mt-2 text-base font-bold sm:text-lg">
              Explore available jobs
            </h3>

            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Discover opportunities and find roles that match
              your interests and career goals.
            </p>
          </div>

          <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground transition-colors group-hover:text-gold">
            Browse jobs
            <span aria-hidden="true">→</span>
          </span>
        </Link>
      </section>

      <section className="surface rounded-2xl border border-border/70 p-4 sm:p-5">
        <h2 className="text-sm font-bold sm:text-base">
          Your workforce journey
        </h2>

        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Your worker portal will bring your profile, applications
          and future workforce services together in one place.
          More features will become available as each part of the
          workforce system is completed and verified.
        </p>
      </section>

      <div className="px-1">
        <Link
          to="/"
          className="inline-flex text-sm font-semibold text-gold hover:underline"
        >
          Return to FleJexa
        </Link>
      </div>
    </main>
  );
}
