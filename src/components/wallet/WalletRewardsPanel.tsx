import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Gift, Users, Clock3, ShieldCheck, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useQPoints } from "@/hooks/use-q-points";
import { RewardStatusBadge } from "@/components/rewards/RewardStatusBadge";
import { classifyRewardStatus, formatZar, pendingTotals } from "@/lib/q-points";

type ReferralRecord = { id: string; referrer_id: string; referred_id: string; code: string; status: string; reward_points: number; created_at: string };
const pointsLabel = (value: number) => `${value.toLocaleString()} ${value === 1 ? "point" : "points"}`;

export function WalletRewardsPanel() {
  // Q Points v2: balance from get_q_points_summary(), history from reward_points (v2 only).
  const qPoints = useQPoints();

  // Referral records (unchanged behaviour).
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [referralLoading, setReferralLoading] = useState(true);
  const [referralError, setReferralError] = useState("");

  useEffect(() => {
    let mounted = true;
    async function load() {
      setReferralLoading(true); setReferralError("");
      try {
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!auth.user) throw new Error("Sign in to view your rewards.");
        const id = auth.user.id;
        const referralResult = await supabase.from("referrals").select("id, referrer_id, referred_id, code, status, reward_points, created_at").or(`referrer_id.eq.${id},referred_id.eq.${id}`).order("created_at", { ascending: false });
        if (referralResult.error) throw referralResult.error;
        if (!mounted) return;
        setUserId(id); setReferrals((referralResult.data ?? []) as ReferralRecord[]);
      } catch (e) {
        if (mounted) setReferralError(e instanceof Error ? e.message : "We couldn't load your rewards.");
      } finally { if (mounted) setReferralLoading(false); }
    }
    void load();
    return () => { mounted = false; };
  }, []);

  const loading = qPoints.loading || referralLoading;
  const error = referralError || qPoints.error || (qPoints.signedOut ? "Sign in to view your rewards." : "");
  const data = qPoints.data;
  const v2 = data?.v2 ?? [];
  const pending = pendingTotals(v2);
  const otherPoints = v2.filter(r => classifyRewardStatus(r.status) === "cancelled").reduce((sum, r) => sum + r.points, 0);

  const made = referrals.filter(r => r.referrer_id === userId);
  const received = referrals.filter(r => r.referred_id === userId);

  const approvedValue = data?.summary && !data.summaryError ? pointsLabel(data.summary.totalPoints) : "Unavailable";
  const approvedNote = data?.summary && !data.summaryError ? `${formatZar(data.summary.shoppingCreditZar)} shopping credit` : "Balance couldn't be loaded";

  return <section className="rounded-2xl border bg-card p-5 sm:p-6">
    <div className="flex items-start gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl border border-gold/30 bg-gold/10 text-gold"><Gift className="h-5 w-5" /></span><div><h2 className="font-bold">Rewards & Q Points</h2><p className="mt-1 text-sm text-muted-foreground">Your verified reward records, separate from cash.</p></div></div>
    {loading ? <p className="mt-4 text-sm text-muted-foreground">Loading rewards…</p> : error ? <p role="alert" className="mt-4 rounded-xl border border-destructive/30 p-3 text-sm text-destructive">{error}</p> : <>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Metric label="Available Q Points" value={approvedValue} note={approvedNote} />
        <Metric label="Pending Q Points" value={data?.v2Error ? "Unavailable" : pointsLabel(pending.points)} note="Not spendable yet" />
        <Metric label="Other statuses" value={data?.v2Error ? "Unavailable" : pointsLabel(otherPoints)} note="Cancelled, rejected, reversed or expired" />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border p-4"><div className="flex items-center gap-2"><Users className="h-4 w-4 text-gold" /><h3 className="text-sm font-semibold">Referral activity</h3></div><p className="mt-2 text-sm">Referrals made: <strong>{made.length}</strong></p><p className="mt-1 text-sm">Referred by: <strong>{received.length ? "Recorded" : "No record"}</strong></p><p className="mt-2 text-xs text-muted-foreground">Referral points are not cash commissions.</p></div>
        <div className="rounded-xl border p-4"><div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-gold" /><h3 className="text-sm font-semibold">Cash commissions</h3></div><p className="mt-2 text-sm font-semibold">Not connected</p><p className="mt-1 text-xs text-muted-foreground">A separate approved cash-commission ledger and calculation are not connected.</p></div>
      </div>
      <div className="mt-5"><div className="flex items-center gap-2"><Clock3 className="h-4 w-4 text-gold" /><h3 className="text-sm font-semibold">Recent Q Points records</h3></div>
        {data?.v2Error ? <p role="alert" className="mt-3 rounded-xl border border-destructive/30 p-3 text-sm text-destructive">Your Q Points history couldn't be loaded.</p>
          : v2.length === 0 ? <p className="mt-3 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">No Q Points activity recorded yet.</p>
          : <div className="mt-2 divide-y">{v2.slice(0, 10).map(r => <div key={r.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{r.orderReference ? `Order ${r.orderReference}` : r.orderId ? "Order reference unavailable" : (r.reason || "Q Points reward")}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleDateString("en-ZA")}</p></div><div className="shrink-0 text-right"><p className="text-sm font-bold">{pointsLabel(r.points)}</p><RewardStatusBadge status={r.status} /></div></div>)}</div>}
        <Link to="/account/rewards" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-gold hover:underline">See full Q Points history and legacy rewards <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
      </div>
    </>}
  </section>;
}

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="rounded-xl border bg-background/50 p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-xl font-bold">{value}</p><p className="mt-1 text-xs text-muted-foreground">{note}</p></div>;
}
