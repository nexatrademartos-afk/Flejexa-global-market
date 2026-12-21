import { useEffect, useMemo, useState } from "react";
import {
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

type TemplateId =
  | "product-left"
  | "product-right"
  | "product-centered";

const LAYOUT_OPTIONS: {
  value: TemplateId;
  label: string;
  asset: string;
  preview: string;
}[] = [
  {
    value: "product-left",
    label: "01 · Product left",
    asset: "/banner-templates/template-01-product-left.svg",
    preview: "/banner-templates/previews/template-01-preview.png",
  },
  {
    value: "product-right",
    label: "02 · Product right",
    asset: "/banner-templates/template-02-product-right.svg",
    preview: "/banner-templates/previews/template-02-preview.png",
  },
  {
    value: "product-centered",
    label: "03 · Centered product",
    asset: "/banner-templates/template-03-centered-product.svg",
    preview: "/banner-templates/previews/template-03-preview.png",
  },
];

const SVG_NS = "http://www.w3.org/2000/svg";

const TEMPLATE_GEOMETRY: Record<
  TemplateId,
  {
    image: {
      x: number;
      y: number;
      width: number;
      height: number;
    };
    headlineWidth: number;
    productWidth: number;
    currentPriceWidth: number;
    comparePriceWidth: number;
    supportingX: number;
    supportingY: number;
  }
> = {
  "product-left": {
    image: { x: 220, y: 48, width: 420, height: 384 },
    headlineWidth: 440,
    productWidth: 440,
    currentPriceWidth: 160,
    comparePriceWidth: 250,
    supportingX: 700,
    supportingY: 236,
  },
  "product-right": {
    image: { x: 625, y: 48, width: 500, height: 384 },
    headlineWidth: 470,
    productWidth: 470,
    currentPriceWidth: 160,
    comparePriceWidth: 300,
    supportingX: 78,
    supportingY: 236,
  },
  "product-centered": {
    image: { x: 650, y: 58, width: 450, height: 364 },
    headlineWidth: 330,
    productWidth: 330,
    currentPriceWidth: 160,
    comparePriceWidth: 165,
    supportingX: 275,
    supportingY: 246,
  },
};

function fitSvgText(
  element: Element | null,
  value: string,
  maxWidth: number,
  minimumFontSize = 12,
) {
  if (!element) return;

  element.textContent = value;

  const originalSize = Number(
    element.getAttribute("font-size") || 24,
  );

  const estimatedWidth = [...value].reduce((total, character) => {
    const factor =
      character === " "
        ? 0.3
        : /[ilI.,'!:;]/.test(character)
          ? 0.3
          : /[MW@%]/.test(character)
            ? 0.85
            : 0.56;

    return total + originalSize * factor;
  }, 0);

  const fittedSize = Math.max(
    minimumFontSize,
    Math.min(
      originalSize,
      originalSize * maxWidth / Math.max(estimatedWidth, 1),
    ),
  );

  element.setAttribute("font-size", fittedSize.toFixed(1));

  const fittedWidth =
    estimatedWidth * (fittedSize / originalSize);

  if (fittedWidth > maxWidth) {
    element.setAttribute("textLength", String(maxWidth));
    element.setAttribute("lengthAdjust", "spacingAndGlyphs");
  } else {
    element.removeAttribute("textLength");
    element.removeAttribute("lengthAdjust");
  }
}

function renderBannerSvg({
  source,
  template,
  productImage,
  productName,
  currentPrice,
  comparisonPrice,
  hasDiscount,
  discountPercentage,
  productHref,
  design,
}: {
  source: string;
  template: TemplateId;
  productImage: string;
  productName: string;
  currentPrice: string;
  comparisonPrice: string;
  hasDiscount: boolean;
  discountPercentage: number;
  productHref: string;
  design: BannerDesign | null;
}): string {
  const geometry = TEMPLATE_GEOMETRY[template];

  const document = new DOMParser().parseFromString(
    source,
    "image/svg+xml",
  );

  if (document.querySelector("parsererror")) {
    throw new Error("The selected banner template is invalid.");
  }

  const svg = document.documentElement;
  const imageSlot = document.getElementById("product-image-slot");

  if (!imageSlot) {
    throw new Error("The template product-image slot is missing.");
  }

  const defs = document.querySelector("defs");

  const clipPath = document.createElementNS(SVG_NS, "clipPath");
  clipPath.setAttribute("id", "dynamic-product-image-clip");

  const clipRect = document.createElementNS(SVG_NS, "rect");
  clipRect.setAttribute("x", String(geometry.image.x));
  clipRect.setAttribute("y", String(geometry.image.y));
  clipRect.setAttribute("width", String(geometry.image.width));
  clipRect.setAttribute("height", String(geometry.image.height));
  clipRect.setAttribute("rx", "16");

  clipPath.appendChild(clipRect);
  defs?.appendChild(clipPath);

  const image = document.createElementNS(SVG_NS, "image");

  image.setAttribute("href", productImage);
  image.setAttribute("x", String(geometry.image.x));
  image.setAttribute("y", String(geometry.image.y));
  image.setAttribute("width", String(geometry.image.width));
  image.setAttribute("height", String(geometry.image.height));
  image.setAttribute(
    "preserveAspectRatio",
    design?.image_fit === "cover"
      ? "xMidYMid slice"
      : "xMidYMid meet",
  );
  image.setAttribute(
    "clip-path",
    "url(#dynamic-product-image-clip)",
  );
  image.setAttribute("aria-label", productName);

  const imageBorder = document.createElementNS(SVG_NS, "rect");
  imageBorder.setAttribute("x", String(geometry.image.x));
  imageBorder.setAttribute("y", String(geometry.image.y));
  imageBorder.setAttribute("width", String(geometry.image.width));
  imageBorder.setAttribute("height", String(geometry.image.height));
  imageBorder.setAttribute("rx", "16");
  imageBorder.setAttribute("fill", "none");
  imageBorder.setAttribute("stroke", "#BFB6A9");
  imageBorder.setAttribute("stroke-width", "2");

  imageSlot.replaceChildren(image, imageBorder);

  const copy = document.getElementById("editable-product-copy");

  if (!copy) {
    throw new Error("The template product-copy slot is missing.");
  }

  const copyText = Array.from(copy.querySelectorAll("text"));

  fitSvgText(
    copyText[0],
    design?.promo_label || copyText[0]?.textContent || "NEW ARRIVAL",
    160,
    10,
  );

  fitSvgText(
    copyText[1],
    design?.headline || copyText[1]?.textContent || "",
    geometry.headlineWidth,
    16,
  );

  fitSvgText(
    copyText[2],
    productName,
    geometry.productWidth,
    14,
  );

  fitSvgText(
    copyText[3],
    currentPrice,
    geometry.currentPriceWidth,
    13,
  );

  fitSvgText(
    copyText[4],
    comparisonPrice,
    geometry.comparePriceWidth,
    12,
  );

  if (copyText[4]) {
    copyText[4].setAttribute(
      "display",
      hasDiscount ? "inline" : "none",
    );
  }

  if (design?.supporting_text?.trim()) {
    const supportingText = document.createElementNS(
      SVG_NS,
      "text",
    );

    supportingText.setAttribute(
      "x",
      String(geometry.supportingX),
    );
    supportingText.setAttribute(
      "y",
      String(geometry.supportingY),
    );
    supportingText.setAttribute("font-family", "Arial,sans-serif");
    supportingText.setAttribute("font-size", "16");
    supportingText.setAttribute("fill", "#686868");

    fitSvgText(
      supportingText,
      design.supporting_text.trim(),
      geometry.headlineWidth,
      11,
    );

    copy.appendChild(supportingText);
  }

  const discountGroup = document.getElementById(
    "verified-discount-badge",
  );

  const discountText = discountGroup?.querySelector("text");

  if (discountText) {
    fitSvgText(
      discountText,
      `${discountPercentage}% OFF`,
      190,
      16,
    );
  }

  if (discountGroup) {
    discountGroup.setAttribute(
      "display",
      hasDiscount ? "inline" : "none",
    );
  }

  const ctaGroup = document.getElementById("product-cta");
  const ctaText = ctaGroup?.querySelector("text");

  if (ctaText) {
    fitSvgText(
      ctaText,
      `${design?.cta_text || "SHOP NOW"}  ›`,
      185,
      13,
    );
  }

  if (ctaGroup?.parentNode) {
    const productLink = document.createElementNS(SVG_NS, "a");

    productLink.setAttribute("href", productHref);
    productLink.setAttribute(
      "aria-label",
      `Shop ${productName}`,
    );

    ctaGroup.parentNode.replaceChild(productLink, ctaGroup);
    productLink.appendChild(ctaGroup);
  }

  return new XMLSerializer().serializeToString(svg);
}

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
  const [selectedTemplate, setSelectedTemplate] =
  useState<TemplateId>("product-left");

const [templateSources, setTemplateSources] =
  useState<Partial<Record<TemplateId, string>>>({});

const [templateError, setTemplateError] = useState("");
  const [aiError, setAiError] = useState("");
useEffect(() => {
  let cancelled = false;

  async function loadTemplates() {
    try {
      const entries = await Promise.all(
        LAYOUT_OPTIONS.map(async (option) => {
          const response = await fetch(option.asset);

          if (!response.ok) {
            throw new Error(
              `Could not load ${option.label}.`,
            );
          }

          return [
            option.value,
            await response.text(),
          ] as const;
        }),
      );

      if (!cancelled) {
        setTemplateSources(
          Object.fromEntries(entries) as Record<
            TemplateId,
            string
          >,
        );
        setTemplateError("");
      }
    } catch (error) {
      if (!cancelled) {
        setTemplateError(
          error instanceof Error
            ? error.message
            : "The banner templates could not be loaded.",
        );
      }
    }
  }

  void loadTemplates();

  return () => {
    cancelled = true;
  };
}, []);
  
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
    setSelectedTemplate("product-left");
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

setSelectedTemplate(
  data.layout_id === "minimal"
    ? "product-centered"
    : data.layout_id,
);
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

  const activeLayout = selectedTemplate;

const bannerMarkup = useMemo(() => {
  const source = templateSources[activeLayout];

  if (!source || !selectedProduct || !primaryImage) {
    return "";
  }

  return renderBannerSvg({
    source,
    template: activeLayout,
    productImage: getImageUrl(primaryImage),
    productName: selectedProduct.name,
    currentPrice: currency(currentPrice),
    comparisonPrice:
      comparisonPrice !== null
        ? currency(comparisonPrice)
        : "",
    hasDiscount: hasVerifiedDiscount,
    discountPercentage,
    productHref: `/product/${encodeURIComponent(selectedProduct.id)}`,
    design: aiDesign,
  });
}, [
  templateSources,
  activeLayout,
  selectedProduct,
  primaryImage,
  getImageUrl,
  currentPrice,
  comparisonPrice,
  hasVerifiedDiscount,
  discountPercentage,
  currency,
  aiDesign,
]);
  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl border border-gold/30 bg-gradient-to-br from-gold/15 via-card to-card p-5 sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-gold/10 blur-3xl" />

        <div className="relative max-w-3xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold">
            <Sparkles className="h-3.5 w-3.5" />
            FJX CREATIVE WORKSPACE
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
    <h3 className="text-lg font-bold">
      Choose your master banner template
    </h3>

    <p className="mt-1 text-sm text-muted-foreground">
      Select one of the three original FleJexa artwork designs.
      Your product information and verified prices are populated
      automatically.
    </p>
  </div>

  <div className="grid gap-3 sm:grid-cols-3">
    {LAYOUT_OPTIONS.map((option) => (
      <button
        key={option.value}
        type="button"
        onClick={() => setSelectedTemplate(option.value)}
        aria-pressed={selectedTemplate === option.value}
        className={`overflow-hidden rounded-xl border text-left transition ${
          selectedTemplate === option.value
            ? "border-gold ring-2 ring-gold/30"
            : "border-border hover:border-gold/50"
        }`}
      >
        <img
          src={option.preview}
          alt=""
          className="aspect-[3/1] w-full object-cover"
        />

        <span className="block p-3 text-sm font-semibold">
          {option.label}
        </span>
      </button>
    ))}
  </div>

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
        You can use the AI recommendation or select another master
        template above.
      </p>
    </div>
  )}

  {templateError ? (
    <div
      role="alert"
      className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm"
    >
      {templateError}
    </div>
  ) : !templateSources[selectedTemplate] ? (
    <div className="rounded-xl border border-border p-5 text-sm text-muted-foreground">
      Loading the selected FleJexa artwork…
    </div>
  ) : bannerMarkup ? (
    <div className="overflow-hidden rounded-2xl border border-gold/30 bg-card">
      <div
        className="aspect-[3/1] w-full [&_svg]:block [&_svg]:h-full [&_svg]:w-full"
        dangerouslySetInnerHTML={{
          __html: bannerMarkup,
        }}
      />
    </div>
  ) : null}

  <p className="text-xs text-muted-foreground">
    Preview only. Selecting or viewing a template does not save,
    publish or schedule a banner.
  </p>
</section>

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
