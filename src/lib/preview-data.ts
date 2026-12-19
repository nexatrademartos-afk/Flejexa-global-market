
import { supabase } from "@/integrations/supabase/client";
import {
  readOfflineCatalogue,
  saveCatalogueOffline,
} from "@/lib/offline-storage";

/**
 * Shared live catalogue types and data access.
 * Only public, active storefront records are persisted for offline browsing.
 */

export interface StoreCategory {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  image_url: string | null;
}

export interface StoreProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  compare_at_price: number | null;
  discount_pct: number | null;
  image_url: string | null;
  gallery?: string[] | null;
  description?: string | null;
  category_id: string | null;
  is_featured: boolean;
  stock: number;
  brand?: string | null;
  sku?: string | null;
  created_at?: string;
  updated_at?: string;
  merchandising_tags?: string[] | null;
}

export interface StorefrontSearchFilters {
  min_price: number | null;
  max_price: number | null;
  audience_terms: string[];
  colour_terms: string[];
  size_terms: string[];
}

export interface StorefrontSearchInterpretation
  extends StorefrontSearchFilters {
  normalized_query: string;
  search_terms: string[];
  corrected_query: string | null;
  correction_confidence: number;
  status: "success" | "unavailable";
  }

export interface StorefrontSearchPage {
  products: StoreProduct[];
  total: number;
}

export interface StoreBanner {
  id: string;
  title: string;
  subtitle: string | null;
  image_url: string | null;
  cta_text: string | null;
  cta_link: string | null;
  sort_order: number;
}

export interface StoreCatalogue {
  products: StoreProduct[];
  categories: StoreCategory[];
  banners: StoreBanner[];
  savedAt?: string;
  isOfflineSnapshot?: boolean;
}

export interface SitemapProduct {
  id: string;
  updated_at: string;
}

/**
 * Legacy shape retained for older preview components.
 * Do not use sample data for new storefront features.
 */
export const IS_PREVIEW_DATA = true;

export interface PreviewProduct {
  id: string;
  name: string;
  category: string;
  priceLabel: string;
  origin: string;
}

const LEGACY_CATEGORIES = [
  "Fashion",
  "Home",
  "Beauty",
  "Electronics",
  "Groceries",
  "Crafts",
];

const LEGACY_NAMES = [
  "Woven Market Basket",
  "Leather Tote",
  "Shea Body Butter",
  "Wireless Headphones",
  "Kente Throw",
  "Ceramic Pour-over",
  "Brass Cuff",
  "Hibiscus Tea",
  "Linen Shirt",
  "Desk Lamp",
  "Black Soap Bar",
  "Smart Speaker",
  "Raffia Sandals",
  "Clay Planter",
  "Baobab Oil",
  "Power Bank",
  "Ankara Scarf",
  "Wooden Bowl Set",
  "Coffee Beans",
  "Phone Stand",
];

const LEGACY_ORIGINS = [
  "Ghana",
  "Kenya",
  "Nigeria",
  "South Africa",
  "Senegal",
  "Global",
];

export const PREVIEW_PRODUCTS: PreviewProduct[] = LEGACY_NAMES.map(
  (name, index) => ({
    id: `preview-${index + 1}`,
    name,
    category: LEGACY_CATEGORIES[index % LEGACY_CATEGORIES.length]!,
    priceLabel: "Price TBC",
    origin: LEGACY_ORIGINS[index % LEGACY_ORIGINS.length]!,
  }),
);

export const CATEGORIES = LEGACY_CATEGORIES;

/**
 * Resolve a database image path to a public URL.
 * Absolute URLs are preserved because some existing banners reference
 * storage outside the current Supabase project.
 */
export function getStoreImageUrl(
  path: string | null | undefined,
): string | null {
  if (!path?.trim()) return null;

  const value = path.trim();

  if (/^https?:\/\//i.test(value)) return value;

  const cleanPath = value
    .replace(/^\/+/, "")
    .replace(/^store-media\//, "");

  const { data } = supabase.storage
    .from("store-media")
    .getPublicUrl(cleanPath);

  return data.publicUrl || null;
}

/**
 * Format catalogue prices using the existing storefront convention.
 */
export function formatStorePrice(price: number): string {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    maximumFractionDigits: 2,
  }).format(price);
}

/**
 * Maximum time to wait for the live catalogue before using the saved snapshot.
 */
export const LIVE_CATALOGUE_TIMEOUT_MS = 8000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error("The live catalogue request timed out.")),
      ms,
    );
  });

  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function fetchLiveStoreCatalogue(): Promise<StoreCatalogue> {
  const [productResult, categoryResult, bannerResult] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id,name,slug,price,compare_at_price,discount_pct,image_url,gallery,description,category_id,is_featured,stock,brand,sku,created_at,updated_at,merchandising_tags",
      )
      .eq("is_active", true)
      .gt("price", 0)
      .gt("stock", 0)
      .order("created_at", { ascending: false })
.order("id", { ascending: true })
.limit(500),

    supabase
      .from("categories")
      .select("id,name,slug,sort_order,image_url")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),

    supabase
      .from("banners")
      .select("id,title,subtitle,image_url,cta_text,cta_link,sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
  ]);

  if (productResult.error) {
    throw new Error(`Unable to load products: ${productResult.error.message}`);
  }

  if (categoryResult.error) {
    throw new Error(`Unable to load categories: ${categoryResult.error.message}`);
  }

  if (bannerResult.error) {
    console.error(
      "Unable to load promotional banners:",
      bannerResult.error.message,
    );
  }

  const mappedProducts: StoreProduct[] = (
    (productResult.data ?? []) as Array<Record<string, unknown>>
  ).map((item) => ({
    ...(item as unknown as StoreProduct),
    gallery: Array.isArray(item["gallery"])
      ? (item["gallery"] as unknown[]).filter(
          (url): url is string => typeof url === "string",
        )
      : null,
    merchandising_tags: Array.isArray(item["merchandising_tags"])
      ? (item["merchandising_tags"] as unknown[]).filter(
          (tag): tag is string => typeof tag === "string",
        )
      : [],
  }));

  return {
    products: mappedProducts,
    categories: (categoryResult.data ?? []) as StoreCategory[],
    banners: (bannerResult.data ?? []) as StoreBanner[],
  };
}

/**
 * Fetch every eligible public product for the sitemap.
 *
 * This is deliberately separate from fetchStoreCatalogue():
 * - It always queries the live database.
 * - It does not read or write offline snapshots.
 * - It paginates instead of stopping at the storefront's 500-item limit.
 * - It only returns products that are active, in stock and have a positive price.
 */
export async function fetchPublicSitemapProducts(): Promise<SitemapProduct[]> {
  const pageSize = 500;
  const products: SitemapProduct[] = [];

  for (let from = 0; ; from += pageSize) {
    const to = from + pageSize - 1;

    const { data, error } = await supabase
      .from("products")
      .select("id,updated_at")
      .eq("is_active", true)
      .gt("price", 0)
      .gt("stock", 0)
      .order("id", { ascending: true })
      .range(from, to);

    if (error) {
      throw new Error(
        `Unable to load sitemap products: ${error.message}`,
      );
    }

    const page = (data ?? []) as SitemapProduct[];
    products.push(...page);

    if (page.length < pageSize) {
      break;
    }
  }

  return products;
}


/**
 * Fetch one public product directly from the live database.
 *
 * Products that are inactive, out of stock or have no valid price
 * are not eligible for public product pages or search indexing.
 * This deliberately bypasses the limited/offline shop catalogue.
 */
export async function fetchPublicProductById(
  id: string,
): Promise<{ product: StoreProduct; categoryName: string } | null> {
  const { data, error } = await supabase
    .from("products")
    .select(
      "id,name,slug,price,compare_at_price,discount_pct,image_url,gallery,description,category_id,is_featured,stock,brand,sku,created_at,updated_at",
    )
    .eq("id", id)
    .eq("is_active", true)
    .gt("price", 0)
    .gt("stock", 0)
    .maybeSingle();

  // A malformed product id (Postgres "invalid input syntax", 22P02) is a
  // missing page, not a server failure: return null so the route sends 404
  // instead of 500.
  if (error && error.code === "22P02") {
    return null;
  }

  if (error) {
    throw new Error(`Unable to load public product: ${error.message}`);
  }

  if (!data) {
    return null;
  }

  const row = data as unknown as Record<string, unknown>;

  const product: StoreProduct = {
    ...(row as unknown as StoreProduct),
    gallery: Array.isArray(row["gallery"])
      ? (row["gallery"] as unknown[]).filter(
          (url): url is string => typeof url === "string",
        )
      : null,
  };

  let categoryName = "Marketplace";

  if (product.category_id) {
    const { data: category } = await supabase
      .from("categories")
      .select("name")
      .eq("id", product.category_id)
      .eq("is_active", true)
      .maybeSingle();

    if (category?.name) {
      categoryName = category.name;
    }
  }

  return { product, categoryName };
}

/**
 * Loads the live public catalogue when possible and falls back to the most
 * recently saved public snapshot when the device is offline or the request
 * fails. This never persists account, authentication or admin information.
 */
export async function fetchStoreCatalogue(): Promise<StoreCatalogue> {
  const canAttemptNetwork =
    typeof navigator === "undefined" || navigator.onLine !== false;

  if (canAttemptNetwork) {
    try {
      const catalogue = await withTimeout(
        fetchLiveStoreCatalogue(),
        LIVE_CATALOGUE_TIMEOUT_MS,
      );

      if (typeof indexedDB !== "undefined") {
        try {
          await saveCatalogueOffline(catalogue);
        } catch (error) {
          console.warn("Unable to save the offline catalogue snapshot:", error);
        }
      }

      return catalogue;
    } catch (error) {
      const saved = await readOfflineCatalogue().catch(() => null);
      if (saved) {
        return {
          products: saved.products,
          categories: saved.categories,
          banners: saved.banners,
          savedAt: saved.savedAt,
          isOfflineSnapshot: true,
        };
      }
      throw error;
    }
  }

  const saved = await readOfflineCatalogue();
  if (!saved) {
    throw new Error("No saved catalogue is available on this device yet.");
  }

  return {
    products: saved.products,
    categories: saved.categories,
    banners: saved.banners,
    savedAt: saved.savedAt,
    isOfflineSnapshot: true,
  };
}


/**
 * Fetch the next batch of eligible public storefront products.
 * Uses the same eligibility rules and stable ordering as the initial catalogue.
 */
export async function fetchNextStoreProducts(
  offset: number,
  pageSize = 100,
): Promise<StoreProduct[]> {
  const safeOffset = Math.max(0, Math.floor(offset));
  const safePageSize = Math.min(
    100,
    Math.max(1, Math.floor(pageSize)),
  );

  const { data, error } = await supabase
    .from("products")
    .select(
      "id,name,slug,price,compare_at_price,discount_pct,image_url,gallery,description,category_id,is_featured,stock,brand,sku,created_at,updated_at,merchandising_tags",
    )
    .eq("is_active", true)
    .gt("price", 0)
    .gt("stock", 0)
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .range(safeOffset, safeOffset + safePageSize - 1);

  if (error) {
    throw new Error(`Unable to load more products: ${error.message}`);
  }

  return ((data ?? []) as Array<Record<string, unknown>>).map((item) => ({
    ...(item as unknown as StoreProduct),
    gallery: Array.isArray(item["gallery"])
      ? (item["gallery"] as unknown[]).filter(
          (url): url is string => typeof url === "string",
        )
      : null,
    merchandising_tags: Array.isArray(item["merchandising_tags"])
      ? (item["merchandising_tags"] as unknown[]).filter(
          (tag): tag is string => typeof tag === "string",
        )
      : [],
  }));
}


/**
 * Ask the dedicated Gemini worker to interpret a Shop search.
 * If Gemini is unavailable, return ordinary keyword search terms.
 */
export async function interpretStorefrontSearch(
  query: string,
): Promise<StorefrontSearchInterpretation> {
  const original = query.trim();
  const words = original
    .toLowerCase()
    .replace(/[^a-z0-9\s.]/g, " ")
    .split(/\s+/);

  const ignoredTerms = [
    "under", "below", "less", "than", "over", "above", "more",
    "between", "and", "for", "with", "around", "rand", "rands",
    "zar", "price", "cheap", "affordable", "men", "mens", "male",
    "women", "womens", "woman", "ladies", "female", "black",
    "white", "blue", "red", "green", "yellow", "pink", "brown",
    "grey", "gray", "small", "medium", "large", "extra", "xl",
    "xxl", "xs", "size",
  ];

  const fallbackTerms = [
    ...new Set(
      words.filter(
        (term) => term.length >= 2 && !ignoredTerms.includes(term),
      ),
    ),
  ].slice(0, 12);

  const parsePrice = (value: string) =>
    Number(value.replace(/,/g, ""));

  const betweenMatch = original.match(
    /between\s*r?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:and|to|-)\s*r?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
  );

  const maxMatch = original.match(
    /(?:under|below|less than|up to|max(?:imum)?|at most)\s*r?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
  );

  const minMatch = original.match(
    /(?:over|above|more than|at least)\s*r?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
  );

  const aroundMatch = original.match(
    /around\s*r?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
  );

  let minPrice = betweenMatch
    ? parsePrice(betweenMatch[1])
    : minMatch
      ? parsePrice(minMatch[1])
      : null;

  let maxPrice = betweenMatch
    ? parsePrice(betweenMatch[2])
    : maxMatch
      ? parsePrice(maxMatch[1])
      : null;

  if (aroundMatch) {
    const amount = parsePrice(aroundMatch[1]);
    minPrice = Math.max(0, amount * 0.9);
    maxPrice = amount * 1.1;
  }

  if (
    minPrice !== null &&
    maxPrice !== null &&
    minPrice > maxPrice
  ) {
    minPrice = null;
    maxPrice = null;
  }

  const audienceTerms = /\b(men|mens|men's|male)\b/i.test(original)
    ? ["men", "mens", "male"]
    : /\b(women|womens|women's|woman|ladies|female)\b/i.test(original)
      ? ["women", "womens", "woman", "ladies", "female", "weman"]
      : [];

  const colourTerms = [
    "black", "white", "blue", "red", "green", "yellow",
    "pink", "brown", "grey", "gray", "purple", "orange",
  ].filter((colour) =>
    new RegExp(`\\b${colour}\\b`, "i").test(original),
  );

  const sizeMap: Record<string, string[]> = {
    small: ["small", "s"],
    medium: ["medium", "m"],
    large: ["large", "l"],
    "extra large": ["extra large", "xl", "x-large"],
    xl: ["xl", "extra large"],
    xxl: ["xxl", "2xl"],
    xs: ["xs", "extra small"],
  };

  const sizeTerms = Object.entries(sizeMap)
    .filter(([label]) =>
      new RegExp(
        `\\b${label.replace(" ", "\\s+")}\\b`,
        "i",
      ).test(original),
    )
    .flatMap(([, values]) => values);

  const fallback: StorefrontSearchInterpretation = {
    normalized_query: fallbackTerms.join(" "),
    search_terms: fallbackTerms,
    min_price: minPrice,
    max_price: maxPrice,
    audience_terms: audienceTerms,
    colour_terms: colourTerms,
    size_terms: [...new Set(sizeTerms)],
    corrected_query: null,
    correction_confidence: 0,
    status: "unavailable",
  };

  try {
    const { data, error } = await supabase.functions.invoke(
      "flejexa-search-intelligence",
      {
        body: { query: original },
      },
    );

    if (error || !data || typeof data !== "object") {
      return fallback;
    }

    const result = data as Record<string, unknown>;

    const cleanTerms = (
      value: unknown,
      fallbackValue: string[],
    ): string[] =>
      Array.isArray(value)
        ? [
            ...new Set(
              value
                .filter(
                  (term): term is string =>
                    typeof term === "string" &&
                    term.trim().length >= 2,
                )
                .map((term) => term.trim().toLowerCase()),
            ),
          ].slice(0, 12)
        : fallbackValue;

    const confidence =
      typeof result["correction_confidence"] === "number"
        ? Math.max(
            0,
            Math.min(1, result["correction_confidence"]),
          )
        : 0;

    const correctedQuery =
      confidence >= 0.85 &&
      typeof result["corrected_query"] === "string" &&
      result["corrected_query"].trim()
        ? result["corrected_query"].trim()
        : null;

    const validPrice = (value: unknown): number | null =>
      typeof value === "number" &&
      Number.isFinite(value) &&
      value >= 0 &&
      value <= 10000000
        ? value
        : null;

    const aiMin = validPrice(result["min_price"]);
    const aiMax = validPrice(result["max_price"]);

    return {
      normalized_query:
        typeof result["normalized_query"] === "string"
          ? result["normalized_query"].trim()
          : fallback.normalized_query,

      search_terms: cleanTerms(
        result["search_terms"],
        fallback.search_terms,
      ),

      audience_terms: cleanTerms(
        result["audience_terms"],
        fallback.audience_terms,
      ),

      colour_terms: cleanTerms(
        result["colour_terms"],
        fallback.colour_terms,
      ),

      size_terms: cleanTerms(
        result["size_terms"],
        fallback.size_terms,
      ),

      min_price: aiMin ?? fallback.min_price,
      max_price: aiMax ?? fallback.max_price,

      corrected_query: correctedQuery,
      correction_confidence: confidence,

      status:
        result["status"] === "success"
          ? "success"
          : "unavailable",
    };
  } catch (error) {
    console.warn(
      "Shop search interpretation unavailable:",
      error,
    );

    return fallback;
  }
}

/**
 * Fetch one ranked page of real, eligible products from the
 * dedicated storefront database search RPC.
 */
export async function fetchStorefrontSearchPage(
  query: string,
  searchTerms: string[],
  categoryId: string | null,
  offset = 0,
  pageSize = 24,
    filters: Partial<StorefrontSearchFilters> = {},
): Promise<StorefrontSearchPage> {
  const safeOffset = Math.max(0, Math.floor(offset));
  const safePageSize = Math.min(
    100,
    Math.max(1, Math.floor(pageSize)),
  );

  const { data, error } = await supabase.rpc(
    "search_storefront_products",
    {
      p_query: query.trim(),
      p_search_terms: searchTerms,
      p_category_id: categoryId,
      p_offset: safeOffset,
      p_limit: safePageSize,
      p_min_price: filters.min_price ?? null,
      p_max_price: filters.max_price ?? null,
      p_audience_terms: filters.audience_terms ?? [],
      p_colour_terms: filters.colour_terms ?? [],
      p_size_terms: filters.size_terms ?? [],
    },
  );

  if (error) {
    throw new Error(
      `Unable to search the live storefront: ${error.message}`,
    );
  }

  const rows = (data ?? []) as Array<{
    product_id: string;
    product_name: string;
    product_slug: string;
    product_description: string | null;
    current_price: number;
    compare_at_price: number | null;
    discount_percent: number | null;
    stock_quantity: number;
    category_id: string;
    brand: string | null;
    sku: string | null;
    image_url: string | null;
    gallery: unknown;
    merchandising_tags: string[] | null;
    is_featured: boolean;
    total_count: number;
  }>;

  const products: StoreProduct[] = rows.map((row) => ({
    id: row.product_id,
    name: row.product_name,
    slug: row.product_slug,
    price: Number(row.current_price),
    compare_at_price: row.compare_at_price,
    discount_pct: row.discount_percent,
    stock: row.stock_quantity,
    category_id: row.category_id,
    description: row.product_description,
    brand: row.brand,
    sku: row.sku,
    image_url: row.image_url,
    is_featured: row.is_featured,
    gallery: Array.isArray(row.gallery)
      ? row.gallery.filter(
          (url): url is string => typeof url === "string",
        )
      : null,
    merchandising_tags: Array.isArray(row.merchandising_tags)
      ? row.merchandising_tags
      : [],
  }));

  return {
    products,
    total: rows.length ? Number(rows[0].total_count) : 0,
  };
}

/**
 * Pagination helper retained for the existing shop route.
 */
export function paginate<T>(items: T[], page: number, size = 8) {
  const safeSize = Number.isFinite(size) && size > 0 ? size : 8;
  const safePage = Number.isFinite(page) ? Math.floor(page) : 1;
  const total = Math.max(1, Math.ceil(items.length / safeSize));
  const currentPage = Math.min(Math.max(1, safePage), total);

  return {
    items: items.slice(
      (currentPage - 1) * safeSize,
      currentPage * safeSize,
    ),
    page: currentPage,
    total,
  };
}
