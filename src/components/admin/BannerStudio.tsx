
import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  BadgePercent,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Package,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

type Product = Tables<"products">;

type BannerStudioProps = {
  products: Product[];
  loading: boolean;
  selectedProductId: string | null;
  onSelectProduct: (productId: string) => void;
  getImageUrl: (path: string) => string;
  currency: (value: number) => string;
};

type LayoutId =
  | "product-left"
  | "product-right"
  | "product-centered"
  | "minimal";

type BannerDesign = {
  layout_id: LayoutId;
  headline: string;
  supporting_text: string;
  promo_label: string;
  cta_text: string;
  background_color: string;
  text_color: string;
  accent_color: string;
  image_fit: "contain" | "cover";
  image_position: "left" | "right" | "center";
  text_alignment: "left" | "center" | "right";
  provider?: string;
  model?: string;
  status?: string;
};

const LAYOUT_OPTIONS: { value: LayoutId; label: string }[] = [
  { value: "product-left", label: "Product left · Text right" },
  { value: "product-right", label: "Product right · Text left" },
  { value: "product-centered", label: "Centered product" },
  { value: "minimal", label: "Minimalist promotion" },
];

function getProductImages(product: Product): string[] {
  const gallery = Array.isArray(product.gallery)
    ? product.gallery.filter(
        (item): item is string =>
          typeof item === "string" && item.trim().length > 0,
      )
    : [];

  const images = gallery.length
    ? gallery
    : product.image_url
      ? [product.image_url]
      : [];

  return Array.from(new Set(images));
}

function isBannerDesign(value: unknown): value is BannerDesign {
  if (!value || typeof value !== "object") return false;

  const design = value as Record<string, unknown>;

  const layouts: LayoutId[] = [
    "product-left",
    "product-right",
    "product-centered",
    "minimal",
  ];

  return (
    layouts.includes(design.layout_id as LayoutId) &&
    typeof design.headline === "string" &&
    typeof design.supporting_text === "string" &&
    typeof design.promo_label === "string" &&
    typeof design.cta_text === "string" &&
    typeof design.background_color === "string" &&
    typeof design.text_color === "string" &&
    typeof design.accent_color === "string" &&
    /^#[0-9a-fA-F]{6}$/.test(design.background_color) &&
    /^#[0-9a-fA-F]{6}$/.test(design.text_color) &&
    /^#[0-9a-fA-F]{6}$/.test(design.accent_color) &&
    (design.image_fit === "contain" || design.image_fit === "cover") &&
    ["left", "right", "center"].includes(
      String(design.image_position),
    ) &&
    ["left", "center", "right"].includes(
      String(design.text_alignment),
    )
  );
}

export function BannerStudio({
  products,
  loading,
  selectedProductId,
  onSelectProduct,
  getImageUrl,
  currency,
}: BannerStudioProps) {
  const [productSearch, setProductSearch] = useState("");
  const [creativeDirection, setCreativeDirection] = useState("");
  const [generatingDesign, setGeneratingDesign] = useState(false);
  const [aiDesign, setAiDesign] = useState<BannerDesign | null>(null);
  const [manualLayout, setManualLayout] = useState<LayoutId | null>(null);
  const [aiError, setAiError] = useState("");

  const eligibleProducts = useMemo(
    () =>
      products.filter((product) => {
        return (
          product.is_active &&
          Number(product.stock) > 0 &&
          getProductImages(product).length > 0
        );
      }),
    [products],
  );

  const filteredProducts = useMemo(() => {
    const query = productSearch.trim().toLowerCase();

    if (!query) return eligibleProducts;

    return eligibleProducts.filter((product) =>
      [
        product.name,
        product.sku ?? "",
        product.brand ?? "",
      ].some((value) => value.toLowerCase().includes(query)),
    );
  }, [eligibleProducts, productSearch]);

  const selectedProduct = eligibleProducts.find(
    (product) => product.id === selectedProductId,
  );

  const selectedProductExists = products.some(
    (product) => product.id === selectedProductId,
  );

  const selectedImages = selectedProduct
    ? getProductImages(selectedProduct)
    : [];

  const primaryImage = selectedImages[0] ?? "";

  const currentPrice = selectedProduct
    ? Number(selectedProduct.price)
    : 0;

  const comparisonPrice =
    selectedProduct?.compare_at_price == null
      ? null
      : Number(selectedProduct.compare_at_price);

  const hasVerifiedDiscount =
    comparisonPrice !== null &&
    Number.isFinite(comparisonPrice) &&
    Number.isFinite(currentPrice) &&
    comparisonPrice > currentPrice &&
    currentPrice >= 0;

  const discountPercentage = hasVerifiedDiscount
    ? Math.round(
        ((comparisonPrice! - currentPrice) / comparisonPrice!) * 100,
      )
    : 0;

  const activeLayout =
    manualLayout ?? aiDesign?.layout_id ?? "product-left";

  function handleProductSelection(productId: string) {
    setAiDesign(null);
    setManualLayout(null);
    setAiError("");
    onSelectProduct(productId);
  }

  async function generateDesign() {
    if (!selectedProduct || generatingDesign) return;

    setGeneratingDesign(true);
    setAiError("");

    try {
      // Only creative information is sent to AI.
      // Prices, discounts, product IDs and image URLs are deliberately excluded.
      const requestBody = {
        banner_type: "product",
        subject: selectedProduct.name,
        ...(selectedProduct.brand
          ? { brand: selectedProduct.brand }
          : {}),
        ...(creativeDirection.trim()
          ? { creative_direction: creativeDirection.trim() }
          : {}),
      };

      const { data, error } = await supabase.functions.invoke(
        "flejexa-banner-intelligence",
        {
          body: requestBody,
        },
      );

      if (error) {
        throw new Error(
          error.message ||
            "The AI design service could not complete the request.",
        );
      }

      if (!isBannerDesign(data)) {
        throw new Error(
          "The AI returned an incomplete design. Please try again.",
        );
      }

      setAiDesign(data);
      setManualLayout(null);
    } catch (error) {
      console.error("Banner design generation failed:", error);

      setAiError(
        error instanceof Error
          ? error.message
          : "AI design assistance is temporarily unavailable. You can continue manually.",
      );
    } finally {
      setGeneratingDesign(false);
    }
  }

  const textAlignment =
    aiDesign?.text_alignment === "center"
      ? "text-center"
      : aiDesign?.text_alignment === "right"
        ? "text-right"
        : "text-left";

  const imageOrder =
    activeLayout === "product-right"
      ? "md:order-2"
      : "md:order-1";

  const copyOrder =
    activeLayout === "product-right"
      ? "md:order-1"
      : "md:order-2";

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
            Create professional product promotions using original
            product images and verified pricing. AI helps with
            creative direction while you remain in control.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-background/70 px-3 py-2 text-xs">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              Original product data preserved
            </div>

            <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-background/70 px-3 py-2 text-xs">
              <BadgePercent className="h-4 w-4 text-gold" />
              Discounts calculated from live prices
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h3 className="text-lg font-bold">Product promotions</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose an active product with available stock and an
            existing product image.
          </p>
        </div>

        <div className="surface space-y-4 rounded-2xl border p-4 sm:p-5">
          <label className="block space-y-2">
            <span className="text-sm font-semibold">Find a product</span>

            <span className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

              <input
                value={productSearch}
                onChange={(event) =>
                  setProductSearch(event.target.value)
                }
                placeholder="Search by product name, SKU or brand"
                className="field w-full pl-10"
              />
            </span>
          </label>

          {loading ? (
            <div className="rounded-xl border border-border p-5 text-sm text-muted-foreground">
              Loading products…
            </div>
          ) : (
            <>
              <label className="block space-y-2">
                <span className="text-sm font-semibold">
                  Select product
                </span>

                <select
                  value={selectedProductId ?? ""}
                  onChange={(event) => {
                    if (event.target.value) {
                      handleProductSelection(event.target.value);
                    }
                  }}
                  className="field w-full"
                >
                  <option value="">Choose a product…</option>

                  {filteredProducts.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name}
                      {product.sku ? ` · ${product.sku}` : ""}
                    </option>
                  ))}
                </select>
              </label>

              <p className="text-xs text-muted-foreground">
                {filteredProducts.length} eligible product
                {filteredProducts.length === 1 ? "" : "s"} available
              </p>

              {eligibleProducts.length === 0 && (
                <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
                  No eligible products are currently available.
                  Products must be published, in stock and have an image.
                </div>
              )}

              {eligibleProducts.length > 0 &&
                filteredProducts.length === 0 && (
                  <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
                    No eligible products match that search.
                  </div>
                )}
            </>
          )}
        </div>
      </section>

      {selectedProductId &&
        !selectedProduct &&
        selectedProductExists && (
          <div
            role="alert"
            className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm"
          >
            This product is no longer eligible for promotion.
            Choose another eligible product.
          </div>
        )}

      {selectedProduct && primaryImage && (
        <>
          <section className="space-y-4 rounded-2xl border border-gold/30 bg-card p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-gold" />
              <h3 className="text-lg font-bold">
                AI Design Assistant
              </h3>
            </div>

            <p className="text-sm leading-6 text-muted-foreground">
              Ask AI to recommend a professional banner composition,
              promotional wording and colour palette. You can change
              the recommended layout afterwards.
            </p>

            <label className="block space-y-2">
              <span className="text-sm font-semibold">
                Creative direction (optional)
              </span>

              <textarea
                value={creativeDirection}
                onChange={(event) =>
                  setCreativeDirection(event.target.value.slice(0, 240))
                }
                maxLength={240}
                rows={3}
                placeholder="Example: Elegant premium style, clean typography and a strong product focus."
                className="field w-full resize-y"
              />

              <span className="block text-right text-xs text-muted-foreground">
                {creativeDirection.length}/240
              </span>
            </label>

            <button
              type="button"
              onClick={() => void generateDesign()}
              disabled={generatingDesign}
              className="btn btn-primary inline-flex w-full items-center justify-center gap-2 sm:w-auto"
            >
              {generatingDesign ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating design…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {aiDesign ? "Generate Another Design" : "Generate Design with AI"}
                </>
              )}
            </button>

            {aiError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm"
              >
                <p className="font-semibold">AI design unavailable</p>
                <p className="mt-1">{aiError}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Your product preview is still available. You can
                  continue without AI.
                </p>
              </div>
            )}

            {aiDesign && (
              <div
                role="status"
                className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3"
              >
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  AI design recommendation received
                </div>

                <p className="mt-1 text-xs text-muted-foreground">
                  Recommended composition:{" "}
                  {LAYOUT_OPTIONS.find(
                    (option) => option.value === aiDesign.layout_id,
                  )?.label}
                </p>
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div>
              <h3 className="text-lg font-bold">Promotion preview</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Review the design before any future saving or publishing.
                Nothing is saved by this step.
              </p>
            </div>

            {aiDesign && (
              <div className="surface space-y-3 rounded-2xl border p-4">
                <div>
                  <h4 className="text-sm font-semibold">
                    Choose your banner layout
                  </h4>
                  <p className="mt-1 text-xs text-muted-foreground">
                    AI chooses the starting layout. You can override it.
                  </p>
                </div>

                <select
                  value={activeLayout}
                  onChange={(event) =>
                    setManualLayout(event.target.value as LayoutId)
                  }
                  className="field w-full"
                >
                  {LAYOUT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>

                {manualLayout && (
                  <button
                    type="button"
                    className="text-xs font-semibold text-gold underline"
                    onClick={() => setManualLayout(null)}
                  >
                    Restore AI recommended layout
                  </button>
                )}
              </div>
            )}

            <article
              className="overflow-hidden rounded-2xl border border-gold/30"
              style={{
                backgroundColor:
                  aiDesign?.background_color ?? undefined,
                color: aiDesign?.text_color ?? undefined,
              }}
            >
              <div
                className={
                  activeLayout === "product-centered"
                    ? "grid grid-cols-1"
                    : "grid grid-cols-1 md:grid-cols-2"
                }
              >
                <div
                  className={`relative flex min-h-64 items-center justify-center bg-muted/20 p-6 sm:p-8 ${imageOrder}`}
                >
                  <img
                    src={getImageUrl(primaryImage)}
                    alt={selectedProduct.name}
                    className="max-h-80 w-full"
                    style={{
                      objectFit: aiDesign?.image_fit ?? "contain",
                      objectPosition:
                        aiDesign?.image_position ?? "center",
                    }}
                  />

                  {hasVerifiedDiscount && (
                    <span
                      className="absolute left-4 top-4 inline-flex items-center gap-1 rounded-full px-3 py-2 text-sm font-bold shadow-lg"
                      style={{
                        backgroundColor:
                          aiDesign?.accent_color ?? "#D4AF37",
                        color: "#111111",
                      }}
                    >
                      <BadgePercent className="h-4 w-4" />
                      {discountPercentage}% OFF
                    </span>
                  )}
                </div>

                <div
                  className={`flex flex-col justify-center p-6 sm:p-8 ${copyOrder} ${
                    activeLayout === "product-centered"
                      ? "items-center text-center"
                      : textAlignment
                  }`}
                >
                  {aiDesign?.promo_label && (
                    <span
                      className="text-xs font-bold uppercase tracking-[0.18em]"
                      style={{
                        color:
                          aiDesign.accent_color,
                      }}
                    >
                      {aiDesign.promo_label}
                    </span>
                  )}

                  <span className="mt-2 text-xs font-bold uppercase tracking-[0.18em] text-gold">
                    Product promotion
                  </span>

                  {aiDesign?.headline && (
                    <p className="mt-3 text-lg font-semibold">
                      {aiDesign.headline}
                    </p>
                  )}

                  <h4 className="mt-2 text-2xl font-bold sm:text-3xl">
                    {selectedProduct.name}
                  </h4>

                  {selectedProduct.sku && (
                    <p className="mt-2 text-xs opacity-70">
                      SKU: {selectedProduct.sku}
                    </p>
                  )}

                  {aiDesign?.supporting_text && (
                    <p className="mt-3 text-sm leading-6 opacity-80">
                      {aiDesign.supporting_text}
                    </p>
                  )}

                  <div className="mt-5 flex flex-wrap items-baseline gap-3">
                    <span
                      className="text-2xl font-bold"
                      style={{
                        color:
                          aiDesign?.accent_color ?? undefined,
                      }}
                    >
                      {currency(currentPrice)}
                    </span>

                    {hasVerifiedDiscount && (
                      <span className="text-base opacity-60 line-through">
                        {currency(comparisonPrice!)}
                      </span>
                    )}
                  </div>

                  {hasVerifiedDiscount && (
                    <p className="mt-2 text-sm font-semibold text-emerald-500">
                      Save {currency(comparisonPrice! - currentPrice)}
                    </p>
                  )}

                  <a
                    href={`/product/${selectedProduct.id}`}
                    className="btn btn-primary mt-6 inline-flex w-fit items-center gap-2"
                    style={
                      aiDesign
                        ? {
                            backgroundColor: aiDesign.accent_color,
                            borderColor: aiDesign.accent_color,
                            color: "#111111",
                          }
                        : undefined
                    }
                  >
                    {aiDesign?.cta_text || "Shop Now"}
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-border/40 px-5 py-3 text-xs opacity-75">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Original product image, verified pricing and direct product link
              </div>
            </article>
          </section>
        </>
      )}

      <section className="grid gap-4 md:grid-cols-2">
        <article className="surface rounded-2xl border p-5">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-gold/10 text-gold">
              <ImagePlus className="h-5 w-5" />
            </div>

            <div>
              <h3 className="font-bold">Campaign and custom banners</h3>
              <p className="text-xs text-muted-foreground">
                Separate creative workflows
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Independent campaign messaging and custom artwork will
            be connected in their approved stages.
          </p>

          <span className="mt-4 inline-flex rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground">
            Planned · Later stages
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
            AI recommends creative wording and layout. Actual product
            prices and discounts always come from FleJexa product data.
          </p>

          <span className="mt-4 inline-flex rounded-full border border-emerald-500/30 px-3 py-1.5 text-xs text-emerald-500">
            AI integration connected
          </span>
        </article>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center gap-2">
          <Package className="h-5 w-5 text-gold" />
          <h3 className="font-bold">Preview-only workspace</h3>
        </div>

        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          AI-assisted design recommendations and manual layout
          selection are connected. Saving, publishing, scheduling,
          image uploads, full editing controls and public carousel
          integration remain separate approved stages.
        </p>
      </section>
    </div>
  );
}
