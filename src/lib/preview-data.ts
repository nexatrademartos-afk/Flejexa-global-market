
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

export interface StoreBanner {
  id: string;
  title: string;
  subtitle: string | null;
  image_url: string | null;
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
      .select("id,title,subtitle,image_url,sort_order")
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
