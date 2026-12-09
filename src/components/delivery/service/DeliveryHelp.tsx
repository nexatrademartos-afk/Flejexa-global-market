import { Link } from "@tanstack/react-router";
import { SectionHeader } from "./ui";

const FAQ = [
  [
    "How do I get deliveries?",
    "Open Available Deliveries. Offers appear once a warehouse marks a parcel ready. Your FJX wallet must be active to accept one.",
  ],
  [
    "How do I collect a parcel?",
    "Go to the warehouse in person. Staff check your identity, you show your collection QR and enter their collection PIN, and staff approve release before you confirm collection.",
  ],
  [
    "How does the customer handover work?",
    "When you've arrived, request a verification PIN. The customer sees it in their Delivery Centre and reads it to you. After you verify it, the customer confirms receipt and then you confirm the handover.",
  ],
  [
    "I can't see the customer's PIN.",
    "That's by design. Only the customer can see their PIN. Never ask for it by message — they read it to you in person.",
  ],
  [
    "The PIN was wrong or expired.",
    "Check the digits with the customer. You can request a new PIN; repeated wrong attempts are limited for security.",
  ],
  [
    "When are earnings paid?",
    "FleJexa records and credits earnings. You can see their status under Earnings & Wallet.",
  ],
];

export function DeliveryHelp() {
  return (
    <section aria-labelledby="help-heading" className="space-y-4">
      <div id="help-heading">
        <SectionHeader
          title="Help & support"
          description="Answers for common delivery questions."
        />
      </div>
      <div className="space-y-2">
        {FAQ.map(([q, a]) => (
          <details key={q} className="surface rounded-2xl border p-4">
            <summary className="min-h-8 cursor-pointer text-sm font-semibold">{q}</summary>
            <p className="mt-2 text-sm text-muted-foreground">{a}</p>
          </details>
        ))}
      </div>
      <div className="surface rounded-2xl border p-4 text-sm">
        <p className="font-semibold">Still need help?</p>
        <p className="mt-1 text-muted-foreground">
          Contact FleJexa support with your delivery reference.
        </p>
        <Link
          to="/support"
          className="mt-2 inline-flex min-h-10 items-center font-semibold text-gold underline"
        >
          Go to support
        </Link>
      </div>
    </section>
  );
}
