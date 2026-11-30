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
  SearchCreatorCandidate,
  SearchProductCandidate,
} from "@/types";

const MANUAL_AI_TAG_KEY = "affistyle_manual_ai_tags_v1";
const ANALYSIS_HISTORY_LIST_KEY = "affistyle_analysis_recent_v1";

function parseNumber(val: string | undefined, fallback: number): number {
  if (!val) return fallback;
  const cleaned = val
    .replace(/[^0-9.,-]/g, "")
    .replace(/\./g, "")
    .replace(",", ".");
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function getActiveTikTokKey(settings: ApiSettings): string {
  switch (settings.activeTikTokProvider) {
    case "kalodata":
      return settings.kalodataKey.trim();
    case "echotik":
      return settings.echotikKey.trim();
    case "fastmoss":
      return settings.fastmossKey.trim();
    case "apify":
      return settings.apifyKey.trim();
    default:
      return "";
  }
}

function mapKalodataVideoToWinning(
  row: Record<string, unknown>,
  idx: number,
  unitPrice: number
) {
  const videoId = String(row.video_id || row.id || `vid-${idx + 1}`);
  const rawHandle = String(
    row.belonged_creator_handle || row.creator_handle || row.handle || "@kreator"
  );
  const handle = rawHandle.startsWith("@") ? rawHandle : `@${rawHandle}`;
  const revenue = parseNumber(String(row.revenue || ""), 0);
  const soldCount =
    parseNumber(String(row.sales_volumn || row.sales || ""), 0) ||
    (unitPrice > 0 ? Math.max(1, Math.round(revenue / unitPrice)) : 0);
  const aiFlag = row.ai_video;
  const isAi =
    aiFlag === 1 || aiFlag === "1" || aiFlag === true || aiFlag === "true";

  return {
    id: videoId,
    creatorHandle: handle,
    creatorName: String(row.belonged_creator_name || handle),
    isAi,
    soldCount,
    gmvRp: revenue,
    hookSummary: String(
      row.video_title || row.title || "Video produk terlaris di TikTok Shop"
    ),
    postedDate: String(row.publish_date || row.create_time || "Terbaru"),
    tiktokVideoUrl: `https://www.tiktok.com/${handle}/video/${videoId}`,
  };
}

function mapRawRowToProduct(
  row: Record<string, unknown>,
  idx: number,
  baseMock: ProductItem[]
): ProductItem | null {
  const lowerMap: Record<string, string> = {};
  Object.entries(row).forEach(([k, v]) => {
    lowerMap[k.toLowerCase().trim()] = v == null ? "" : String(v);
  });

  const name =
    lowerMap["product_name"] ||
    lowerMap["product name"] ||
    lowerMap["nama produk"] ||
    lowerMap["product_title"] ||
    lowerMap["title"] ||
    lowerMap["name"] ||
    "";
  if (!name) return null;

  const tags = (
    lowerMap["tags"] ||
    lowerMap["tag"] ||
    lowerMap["status"] ||
    lowerMap["pre-order"] ||
    name
  ).toLowerCase();

  if (
    tags.includes("pre-order") ||
    tags.includes("preorder") ||
    tags.includes("[po]") ||
    /\bpo\b/.test(tags)
  ) {
    return null;
  }

  const template = baseMock[idx % baseMock.length];
  const price = parseNumber(
    lowerMap["unit_price"] || lowerMap["price"] || lowerMap["harga"],
    template.price
  );

  // Kalodata commission_rate can be decimal (0.15) or percent (15)
  const rawComm = parseNumber(
    lowerMap["commission_rate"] || lowerMap["commission"] || lowerMap["komisi"],
    template.commissionRate
  );
  const commRate = rawComm > 0 && rawComm <= 1 ? Math.round(rawComm * 100) : rawComm;

  // Notice exact Kalodata spelling: sales_volumn
  const sold1d = parseNumber(
    lowerMap["sales_volumn"] ||
      lowerMap["sales_volume"] ||
      lowerMap["sales"] ||
      lowerMap["sold"] ||
      lowerMap["terjual"] ||
      lowerMap["item_sold"],
    template.sold1d
  );

  const videoRev = parseNumber(lowerMap["video_revenue"], 0);
  const showcaseRev = parseNumber(lowerMap["showcase_revenue"], 0);
  const totalRev = parseNumber(
    lowerMap["revenue"] || lowerMap["gmv"],
    sold1d * price
  );
  const gmv1d = videoRev + showcaseRev > 0 ? videoRev + showcaseRev : totalRev;

  const productId =
    lowerMap["product_id"] ||
    lowerMap["product id"] ||
    lowerMap["id"] ||
    `173274729332229${String(1001 + idx)}`;

  const tiktokProductUrl =
    lowerMap["url"] ||
    lowerMap["product_url"] ||
    lowerMap["tiktok_url"] ||
    `https://www.tiktok.com/shop/pdp/${productId}`;

  const aiRatio = template.aiSalesShare / 100;
  const aiSold1d = Math.round(sold1d * aiRatio);

  return {
    ...template,
    id: productId,
    rank: idx + 1,
    name,
    shopName:
      lowerMap["seller_name"] ||
      lowerMap["shop_name"] ||
      lowerMap["shop"] ||
      lowerMap["toko"] ||
      template.shopName,
    tiktokProductUrl,
    price,
    commissionRate: commRate,
    commissionRp: Math.round((price * commRate) / 100),
    sold1d,
    gmv1d,
    aiSold1d,
    nonAiSold1d: Math.max(0, sold1d - aiSold1d),
    isPreOrder: false,
    isNonLiveOnly: true,
  };
}

function mapCsvToProducts(csv: CsvDataset): {
  items: ProductItem[];
  filteredPreOrderCount: number;
} {
  const baseMock = getMockTop50Products();
  let filteredPreOrderCount = 0;
  const mapped: ProductItem[] = [];

  csv.rows.forEach((row, idx) => {
    const item = mapRawRowToProduct(row, idx, baseMock);
    if (!item) {
      filteredPreOrderCount += 1;
      return;
    }
    item.rank = mapped.length + 1;
    mapped.push(item);
  });

  return { items: mapped.slice(0, 50), filteredPreOrderCount };
}

export async function loadProductsInitial(
  settings: ApiSettings
): Promise<{
  entry: DailyCacheEntry<ProductItem>;
  fromCache: boolean;
}> {
  const today = getTodayDateKey();
  const cacheKey = `products_${today}`;

  if (settings.dailyCacheEnabled) {
    try {
      const cached = await idbGet<DailyCacheEntry<ProductItem>>(
        "daily_cache",
        cacheKey
      );
      if (cached && cached.items.length > 0) {
        return { entry: cached, fromCache: true };
      }
    } catch {
      // ignore
    }
  }

  // If user uploaded CSV, load it automatically as real data
  const csv = await getSavedCsvDataset();
  if (csv && csv.rows.length > 0) {
    const { items, filteredPreOrderCount } = mapCsvToProducts(csv);
    if (items.length > 0) {
      const entry: DailyCacheEntry<ProductItem> = {
        cacheKey,
        date: today,
        source: "csv",
        syncedAt: csv.uploadedAt,
        filteredPreOrderCount,
        items,
      };
      await idbPut("daily_cache", entry).catch(() => {});
      return { entry, fromCache: false };
    }
  }

  // Explicitly labeled Demo Mode before user syncs real API/CSV
  return {
    entry: {
      cacheKey,
      date: today,
      source: "simulation",
      syncedAt: new Date().toISOString(),
      filteredPreOrderCount: 7,
      items: getMockTop50Products(),
    },
    fromCache: false,
  };
}

/**
 * Explicit manual Sync ("Sync Data Hari Ini") -> calls /api/tiktok-sync (or local CSV).
 * NEVER silently returns demo data when API fails; surfaces the real error message.
 */
export async function syncProductsLive(settings: ApiSettings): Promise<{
  ok: boolean;
  entry?: DailyCacheEntry<ProductItem>;
  errorMessage?: string;
  quotaUsedDelta: number;
}> {
  const today = getTodayDateKey();
  const cacheKey = `products_${today}`;

  if (settings.activeTikTokProvider === "csv") {
    const csv = await getSavedCsvDataset();
    if (!csv || csv.rows.length === 0) {
      return {
        ok: false,
        errorMessage:
          "File CSV belum diunggah. Buka tab Settings → Upload CSV Data TikTok terlebih dahulu.",
        quotaUsedDelta: 0,
      };
    }
    const { items, filteredPreOrderCount } = mapCsvToProducts(csv);
    if (items.length === 0) {
      return {
        ok: false,
        errorMessage:
          "CSV berhasil dibaca tetapi tidak ada produk non-Pre-Order yang cocok. Pastikan kolom nama produk tersedia.",
        quotaUsedDelta: 0,
      };
    }
    const entry: DailyCacheEntry<ProductItem> = {
      cacheKey,
      date: today,
      source: "csv",
      syncedAt: new Date().toISOString(),
      filteredPreOrderCount,
      items,
    };
    await idbPut("daily_cache", entry).catch(() => {});
    return { ok: true, entry, quotaUsedDelta: 0 };
  }

  const apiKey = getActiveTikTokKey(settings);
  const res = await fetch("/api/tiktok-sync", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(apiKey ? { "x-tiktok-api-key": apiKey } : {}),
    },
    body: JSON.stringify({
      type: "products",
      provider: settings.activeTikTokProvider,
      kalodataProductEndpoint: settings.kalodataProductEndpoint,
      kalodataHeaderMode: settings.kalodataHeaderMode,
      kalodataCustomHeaderName: settings.kalodataCustomHeaderName,
    }),
  });

  const data = (await res.json().catch(() => null)) as {
    ok?: boolean;
    source?: DataSourceType;
    syncedAt?: string;
    message?: string;
    rawItems?: Record<string, unknown>[];
  } | null;

  if (!data?.ok || !Array.isArray(data.rawItems)) {
    return {
      ok: false,
      errorMessage:
        data?.message ||
        `Gagal menarik data live dari ${settings.activeTikTokProvider.toUpperCase()}.`,
      quotaUsedDelta: 0,
    };
  }

  const baseMock = getMockTop50Products();
  const mapped: ProductItem[] = [];
  let filteredPreOrderCount = 0;
  data.rawItems.forEach((row, idx) => {
    const item = mapRawRowToProduct(row, idx, baseMock);
    if (!item) {
      filteredPreOrderCount += 1;
      return;
    }
    item.rank = mapped.length + 1;
    mapped.push(item);
  });

  if (settings.activeTikTokProvider === "kalodata") {
    incrementKalodataQuota(1);
  }

  const entry: DailyCacheEntry<ProductItem> = {
    cacheKey,
    date: today,
    source: data.source || settings.activeTikTokProvider,
    syncedAt: data.syncedAt || new Date().toISOString(),
    filteredPreOrderCount,
    items: mapped.slice(0, 50),
  };
  await idbPut("daily_cache", entry).catch(() => {});
  return {
    ok: true,
    entry,
    quotaUsedDelta: settings.activeTikTokProvider === "kalodata" ? 1 : 0,
  };
}

export async function loadCreatorsInitial(
  settings: ApiSettings
): Promise<{
  entry: DailyCacheEntry<CreatorProfile>;
  fromCache: boolean;
}> {
  const today = getTodayDateKey();
  const cacheKey = `creators_${today}`;

  if (settings.dailyCacheEnabled) {
    try {
      const cached = await idbGet<DailyCacheEntry<CreatorProfile>>(
        "daily_cache",
        cacheKey
      );
      if (cached && cached.items.length > 0) {
        return { entry: cached, fromCache: true };
      }
    } catch {
      // ignore
    }
  }

  return {
    entry: {
      cacheKey,
      date: today,
      source: "simulation",
      syncedAt: new Date().toISOString(),
      filteredPreOrderCount: 0,
      items: getMockTop20Creators(),
    },
    fromCache: false,
  };
}

export async function syncCreatorsLive(settings: ApiSettings): Promise<{
  ok: boolean;
  entry?: DailyCacheEntry<CreatorProfile>;
  errorMessage?: string;
  quotaUsedDelta: number;
}> {
  const today = getTodayDateKey();
  const cacheKey = `creators_${today}`;

  const apiKey = getActiveTikTokKey(settings);
  const res = await fetch("/api/tiktok-sync", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(apiKey ? { "x-tiktok-api-key": apiKey } : {}),
    },
    body: JSON.stringify({
      type: "creators",
      provider: settings.activeTikTokProvider,
      kalodataProductEndpoint: settings.kalodataProductEndpoint,
      kalodataHeaderMode: settings.kalodataHeaderMode,
      kalodataCustomHeaderName: settings.kalodataCustomHeaderName,
    }),
  });

  const data = (await res.json().catch(() => null)) as {
    ok?: boolean;
    source?: DataSourceType;
    syncedAt?: string;
    message?: string;
    rawItems?: Record<string, unknown>[];
  } | null;

  if (!data?.ok || !Array.isArray(data.rawItems)) {
    return {
      ok: false,
      errorMessage:
        data?.message ||
        `Gagal menarik data kreator live dari ${settings.activeTikTokProvider.toUpperCase()}.`,
      quotaUsedDelta: 0,
    };
  }

  const baseCreators = getMockTop20Creators();
  const mapped: CreatorProfile[] = data.rawItems.slice(0, 20).map((row, idx) => {
    const tpl = baseCreators[idx % baseCreators.length];
    const handleRaw = String(row.handle || row.username || tpl.handle);
    const handle = handleRaw.startsWith("@") ? handleRaw : `@${handleRaw}`;
    const gmv30d = parseNumber(String(row.gmv || row.gmv30d || ""), tpl.gmv30d);
    const avgCommissionRate = parseNumber(
      String(row.commission_rate || row.avg_commission || ""),
      tpl.avgCommissionRate
    );
    return {
      ...tpl,
      id: String(row.id || `live-creator-${idx + 1}`),
      rank: idx + 1,
      handle,
      displayName: String(row.name || row.nickname || tpl.displayName),
      tiktokProfileUrl: `https://www.tiktok.com/${handle}`,
      gmv30d,
      avgCommissionRate,
      estimatedCommission30d: Math.round((gmv30d * avgCommissionRate) / 100),
    };
  });

  mapped.sort((a, b) => b.estimatedCommission30d - a.estimatedCommission30d);
  mapped.forEach((c, i) => {
    c.rank = i + 1;
  });

  if (settings.activeTikTokProvider === "kalodata") {
    incrementKalodataQuota(1);
  }

  const entry: DailyCacheEntry<CreatorProfile> = {
    cacheKey,
    date: today,
    source: data.source || settings.activeTikTokProvider,
    syncedAt: data.syncedAt || new Date().toISOString(),
    filteredPreOrderCount: 0,
    items: mapped,
  };
  await idbPut("daily_cache", entry).catch(() => {});
  return {
    ok: true,
    entry,
    quotaUsedDelta: settings.activeTikTokProvider === "kalodata" ? 1 : 0,
  };
}

// --- Manual AI/Non-AI Tag Overrides ---
export function getManualAiTags(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(MANUAL_AI_TAG_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function setManualAiTag(
  creatorKey: string,
  isAi: boolean
): Record<string, boolean> {
  const current = getManualAiTags();
  const next = { ...current, [creatorKey]: isAi };
  if (typeof window !== "undefined") {
    window.localStorage.setItem(MANUAL_AI_TAG_KEY, JSON.stringify(next));
  }
  return next;
}

// --- Fuzzy scoring helper for local / CSV candidate search ---
function computeTokenScore(query: string, text: string): number {
  const q = query.toLowerCase().trim();
  const t = text.toLowerCase();
  if (!q) return 0;
  if (t === q) return 100;
  if (t.includes(q)) return 92;
  const tokens = q.split(/\s+/).filter((w) => w.length >= 2);
  if (tokens.length === 0) return 0;
  let hits = 0;
  tokens.forEach((tok) => {
    if (t.includes(tok)) hits += 1;
  });
  return Math.round((hits / tokens.length) * 85);
}

// --- Analisa Mandiri: Live Search + Fuzzy Candidates + 24h Cache ---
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
    (x) =>
      !(
        x.mode === item.mode &&
        x.query.toLowerCase() === item.query.toLowerCase()
      )
  );
  list.unshift(item);
  window.localStorage.setItem(
    ANALYSIS_HISTORY_LIST_KEY,
    JSON.stringify(list.slice(0, 8))
  );
}

export interface SearchAnalysisResponse {
  mode: "product" | "creator";
  searchKind: "product_id" | "product_keyword" | "creator_keyword";
  source: DataSourceType;
  fromCache: boolean;
  warningMessage?: string;
  exactRecord?: AnalysisCacheEntry;
  productCandidates?: SearchProductCandidate[];
  creatorCandidates?: SearchCreatorCandidate[];
  allLocalProducts?: ProductItem[];
  allLocalCreators?: CreatorProfile[];
}

export async function searchManualAnalysis(
  mode: "product" | "creator",
  rawQuery: string,
  settings: ApiSettings,
  forceRefresh = false
): Promise<SearchAnalysisResponse> {
  const query = rawQuery.trim();
  const queryKey = `${mode}:${query.toLowerCase()}`;
  const isNumericId = mode === "product" && /^\d{10,22}$/.test(query);
  const searchKind: SearchAnalysisResponse["searchKind"] =
    mode === "product"
      ? isNumericId
        ? "product_id"
        : "product_keyword"
      : "creator_keyword";

  // 1. Check 24h IndexedDB cache unless forceRefresh
  if (!forceRefresh) {
    try {
      const cached = await idbGet<AnalysisCacheEntry>(
        "analysis_history",
        queryKey
      );
      if (cached) {
        const ageMs = Date.now() - new Date(cached.cachedAt).getTime();
        if (ageMs < 24 * 60 * 60 * 1000) {
          return {
            mode,
            searchKind,
            source: getActiveTikTokKey(settings)
              ? settings.activeTikTokProvider
              : "simulation",
            fromCache: true,
            exactRecord: cached,
          };
        }
      }
    } catch {
      // ignore
    }
  }

  // 2. Call /api/tiktok-search server route (never CORS-blocked)
  const apiKey = getActiveTikTokKey(settings);
  let warningMessage: string | undefined;
  let source: DataSourceType = "simulation";
  let liveMappedProducts: ProductItem[] = [];
  let liveDetailProduct: ProductItem | null = null;

  try {
    const res = await fetch("/api/tiktok-search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { "x-tiktok-api-key": apiKey } : {}),
      },
      body: JSON.stringify({
        mode,
        query,
        provider: settings.activeTikTokProvider,
        kalodataProductEndpoint: settings.kalodataProductEndpoint,
        kalodataHeaderMode: settings.kalodataHeaderMode,
        kalodataCustomHeaderName: settings.kalodataCustomHeaderName,
      }),
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      source?: DataSourceType;
      message?: string;
      detail?: Record<string, unknown> | null;
      rawItems?: Record<string, unknown>[];
      videos30d?: Record<string, unknown>[];
      videos7d?: Record<string, unknown>[];
    } | null;

    if (data?.ok && data.source) {
      source = data.source;
      if (settings.activeTikTokProvider === "kalodata") {
        incrementKalodataQuota(1);
      }
      const baseMock = getMockTop50Products();
      if (mode === "product" && data.detail) {
        const mapped = mapRawRowToProduct(data.detail, 0, baseMock);
        if (mapped) {
          if (Array.isArray(data.videos30d) && data.videos30d.length > 0) {
            mapped.winningVideosAllTime = data.videos30d.map((v, i) =>
              mapKalodataVideoToWinning(v, i, mapped.price)
            );
          }
          if (Array.isArray(data.videos7d) && data.videos7d.length > 0) {
            mapped.winningVideos7d = data.videos7d.map((v, i) =>
              mapKalodataVideoToWinning(v, i, mapped.price)
            );
          }
          liveDetailProduct = mapped;
        }
      } else if (mode === "product" && Array.isArray(data.rawItems)) {
        liveMappedProducts = data.rawItems
          .map((row, idx) => mapRawRowToProduct(row, idx, baseMock))
          .filter((x): x is ProductItem => x !== null);
      }
    } else if (data?.message) {
      warningMessage = data.message;
    }
  } catch {
    warningMessage =
      "Gagal menghubungi /api/tiktok-search; menampilkan hasil fuzzy search lokal/CSV.";
  }

  if (liveDetailProduct) {
    const record: AnalysisCacheEntry = {
      queryKey,
      mode: "product",
      query,
      cachedAt: new Date().toISOString(),
      product: liveDetailProduct,
    };
    await idbPut("analysis_history", record).catch(() => {});
    pushRecentAnalysis({
      mode: "product",
      query,
      label: liveDetailProduct.name,
    });
    return {
      mode,
      searchKind,
      source,
      fromCache: false,
      exactRecord: record,
    };
  }

  if (liveMappedProducts.length > 0) {
    const productCandidates: SearchProductCandidate[] = liveMappedProducts.map(
      (p) => ({
        id: p.id,
        name: p.name,
        shopName: p.shopName,
        price: p.price,
        commissionRate: p.commissionRate,
        sold1d: p.sold1d,
        tiktokProductUrl: p.tiktokProductUrl,
        matchScore: Math.max(75, computeTokenScore(query, p.name)),
      })
    );
    return {
      mode,
      searchKind,
      source,
      fromCache: false,
      productCandidates,
      allLocalProducts: liveMappedProducts,
    };
  }

  // 3. Build pool from uploaded CSV (if any) + local catalog for fuzzy candidate matching
  const csv = await getSavedCsvDataset();
  const csvProducts = csv ? mapCsvToProducts(csv).items : [];
  if (csvProducts.length > 0 && source === "simulation") {
    source = "csv";
  }
  const productPool = [...csvProducts, ...getMockTop50Products()];
  const creatorPool = getMockTop20Creators();

  if (mode === "product") {
    // Exact Product ID match
    const exactIdMatch = productPool.find(
      (p) => p.id.toLowerCase() === query.toLowerCase()
    );
    if (exactIdMatch) {
      const record: AnalysisCacheEntry = {
        queryKey,
        mode: "product",
        query,
        cachedAt: new Date().toISOString(),
        product: exactIdMatch,
      };
      await idbPut("analysis_history", record).catch(() => {});
      pushRecentAnalysis({ mode: "product", query, label: exactIdMatch.name });
      return {
        mode,
        searchKind,
        source,
        fromCache: false,
        warningMessage,
        exactRecord: record,
      };
    }

    // Score all products by title, shop, category, or partial ID
    const scored = productPool
      .map((p) => {
        const score = Math.max(
          computeTokenScore(query, p.name),
          computeTokenScore(query, `${p.name} ${p.shopName} ${p.subCategory}`),
          p.id.includes(query) ? 95 : 0
        );
        return { product: p, score };
      })
      .filter((x) => x.score >= 20)
      .sort((a, b) => b.score - a.score);

    // If single 100% exact title match -> open directly
    if (scored.length === 1 || (scored[0] && scored[0].score >= 98)) {
      const target = scored[0].product;
      const record: AnalysisCacheEntry = {
        queryKey,
        mode: "product",
        query,
        cachedAt: new Date().toISOString(),
        product: target,
      };
      await idbPut("analysis_history", record).catch(() => {});
      pushRecentAnalysis({ mode: "product", query, label: target.name });
      return {
        mode,
        searchKind,
        source,
        fromCache: false,
        warningMessage,
        exactRecord: record,
      };
    }

    // Return closest candidates so user can tap the exact match
    const candidateSource =
      scored.length > 0
        ? scored.slice(0, 6)
        : productPool.slice(0, 5).map((p) => ({ product: p, score: 15 }));

    const productCandidates: SearchProductCandidate[] = candidateSource.map(
      ({ product: p, score }) => ({
        id: p.id,
        name: p.name,
        shopName: p.shopName,
        price: p.price,
        commissionRate: p.commissionRate,
        sold1d: p.sold1d,
        tiktokProductUrl: p.tiktokProductUrl,
        matchScore: score,
      })
    );

    return {
      mode,
      searchKind,
      source,
      fromCache: false,
      warningMessage:
        scored.length === 0
          ? `${warningMessage ? `${warningMessage} ` : ""}Tidak ada kecocokan 100% untuk "${query}". Pilih kandidat produk paling mendekati di bawah.`
          : warningMessage,
      productCandidates,
      allLocalProducts: productPool,
    };
  }

  // Creator mode
  const exactCreator = creatorPool.find(
    (c) =>
      c.handle.toLowerCase() === query.toLowerCase() ||
      c.handle.toLowerCase() === `@${query.toLowerCase()}`
  );
  if (exactCreator) {
    const record: AnalysisCacheEntry = {
      queryKey,
      mode: "creator",
      query,
      cachedAt: new Date().toISOString(),
      creator: exactCreator,
    };
    await idbPut("analysis_history", record).catch(() => {});
    pushRecentAnalysis({ mode: "creator", query, label: exactCreator.handle });
    return {
      mode,
      searchKind,
      source,
      fromCache: false,
      warningMessage,
      exactRecord: record,
    };
  }

  const scoredCreators = creatorPool
    .map((c) => ({
      creator: c,
      score: computeTokenScore(
        query.replace(/^@/, ""),
        `${c.handle} ${c.displayName} ${c.niche}`
      ),
    }))
    .filter((x) => x.score >= 20)
    .sort((a, b) => b.score - a.score);

  const creatorSource =
    scoredCreators.length > 0
      ? scoredCreators.slice(0, 6)
      : creatorPool.slice(0, 5).map((c) => ({ creator: c, score: 15 }));

  const creatorCandidates: SearchCreatorCandidate[] = creatorSource.map(
    ({ creator: c, score }) => ({
      id: c.id,
      handle: c.handle,
      displayName: c.displayName,
      niche: c.niche,
      followers: c.followers,
      estimatedCommission30d: c.estimatedCommission30d,
      tiktokProfileUrl: c.tiktokProfileUrl,
      matchScore: score,
    })
  );

  return {
    mode,
    searchKind,
    source,
    fromCache: false,
    warningMessage:
      scoredCreators.length === 0
        ? `${warningMessage ? `${warningMessage} ` : ""}Tidak ada kecocokan 100% untuk "${query}". Pilih kandidat kreator paling mendekati di bawah.`
        : warningMessage,
    creatorCandidates,
    allLocalCreators: creatorPool,
  };
}

export async function saveSelectedAnalysis(
  mode: "product" | "creator",
  query: string,
  payload: { product?: ProductItem; creator?: CreatorProfile }
): Promise<AnalysisCacheEntry> {
  const queryKey = `${mode}:${query.toLowerCase().trim()}`;
  const record: AnalysisCacheEntry = {
    queryKey,
    mode,
    query,
    cachedAt: new Date().toISOString(),
    ...payload,
  };
  await idbPut("analysis_history", record).catch(() => {});
  pushRecentAnalysis({
    mode,
    query,
    label:
      mode === "product"
        ? payload.product?.name || query
        : payload.creator?.handle || query,
  });
  return record;
}
