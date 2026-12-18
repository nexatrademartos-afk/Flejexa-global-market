import { createFileRoute, Link } from "@tanstack/react-router";
import { cleanProductLine } from "@/lib/product-text";
import { BRAND, brandPageTitle } from "@/lib/brand";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ProductCard } from "@/components/ProductCard";
import { ShopShowcase } from "@/components/ShopShowcase";
import { EmptyState, SkeletonGrid } from "@/components/states";
import {
  fetchStoreCatalogue,
  fetchNextStoreProducts,
  interpretStorefrontSearch,
  fetchStorefrontSearchPage,
  type StoreCategory,
  type StoreProduct,
  type StoreBanner,
  type StorefrontSearchFilters,
} from "@/lib/preview-data";
type Search = {
  category?: string | undefined;
  q?: string | undefined;
  /**
   * Optional so a plain /shop URL is valid on its own. When this was
   * required, the server redirected /shop to /shop?page=1, which made the
   * sitemap and canonical URL point at a redirect.
   */
  page?: number | undefined;
};

const SHOP_PATH = "/shop";
const SHOP_ITEM_LIST_LIMIT = 50;

import { getFeatureRobotsMeta } from "@/lib/feature-seo";
import { absoluteUrl } from "@/lib/site";
import { PromotionalBannerCarousel } from "@/components/PromotionalBannerCarousel";

export const Route = createFileRoute("/shop")({
  validateSearch: (search: Record<string, unknown>): Search => {
    const parsedPage = Number(search.page);

    return {
      category:
        typeof search.category === "string"
          ? search.category
          : undefined,
      q: typeof search.q === "string" ? search.q : undefined,
      page:
        Number.isFinite(parsedPage) && parsedPage >= 1
          ? Math.floor(parsedPage)
          : undefined,
    };
  },

  // Load the catalogue on the server so Google sees real product links
  // in the first HTML response instead of a loading skeleton.
  loader: async () => {
    try {
      const catalogue = await fetchStoreCatalogue();
      return { catalogue };
    } catch (error) {
      console.error("Server-side shop catalogue load failed:", error);
      return { catalogue: null };
    }
  },

  head: ({ match, loaderData }) => {
        const search = (match?.search ?? {}) as Search;
    const isSearchResult = Boolean(search.q?.trim());

    // The shop is now one continuous catalogue.
    // All legacy page URLs use the same shop canonical URL.
    const canonicalUrl = absoluteUrl(SHOP_PATH);

    const shareImageUrl = absoluteUrl("/og-image.png");

    const listedProducts = (loaderData?.catalogue?.products ?? [])
      .filter((product) => typeof product.id === "string" && product.id)
      .slice(0, SHOP_ITEM_LIST_LIMIT);

    const itemListStructuredData =
      listedProducts.length > 0 && !isSearchResult && !search.category
        ? {
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: brandPageTitle("Shop"),
            url: absoluteUrl(SHOP_PATH),
            numberOfItems: listedProducts.length,
            itemListElement: listedProducts.map((product, index) => ({
              "@type": "ListItem",
              position: index + 1,
              url: absoluteUrl(`/product/${encodeURIComponent(product.id)}`),
              name: cleanProductLine(product.name) || product.name,
            })),
          }
        : null;

    return {
      meta: [
        { title: brandPageTitle("Shop") },
        {
          name: "description",
          content: `Browse available products and categories across ${BRAND.name}. Discover useful products and shop with confidence.`,
        },
        // Internal search result pages should not be indexed, but their
        // product links may still be followed.
        ...(isSearchResult
          ? [{ name: "robots", content: "noindex, follow" }]
          : getFeatureRobotsMeta(SHOP_PATH)),
        ...(itemListStructuredData
          ? [{ "script:ld+json": itemListStructuredData }]
          : []),
        {
          property: "og:type",
          content: "website",
        },
        {
          property: "og:site_name",
          content: BRAND.name,
        },
        {
          property: "og:title",
          content: brandPageTitle("Shop"),
        },
        {
          property: "og:description",
          content: `Explore available products across ${BRAND.name}. Browse categories, discover products and shop with confidence.`,
        },
        {
          property: "og:url",
          content: canonicalUrl,
        },
        {
          property: "og:image",
          content: shareImageUrl,
        },
        {
          property: "og:image:alt",
          content: `${BRAND.name} — Shop More. Save More. Get Rewarded.`,
        },
        {
          name: "twitter:card",
          content: "summary_large_image",
        },
        {
          name: "twitter:title",
          content: brandPageTitle("Shop"),
        },
        {
          name: "twitter:description",
          content: `Discover products and shop across ${BRAND.name}.`,
        },
        {
          name: "twitter:image",
          content: shareImageUrl,
        },
      ],
      links: [
        {
          rel: "canonical",
          href: canonicalUrl,
        },
      ],
    };
  },

  component: Shop,
});

function Shop() {
  const { category, q } = Route.useSearch();
  const { catalogue: initialCatalogue } = Route.useLoaderData();

  const [products, setProducts] = useState<StoreProduct[]>(
    initialCatalogue?.products ?? [],
  );

  const [categories, setCategories] = useState<StoreCategory[]>(
    initialCatalogue?.categories ?? [],
  );

  const [banners, setBanners] = useState<StoreBanner[]>(
    initialCatalogue?.banners ?? [],
  );

  const [loading, setLoading] = useState(!initialCatalogue);
  const [loadError, setLoadError] = useState(false);

  const [isOfflineSnapshot, setIsOfflineSnapshot] = useState(
    Boolean(initialCatalogue?.isOfflineSnapshot),
  );

    const [hasBrowseMore, setHasBrowseMore] = useState(
    Boolean(
      initialCatalogue &&
        !initialCatalogue.isOfflineSnapshot &&
        initialCatalogue.products.length >= 500,
    ),
  );

  const [visibleCount, setVisibleCount] = useState(8);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreProductsError, setMoreProductsError] = useState(false);
  // Dedicated state for intelligent database search.
  const [searchProducts, setSearchProducts] = useState<StoreProduct[]>([]);
  const [searchTotal, setSearchTotal] = useState(0);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [searchHasMore, setSearchHasMore] = useState(false);
  const [correctedQuery, setCorrectedQuery] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchTerms, setSearchTerms] = useState<string[]>([]);
  const [searchCategoryId, setSearchCategoryId] = useState<string | null>(null);
const [searchFilters, setSearchFilters] =
  useState<StorefrontSearchFilters>({
    min_price: null,
    max_price: null,
    audience_terms: [],
    colour_terms: [],
    size_terms: [],
  });
  const isSearchMode = Boolean(q?.trim());
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const loadingMoreRef = useRef(false);

  // Load the initial catalogue when the server did not provide one.
  useEffect(() => {
    if (initialCatalogue) return;

    let active = true;

    async function loadCatalogue() {
      setLoading(true);
      setLoadError(false);

      try {
        const catalogue = await fetchStoreCatalogue();

        if (!active) return;

        setProducts(catalogue.products);
        setCategories(catalogue.categories);
        setBanners(catalogue.banners);

        setIsOfflineSnapshot(Boolean(catalogue.isOfflineSnapshot));

        setHasBrowseMore(
          !catalogue.isOfflineSnapshot &&
            catalogue.products.length >= 500,
        );
      } catch (error) {
        console.error("Unable to load the live shop catalogue:", error);

        if (active) {
          setLoadError(true);
          setProducts([]);
          setCategories([]);
          setBanners([]);
          setHasBrowseMore(false);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadCatalogue();

    return () => {
      active = false;
    };
  }, [initialCatalogue]);

    // Resolve the selected category to its database ID for search.
  const selectedCategoryId = useMemo(() => {
    if (!category) return null;

    const selected = categories.find(
      (item) =>
        item.id === category ||
        item.slug === category ||
        item.name.toLowerCase() === category.toLowerCase(),
    );

    return selected?.id ?? null;
  }, [categories, category]);

  // Search the real database catalogue when a search query is submitted.
  useEffect(() => {
    const term = q?.trim() ?? "";

    if (!term) {
      setSearchProducts([]);
      setSearchTotal(0);
      setSearchLoading(false);
      setSearchError(false);
      setSearchHasMore(false);
      setCorrectedQuery(null);
      setSearchQuery("");
      setSearchTerms([]);
      setSearchCategoryId(null);
      setSearchFilters({
  min_price: null,
  max_price: null,
  audience_terms: [],
  colour_terms: [],
  size_terms: [],
});
      return;
    }

    let active = true;

    async function runIntelligentSearch() {
      setSearchLoading(true);
      setSearchError(false);
      setSearchProducts([]);
      setSearchTotal(0);
      setSearchHasMore(false);
      setCorrectedQuery(null);

      try {
        // Gemini interprets the submitted query once.
        // Its fallback keeps ordinary keyword search working.
        const interpretation = await interpretStorefrontSearch(term);

        if (!active) return;

        const normalizedQuery =
  interpretation.normalized_query.trim();
        setSearchQuery(normalizedQuery);
        setSearchTerms(interpretation.search_terms);
        setSearchCategoryId(selectedCategoryId);
        const filters: StorefrontSearchFilters = {
  min_price: interpretation.min_price,
  max_price: interpretation.max_price,
  audience_terms: interpretation.audience_terms,
  colour_terms: interpretation.colour_terms,
  size_terms: interpretation.size_terms,
};

setSearchFilters(filters);
        setCorrectedQuery(interpretation.corrected_query);

        // The database, not Gemini, decides which products exist.
        const result = await fetchStorefrontSearchPage(
  normalizedQuery,
  interpretation.search_terms,
  selectedCategoryId,
  0,
  24,
  filters,
);

        if (!active) return;

        setSearchProducts(result.products);
        setSearchTotal(result.total);
        setSearchHasMore(result.products.length < result.total);
      } catch (error) {
        console.error("Intelligent Shop search failed:", error);

        if (active) {
          setSearchError(true);
          setSearchProducts([]);
          setSearchTotal(0);
          setSearchHasMore(false);
        }
      } finally {
        if (active) {
          setSearchLoading(false);
        }
      }
    }

    void runIntelligentSearch();

    return () => {
      active = false;
    };
  }, [q, selectedCategoryId]);

  // Browse mode retains the existing local category filtering.
  // Search mode displays only products returned by the database search.
  const filteredProducts = useMemo(() => {
    if (isSearchMode) {
      return searchProducts;
    }

    return products.filter((product) => {
      const productCategory = categories.find(
        (item) => item.id === product.category_id,
      );

      const matchesCategory =
        !category ||
        product.category_id === category ||
        productCategory?.slug === category ||
        productCategory?.name.toLowerCase() === category.toLowerCase();

      return matchesCategory;
    });
  }, [
    products,
    categories,
    category,
    isSearchMode,
    searchProducts,
  ]);

      // Use independent pagination for browsing and intelligent search.
  const hasMore = isSearchMode ? searchHasMore : hasBrowseMore;
  
    // Load the next page from the active catalogue mode.
  const loadNextBatch = useCallback(async () => {
    if (
      loadingMoreRef.current ||
      !hasMore ||
      isOfflineSnapshot
    ) {
      return;
    }

    loadingMoreRef.current = true;
    setLoadingMore(true);
    setMoreProductsError(false);

    try {
      if (isSearchMode) {
        const result = await fetchStorefrontSearchPage(
  searchQuery,
  searchTerms,
  searchCategoryId,
  searchProducts.length,
  24,
  searchFilters,
);

        setSearchProducts((current) => [
          ...current,
          ...result.products,
        ]);

        setSearchTotal(result.total);

        setSearchHasMore(
          searchProducts.length + result.products.length < result.total,
        );
      } else {
        const batch = await fetchNextStoreProducts(
          products.length,
          100,
        );

        setProducts((current) => {
          const existingIds = new Set(
            current.map((product) => product.id),
          );

          const newProducts = batch.filter(
            (product) => !existingIds.has(product.id),
          );

          return [...current, ...newProducts];
        });

        setHasBrowseMore(batch.length === 100);
      }
    } catch (error) {
      console.error("Unable to load more shop products:", error);
      setMoreProductsError(true);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [
    hasMore,
    isOfflineSnapshot,
    isSearchMode,
    searchQuery,
    searchTerms,
    searchCategoryId,
    searchProducts.length,
    products.length,
    searchFilters,
  ]);
  
  // Automatically reveal products and fetch additional batches as the
  // customer approaches the bottom of the catalogue.
  useEffect(() => {
    const sentinel = sentinelRef.current;

    if (!sentinel || loading || loadError) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) {
          return;
        }

        if (visibleCount < filteredProducts.length) {
          setVisibleCount((current) =>
            Math.min(current + 8, filteredProducts.length),
          );

          return;
        }

        if (hasMore && !loadingMore && !moreProductsError) {
          void loadNextBatch();
        }
      },
      {
        rootMargin: "600px 0px",
      },
    );

    observer.observe(sentinel);

    return () => {
      observer.disconnect();
    };
  }, [
    loading,
    loadError,
    visibleCount,
    filteredProducts.length,
    hasMore,
    loadingMore,
    moreProductsError,
    loadNextBatch,
  ]);

  const visibleProducts = filteredProducts.slice(0, visibleCount);

  const reachedEnd =
    !hasMore &&
    visibleCount >= filteredProducts.length;

  return (
    <div className="mx-auto min-h-screen max-w-6xl space-y-5 px-4 py-6 sm:py-8">
      {/* Page heading for search engines and screen readers. */}
      <h1 className="sr-only">Shop — {BRAND.name}</h1>

      {/* Category browsing row. */}
      <section
        id="catalogue"
        aria-label="Product categories"
        className="-mx-4 min-w-0 scroll-mt-28"
      >
        <div className="flex gap-2 overflow-x-auto px-4 pb-2">
          <Link
            to="/shop"
            search={{ q }}
            className={`btn shrink-0 ${
              !category ? "btn-gold" : "btn-outline"
            }`}
          >
            All Products
          </Link>

          {categories.map((item) => {
            const selected =
              category === item.id ||
              category === item.slug ||
              category === item.name;

            return (
              <Link
                key={item.id}
                to="/shop"
                search={{
                  category: item.slug,
                  q,
                }}
                className={`btn shrink-0 ${
                  selected ? "btn-gold" : "btn-outline"
                }`}
              >
                {item.name}
              </Link>
            );
          })}
        </div>
      </section>

      <PromotionalBannerCarousel banners={banners} />

      {!q?.trim() && !category && (
        <ShopShowcase
          products={products}
          categories={categories}
          loading={loading}
          loadError={loadError}
        />
      )}

      {/* Main continuous product catalogue. */}
       {loading || searchLoading ? (
        <section aria-live="polite" className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Loading available products...
          </p>

          <SkeletonGrid count={8} />
        </section>
        ) : loadError || searchError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-500/40 bg-red-950/20 p-5"
        >
          <h2 className="font-semibold">
            The shop could not load
          </h2>

          <p className="mt-2 text-sm text-muted-foreground">
            We couldn't retrieve the live catalogue. Your account and
            marketplace data have not been changed by this page.
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn btn-outline mt-4"
          >
            Try again
          </button>
        </div>
            ) : filteredProducts.length === 0 && !hasMore ? (
        <EmptyState
          title="No products found"
          body="Try another search term or choose a different category."
          action={
            <Link
              to="/shop"
              search={{}}
              className="btn btn-outline"
            >
              Clear filters
            </Link>
          }
        />
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
                       <div className="text-sm text-muted-foreground">
              {isSearchMode ? (
                <>
                  Showing {filteredProducts.length} of {searchTotal} matching{" "}
                  {searchTotal === 1 ? "product" : "products"}
                </>
              ) : (
                <>
                  Showing {filteredProducts.length} matching{" "}
                  {filteredProducts.length === 1 ? "product" : "products"}
                </>
              )}

              {correctedQuery && (
                <p className="mt-2">
                  Did you mean{" "}
                  <Link
                    to="/shop"
                    search={{
                      q: correctedQuery,
                      category,
                    }}
                    className="font-semibold text-gold hover:underline"
                  >
                    {correctedQuery}
                  </Link>
                  ?
                </p>
              )}
            </div>
            {category && (
              <Link
                to="/shop"
                search={{ q }}
                className="text-sm text-gold hover:underline"
              >
                Clear category
              </Link>
            )}
          </div>

          {visibleProducts.length > 0 ? (
            <section
              aria-label="Available products"
              className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4"
            >
              {visibleProducts.map((product) => {
                const productCategory = categories.find(
                  (item) => item.id === product.category_id,
                );

                return (
                  <ProductCard
                    key={product.id}
                    p={product}
                    categoryName={productCategory?.name}
                  />
                );
              })}
            </section>
          ) : hasMore ? (
            <p
              className="py-8 text-center text-sm text-muted-foreground"
              aria-live="polite"
            >
              Looking for matching products...
            </p>
          ) : null}

          {/* Automatic loading trigger. */}
          <div
            ref={sentinelRef}
            aria-hidden="true"
            className="h-2 w-full"
          />

          {loadingMore && (
            <p
              className="py-4 text-center text-sm text-muted-foreground"
              aria-live="polite"
            >
              Loading more products...
            </p>
          )}

          {moreProductsError && (
            <div
              role="alert"
              className="space-y-3 py-4 text-center"
            >
              <p className="text-sm text-muted-foreground">
                We couldn't load more products. Your existing
                catalogue is still available.
              </p>

              <button
                type="button"
                onClick={() => void loadNextBatch()}
                className="btn btn-outline"
              >
                Try loading again
              </button>
            </div>
          )}

          {reachedEnd && (
            <p
              className="py-6 text-center text-sm text-muted-foreground"
              aria-live="polite"
            >
              {isOfflineSnapshot
                ? "You've reached the end of products saved for offline browsing."
                : "You've reached the end of available products."}
            </p>
          )}
        </>
      )}
    </div>
  );
}
