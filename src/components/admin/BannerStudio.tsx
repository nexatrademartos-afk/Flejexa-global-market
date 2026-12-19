
import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  BadgePercent,
  CheckCircle2,
  ImagePlus,
  Package,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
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

export function BannerStudio({
  products,
  loading,
  selectedProductId,
  onSelectProduct,
  getImageUrl,
  currency,
}: BannerStudioProps) {
  const [productSearch, setProductSearch] = useState("");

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
            Select an existing published product and prepare a clean
            promotional preview using its original image and verified
            pricing. Product descriptions are not copied into banners.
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
            Choose an active product with available stock and at least
            one existing product image.
          </p>
        </div>

        <div className="surface space-y-4 rounded-2xl border p-4 sm:p-5">
          <label className="block space-y-2">
            <span className="text-sm font-semibold">Find a product</span>
            <span className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={productSearch}
                onChange={(event) => setProductSearch(event.target.value)}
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
                      onSelectProduct(event.target.value);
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
                  No eligible products are currently available. Products
                  must be published, in stock and have an image.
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
            This product is no longer eligible for promotion. It may be
            unpublished, out of stock or missing an image. Choose another
            eligible product.
          </div>
        )}

      {selectedProduct && primaryImage && (
        <section className="space-y-4">
          <div>
            <h3 className="text-lg font-bold">Promotion preview</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              This is a preview only. Nothing has been saved or published.
            </p>
          </div>

          <article className="overflow-hidden rounded-2xl border border-gold/30 bg-card">
            <div className="grid md:grid-cols-2">
              <div className="relative flex min-h-64 items-center justify-center bg-muted/40 p-6 sm:p-8">
                <img
                  src={getImageUrl(primaryImage)}
                  alt={selectedProduct.name}
                  className="max-h-80 w-full object-contain"
                />

                {hasVerifiedDiscount && (
                  <span className="absolute left-4 top-4 inline-flex items-center gap-1 rounded-full bg-gold px-3 py-2 text-sm font-bold text-black shadow-lg">
                    <BadgePercent className="h-4 w-4" />
                    {discountPercentage}% OFF
                  </span>
                )}
              </div>

              <div className="flex flex-col justify-center p-6 sm:p-8">
                <span className="text-xs font-bold uppercase tracking-[0.18em] text-gold">
                  Product promotion
                </span>

                <h4 className="mt-3 text-2xl font-bold sm:text-3xl">
                  {selectedProduct.name}
                </h4>

                {selectedProduct.sku && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    SKU: {selectedProduct.sku}
                  </p>
                )}

                <div className="mt-5 flex flex-wrap items-baseline gap-3">
                  <span className="text-2xl font-bold text-gold">
                    {currency(currentPrice)}
                  </span>

                  {hasVerifiedDiscount && (
                    <span className="text-base text-muted-foreground line-through">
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
                >
                  Shop Now
                  <ArrowUpRight className="h-4 w-4" />
                </a>

                <p className="mt-4 text-xs leading-5 text-muted-foreground">
                  The button points directly to this product's existing
                  storefront page. Product pricing and availability remain
                  controlled by the original product record.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-3 text-xs text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Original product image and verified product pricing
            </div>
          </article>
        </section>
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
            Independent campaign messaging and custom artwork will be
            connected in their approved stages.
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
            AI will help suggest promotional headlines and short messages.
            It will not invent product prices, discounts or product
            information.
          </p>
          <span className="mt-4 inline-flex rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground">
            Planned · Stage 4
          </span>
        </article>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center gap-2">
          <Package className="h-5 w-5 text-gold" />
          <h3 className="font-bold">Preview-only workspace</h3>
        </div>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Product selection and verified promotional previews are now
          connected. Saving, publishing, scheduling, uploads and public
          carousel integration remain separate approved stages.
        </p>
      </section>
    </div>
  );
}
