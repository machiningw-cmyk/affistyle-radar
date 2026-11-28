import { getSavedCsvDataset, idbGet, idbPut } from "@/lib/idb";
import { getTodayDateKey } from "@/lib/format";
import { getMockTop20Creators, getMockTop50Products } from "@/lib/mockData";
import { incrementKalodataQuota } from "@/lib/storage";
import type {
  AnalysisCacheEntry,
  ApiSettings,
  CreatorProfile,
  CsvDataset,
  DailyCacheEntry,
  DataSourceType,
  ProductItem,
} from "@/types";

const MANUAL_AI_TAG_KEY = "affistyle_manual_ai_tags_v1";
const ANALYSIS_HISTORY_LIST_KEY = "affistyle_analysis_recent_v1";

function parseNumber(val: string | undefined, fallback: number): number {
  if (!val) return fallback;
  const cleaned = val.replace(/[^0-9.,-]/g, "").replace(/\./g, "").replace(",", ".");
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function mapCsvToProducts(csv: CsvDataset): {
  items: ProductItem[];
  filteredPreOrderCount: number;
} {
  const baseMock = getMockTop50Products();
  let filteredPreOrderCount = 0;
  const mapped: ProductItem[] = [];

  csv.rows.forEach((row, idx) => {
    const lowerMap: Record<string, string> = {};
    Object.entries(row).forEach(([k, v]) => {
      lowerMap[k.toLowerCase().trim()] = v;
    });

    const name =
      lowerMap["product name"] ||
      lowerMap["nama produk"] ||
      lowerMap["title"] ||
      lowerMap["name"] ||
      "";
    if (!name) return;

    const tags = (
      lowerMap["tags"] ||
      lowerMap["tag"] ||
      lowerMap["status"] ||
      lowerMap["pre-order"] ||
      name
    ).toLowerCase();

    if (tags.includes("pre-order") || tags.includes("preorder") || tags.includes("[po]")) {
      filteredPreOrderCount += 1;
      return;
    }

    const template = baseMock[idx % baseMock.length];
    const price = parseNumber(lowerMap["price"] || lowerMap["harga"], template.price);
    const commRate = parseNumber(
      lowerMap["commission"] || lowerMap["komisi"] || lowerMap["commission_rate"],
      template.commissionRate
    );
    const sold1d = parseNumber(
      lowerMap["sales"] || lowerMap["sold"] || lowerMap["terjual"] || lowerMap["item_sold"],
      template.sold1d
    );
    const gmv1d = parseNumber(lowerMap["gmv"] || lowerMap["revenue"], sold1d * price);
    const productId =
      lowerMap["product id"] ||
      lowerMap["product_id"] ||
      lowerMap["id"] ||
      `CSV-${1001 + idx}`;

    const aiRatio = template.aiSalesShare / 100;
    const aiSold1d = Math.round(sold1d * aiRatio);

    mapped.push({
      ...template,
      id: productId,
      rank: mapped.length + 1,
      name,
      shopName: lowerMap["shop"] || lowerMap["toko"] || template.shopName,
      price,
      commissionRate: commRate,
      commissionRp: Math.round((price * commRate) / 100),
      sold1d,
      gmv1d,
      aiSold1d,
      nonAiSold1d: Math.max(0, sold1d - aiSold1d),
      isPreOrder: false,
      isNonLiveOnly: true,
    });
  });

  return { items: mapped.slice(0, 50), filteredPreOrderCount };
}

export async function loadCachedProducts(): Promise<DailyCacheEntry<ProductItem> | null> {
  const key = `products_${getTodayDateKey()}`;
  try {
    return await idbGet<DailyCacheEntry<ProductItem>>("daily_cache", key);
  } catch {
    return null;
  }
}

export async function syncProductsToday(
  settings: ApiSettings,
  forceRefresh = false
): Promise<{
  entry: DailyCacheEntry<ProductItem>;
  fromCache: boolean;
  quotaUsedDelta: number;
}> {
  const today = getTodayDateKey();
  const cacheKey = `products_${today}`;

  if (settings.dailyCacheEnabled && !forceRefresh) {
    const cached = await loadCachedProducts();
    if (cached && cached.items.length > 0) {
      return { entry: cached, fromCache: true, quotaUsedDelta: 0 };
    }
  }

  // 1. If CSV provider is active and CSV exists in IndexedDB -> 0 API calls
  if (settings.activeTikTokProvider === "csv") {
    const csv = await getSavedCsvDataset();
    if (csv && csv.rows.length > 0) {
      const { items, filteredPreOrderCount } = mapCsvToProducts(csv);
      if (items.length > 0) {
        const entry: DailyCacheEntry<ProductItem> = {
          cacheKey,
          date: today,
          source: "csv",
          syncedAt: new Date().toISOString(),
          filteredPreOrderCount,
          items,
        };
        await idbPut("daily_cache", entry).catch(() => {});
        return { entry, fromCache: false, quotaUsedDelta: 0 };
      }
    }
  }

  // 2. Call server connector (Kalodata / fallback simulation)
  const activeKey =
    settings.activeTikTokProvider === "kalodata"
      ? settings.kalodataKey
      : settings.activeTikTokProvider === "echotik"
        ? settings.echotikKey
        : settings.activeTikTokProvider === "fastmoss"
          ? settings.fastmossKey
          : settings.apifyKey;

  let items = getMockTop50Products();
  let source: DataSourceType = "simulation";
  let filteredPreOrderCount = 7;
  let quotaUsedDelta = 0;

  try {
    const res = await fetch("/api/kalodata/sync", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(activeKey ? { "x-tiktok-api-key": activeKey } : {}),
      },
      body: JSON.stringify({
        type: "products",
        provider: settings.activeTikTokProvider,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        source?: DataSourceType;
        filteredPreOrderCount?: number;
        items?: ProductItem[];
      };
      if (Array.isArray(data.items) && data.items.length > 0) {
        items = data.items;
        source = data.source ?? "simulation";
        filteredPreOrderCount = data.filteredPreOrderCount ?? 7;
      }
    }
  } catch {
    // fallback already initialized
  }

  if (source === "kalodata") {
    incrementKalodataQuota(1);
    quotaUsedDelta = 1;
  }

  const entry: DailyCacheEntry<ProductItem> = {
    cacheKey,
    date: today,
    source,
    syncedAt: new Date().toISOString(),
    filteredPreOrderCount,
    items,
  };
  await idbPut("daily_cache", entry).catch(() => {});
  return { entry, fromCache: false, quotaUsedDelta };
}

export async function syncCreatorsToday(
  settings: ApiSettings,
  forceRefresh = false
): Promise<{
  entry: DailyCacheEntry<CreatorProfile>;
  fromCache: boolean;
  quotaUsedDelta: number;
}> {
  const today = getTodayDateKey();
  const cacheKey = `creators_${today}`;

  if (settings.dailyCacheEnabled && !forceRefresh) {
    try {
      const cached = await idbGet<DailyCacheEntry<CreatorProfile>>(
        "daily_cache",
        cacheKey
      );
      if (cached && cached.items.length > 0) {
        return { entry: cached, fromCache: true, quotaUsedDelta: 0 };
      }
    } catch {
      // ignore
    }
  }

  let items = getMockTop20Creators();
  let source: DataSourceType = "simulation";
  let quotaUsedDelta = 0;

  try {
    const res = await fetch("/api/kalodata/sync", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(settings.kalodataKey
          ? { "x-tiktok-api-key": settings.kalodataKey }
          : {}),
      },
      body: JSON.stringify({
        type: "creators",
        provider: settings.activeTikTokProvider,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        source?: DataSourceType;
        items?: CreatorProfile[];
      };
      if (Array.isArray(data.items) && data.items.length > 0) {
        items = data.items;
        source = data.source ?? "simulation";
      }
    }
  } catch {
    // fallback
  }

  if (source === "kalodata") {
    incrementKalodataQuota(1);
    quotaUsedDelta = 1;
  }

  const entry: DailyCacheEntry<CreatorProfile> = {
    cacheKey,
    date: today,
    source,
    syncedAt: new Date().toISOString(),
    filteredPreOrderCount: 0,
    items,
  };
  await idbPut("daily_cache", entry).catch(() => {});
  return { entry, fromCache: false, quotaUsedDelta };
}

// --- Manual AI/Non-AI Tag Overrides (persisted locally) ---
export function getManualAiTags(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(MANUAL_AI_TAG_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function setManualAiTag(creatorKey: string, isAi: boolean): Record<string, boolean> {
  const current = getManualAiTags();
  const next = { ...current, [creatorKey]: isAi };
  if (typeof window !== "undefined") {
    window.localStorage.setItem(MANUAL_AI_TAG_KEY, JSON.stringify(next));
  }
  return next;
}

// --- Analisa Mandiri (24h IndexedDB Cache + Recent History) ---
export function getRecentAnalyses(): {
  mode: "product" | "creator";
  query: string;
  label: string;
}[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ANALYSIS_HISTORY_LIST_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function pushRecentAnalysis(item: {
  mode: "product" | "creator";
  query: string;
  label: string;
}) {
  if (typeof window === "undefined") return;
  const list = getRecentAnalyses().filter(
    (x) => !(x.mode === item.mode && x.query.toLowerCase() === item.query.toLowerCase())
  );
  list.unshift(item);
  window.localStorage.setItem(
    ANALYSIS_HISTORY_LIST_KEY,
    JSON.stringify(list.slice(0, 8))
  );
}

export async function runManualAnalysis(
  mode: "product" | "creator",
  rawQuery: string,
  settings: ApiSettings
): Promise<{
  record: AnalysisCacheEntry;
  fromCache: boolean;
}> {
  const query = rawQuery.trim();
  const queryKey = `${mode}:${query.toLowerCase()}`;

  try {
    const cached = await idbGet<AnalysisCacheEntry>("analysis_history", queryKey);
    if (cached) {
      const ageMs = Date.now() - new Date(cached.cachedAt).getTime();
      if (ageMs < 24 * 60 * 60 * 1000) {
        return { record: cached, fromCache: true };
      }
    }
  } catch {
    // ignore
  }

  let product: ProductItem | undefined;
  let creator: CreatorProfile | undefined;

  try {
    const res = await fetch("/api/kalodata/sync", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(settings.kalodataKey
          ? { "x-tiktok-api-key": settings.kalodataKey }
          : {}),
      },
      body: JSON.stringify({
        type: "analyze",
        provider: settings.activeTikTokProvider,
        mode,
        query,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        product?: ProductItem;
        creator?: CreatorProfile;
      };
      product = data.product;
      creator = data.creator;
    }
  } catch {
    // fallback below
  }

  if (mode === "product" && !product) {
    const all = getMockTop50Products();
    product =
      all.find(
        (p) =>
          p.id.toLowerCase().includes(query.toLowerCase()) ||
          p.name.toLowerCase().includes(query.toLowerCase())
      ) || all[0];
  }
  if (mode === "creator" && !creator) {
    const all = getMockTop20Creators();
    creator =
      all.find(
        (c) =>
          c.handle.toLowerCase().includes(query.toLowerCase()) ||
          c.displayName.toLowerCase().includes(query.toLowerCase())
      ) || all[0];
  }

  const record: AnalysisCacheEntry = {
    queryKey,
    mode,
    query,
    cachedAt: new Date().toISOString(),
    product,
    creator,
  };

  await idbPut("analysis_history", record).catch(() => {});
  pushRecentAnalysis({
    mode,
    query,
    label: mode === "product" ? product?.name || query : creator?.handle || query,
  });

  return { record, fromCache: false };
}
