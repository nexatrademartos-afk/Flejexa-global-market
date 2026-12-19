
import {
  ArrowRight,
  ImagePlus,
  Megaphone,
  Package,
  Palette,
  ShieldCheck,
  Sparkles,
  CalendarClock,
} from "lucide-react";

const studioStages = [
  {
    number: "01",
    title: "Product promotions",
    description:
      "Select a published product and build a promotion using its existing product image and verified product information.",
    detail: "Product selection · Stage 3",
    icon: Package,
  },
  {
    number: "02",
    title: "Campaign banners",
    description:
      "Prepare campaign-focused banners with their own promotional message, visual layout and call to action.",
    detail: "Campaign creation · Stage 4",
    icon: Megaphone,
  },
  {
    number: "03",
    title: "Custom banners",
    description:
      "Create banners using independently uploaded campaign artwork and controlled image layouts.",
    detail: "Custom artwork · Stage 5",
    icon: ImagePlus,
  },
];

export function BannerStudio() {
  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl border border-gold/30 bg-gradient-to-br from-gold/15 via-card to-card p-5 sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-gold/10 blur-3xl" />

        <div className="relative max-w-3xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold">
            <Sparkles className="h-3.5 w-3.5" />
            FLEJEXA CREATIVE WORKSPACE
          </div>

          <h2 className="text-2xl font-bold sm:text-3xl">
            Banner Management Studio
          </h2>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
            Create and organise professional storefront promotions in a
            dedicated workspace. Product information, promotional artwork,
            campaign messaging and publishing will be managed through
            separate, controlled workflows.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-background/70 px-3 py-2 text-xs">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              Existing banners preserved
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-background/70 px-3 py-2 text-xs">
              <Palette className="h-4 w-4 text-gold" />
              Independent creative workspace
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h3 className="text-lg font-bold">Choose a banner workflow</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Each banner type will have its own creation and management
            process.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {studioStages.map((stage) => {
            const Icon = stage.icon;

            return (
              <article
                key={stage.number}
                className="surface flex h-full flex-col rounded-2xl border p-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-bold tracking-widest text-gold">
                    WORKFLOW {stage.number}
                  </span>
                  <span className="grid h-11 w-11 place-items-center rounded-xl border border-gold/25 bg-gold/10 text-gold">
                    <Icon className="h-5 w-5" />
                  </span>
                </div>

                <h4 className="mt-5 text-lg font-bold">{stage.title}</h4>

                <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">
                  {stage.description}
                </p>

                <div className="mt-5 flex items-center gap-2 border-t border-border pt-4 text-xs font-semibold text-gold">
                  <span>{stage.detail}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="surface rounded-2xl border p-5">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-gold/10 text-gold">
              <CalendarClock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold">Campaign scheduling</h3>
              <p className="text-xs text-muted-foreground">
                Planned publishing controls
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Future campaign controls will support start and end dates,
            activation status and organised publishing.
          </p>
          <span className="mt-4 inline-flex rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground">
            Planned · Stage 6
          </span>
        </article>

        <article className="surface rounded-2xl border p-5">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-gold/10 text-gold">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold">AI-assisted creative content</h3>
              <p className="text-xs text-muted-foreground">
                Controlled promotional suggestions
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            AI will help suggest promotional headlines, short messages and
            layout ideas. It will not invent product prices, discounts or
            product information.
          </p>
          <span className="mt-4 inline-flex rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground">
            Planned · Stage 4
          </span>
        </article>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h3 className="font-bold">Workspace status</h3>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          The Banner Studio workspace is now established. Its creation,
          preview, upload and publishing workflows will be connected in
          their approved implementation stages. Your existing Marketing
          &amp; Banners module remains available for current banner
          management.
        </p>
      </section>
    </div>
  );
}
