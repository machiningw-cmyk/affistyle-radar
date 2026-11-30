import { NextResponse } from "next/server";
import {
  callKalodataApi,
  extractKalodataList,
  KALODATA_ENDPOINTS,
} from "@/lib/kalodata";
import type { KalodataHeaderMode, TikTokDataProvider } from "@/types";

interface SyncRequestBody {
  type?: "products" | "creators" | "product_videos" | "creator_videos";
  provider?: TikTokDataProvider;
  kalodataProductEndpoint?: string;
  kalodataHeaderMode?: KalodataHeaderMode;
  kalodataCustomHeaderName?: string;
  categoryIds?: string[];
  productId?: string;
  creatorId?: string;
  isAiVideo?: 0 | 1;
  testOnly?: boolean;
}

function isPreOrderName(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.includes("pre-order") ||
    lower.includes("preorder") ||
    lower.includes("[po]") ||
    /\bpo\b/.test(lower)
  );
}

function toNumeric(val: unknown): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (typeof val === "string") {
    const cleaned = val.replace(/[^0-9.,-]/g, "").replace(/,/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

const FASHION_KEYWORDS = [
  "fashion",
  "pakaian",
  "busana",
  "hijab",
  "tas",
  "sepatu",
  "wanita",
  "gamis",
  "dress",
  "blouse",
  "rok",
  "kulot",
  "rajut",
  "kardigan",
  "cardigan",
  "sweater",
  "bolero",
  "baju",
  "celana",
  "kemeja",
  "abaya",
  "tunik",
  "outer",
  "blazer",
  "pashmina",
];

function isWomensFashionItem(item: Record<string, unknown>): boolean {
  const priCat = item.pri_category as Record<string, unknown> | undefined;
  const catName = String(
    priCat?.category_name || item.category_name || ""
  ).toLowerCase();
  const prodName = String(
    item.product_name || item.title || item.name || ""
  ).toLowerCase();
  const combined = `${catName} ${prodName}`;
  return FASHION_KEYWORDS.some((kw) => combined.includes(kw));
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as SyncRequestBody;
    const provider = (body.provider || "kalodata") as TikTokDataProvider;
    const type = body.type || "products";
    const apiKey = (request.headers.get("x-tiktok-api-key") || "").trim();

    if (provider === "csv") {
      return NextResponse.json(
        {
          ok: false,
          errorCode: "USE_LOCAL_CSV",
          message: "Provider CSV diproses langsung dari file CSV di perangkat Anda.",
        },
        { status: 400 }
      );
    }

    if (!apiKey) {
      return NextResponse.json(
        {
          ok: false,
          errorCode: "MISSING_API_KEY",
          message: `API Key ${provider.toUpperCase()} belum diisi di tab Settings.`,
        },
        { status: 400 }
      );
    }

    if (provider === "kalodata") {
      // 1. Product Winning Videos (30d + 7d)
      if (type === "product_videos" && body.productId) {
        const basePayload: Record<string, unknown> = {
          region: "ID",
          language: "id-ID",
          currency: "IDR",
          product_id: body.productId,
          page_size: 5,
          page_number: 1,
          sort_field: { field: "revenue", type: "DESC" },
          ...(body.isAiVideo !== undefined ? { is_ai_video: body.isAiVideo } : {}),
        };

        const [res30d, res7d] = await Promise.all([
          callKalodataApi({
            url: KALODATA_ENDPOINTS.VIDEO_RANK,
            method: "POST",
            apiKey,
            headerMode: body.kalodataHeaderMode,
            customHeaderName: body.kalodataCustomHeaderName,
            body: { ...basePayload, date_range: "last30Day" },
          }),
          callKalodataApi({
            url: KALODATA_ENDPOINTS.VIDEO_RANK,
            method: "POST",
            apiKey,
            headerMode: body.kalodataHeaderMode,
            customHeaderName: body.kalodataCustomHeaderName,
            body: {
              ...basePayload,
              date_range: "last7Day",
              publish_date_range: "<7",
            },
          }),
        ]);

        if (!res30d.ok && !res7d.ok) {
          return NextResponse.json(
            {
              ok: false,
              httpStatus: res30d.httpStatus,
              message: res30d.errorMessage || "Gagal mengambil video winning Kalodata.",
            },
            { status: res30d.httpStatus || 502 }
          );
        }

        return NextResponse.json({
          ok: true,
          source: "kalodata",
          videos30d: extractKalodataList(res30d.parsed),
          videos7d: extractKalodataList(res7d.parsed),
        });
      }

      // 2. Creator 5 Latest Top Videos (7d)
      if (type === "creator_videos" && body.creatorId) {
        const res = await callKalodataApi({
          url: KALODATA_ENDPOINTS.VIDEO_RANK,
          method: "POST",
          apiKey,
          headerMode: body.kalodataHeaderMode,
          customHeaderName: body.kalodataCustomHeaderName,
          body: {
            region: "ID",
            language: "id-ID",
            currency: "IDR",
            creator_id: body.creatorId,
            date_range: "last7Day",
            publish_date_range: "<7",
            sort_field: { field: "revenue", type: "DESC" },
            page_size: 5,
            page_number: 1,
          },
        });

        if (!res.ok) {
          return NextResponse.json(
            { ok: false, httpStatus: res.httpStatus, message: res.errorMessage },
            { status: res.httpStatus || 502 }
          );
        }

        return NextResponse.json({
          ok: true,
          source: "kalodata",
          videos7d: extractKalodataList(res.parsed),
        });
      }

      // 3. Top 50 Products or Top 20 Creators (minimal proven Kalodata OpenAPI body)
      const customProductUrl = (body.kalodataProductEndpoint || "").trim();
      const targetUrl =
        type === "creators"
          ? KALODATA_ENDPOINTS.CREATOR_RANK
          : customProductUrl || KALODATA_ENDPOINTS.PRODUCT_RANK;

      const payload: Record<string, unknown> =
        type === "creators"
          ? {
              region: "ID",
              language: "id-ID",
              currency: "IDR",
              date_range: "last30Day",
              sort_field: { field: "revenue", type: "DESC" },
              page_size: body.testOnly ? 5 : 20,
              page_number: 1,
            }
          : {
              region: "ID",
              language: "id-ID",
              currency: "IDR",
              date_range: "lastDay",
              sort_field: { field: "revenue", type: "DESC" },
              page_size: body.testOnly ? 5 : 50,
              page_number: 1,
            };

      const result = await callKalodataApi({
        url: targetUrl,
        method: "POST",
        apiKey,
        headerMode: body.kalodataHeaderMode,
        customHeaderName: body.kalodataCustomHeaderName,
        body: payload,
      });

      if (body.testOnly) {
        return NextResponse.json({
          ok: result.ok,
          httpStatus: result.httpStatus,
          endpoint: result.endpoint,
          rawSnippet: result.rawText.slice(0, 600) || "(body kosong)",
          message: result.ok
            ? `HTTP ${result.httpStatus} OK dari ${result.endpoint}`
            : result.errorMessage || `HTTP ${result.httpStatus} Error`,
        });
      }

      if (!result.ok) {
        return NextResponse.json(
          {
            ok: false,
            httpStatus: result.httpStatus,
            endpoint: result.endpoint,
            rawSnippet: result.rawText.slice(0, 500),
            message: result.errorMessage,
          },
          { status: result.httpStatus >= 400 ? result.httpStatus : 400 }
        );
      }

      let rawItems = extractKalodataList(result.parsed);
      let filteredPreOrderCount = 0;

      if (type === "products") {
        // Server-side filtering: remove Pre-Order & commission_rate <= 0
        const beforePo = rawItems.length;
        const validNonPo = rawItems.filter((item) => {
          const name = String(item.product_name || item.title || item.name || "");
          if (isPreOrderName(name)) return false;
          const comm = toNumeric(item.commission_rate ?? item.commission);
          if (item.commission_rate !== undefined && comm <= 0) return false;
          return true;
        });
        filteredPreOrderCount = beforePo - validNonPo.length;

        // Filter Women's Fashion when present (fallback to all valid non-PO if none matched)
        const fashionOnly = validNonPo.filter(isWomensFashionItem);
        rawItems = fashionOnly.length > 0 ? fashionOnly : validNonPo;

        // Sort by video_revenue DESC (non-LIVE yellow basket revenue)
        rawItems.sort((a, b) => {
          const va = toNumeric(a.video_revenue ?? a.revenue);
          const vb = toNumeric(b.video_revenue ?? b.revenue);
          return vb - va;
        });
      }

      if (rawItems.length === 0) {
        return NextResponse.json({
          ok: false,
          httpStatus: result.httpStatus,
          endpoint: result.endpoint,
          rawSnippet: result.rawText.slice(0, 500),
          message: `HTTP ${result.httpStatus} OK tetapi array data kosong. Balasan asli: ${result.rawText.slice(0, 260)}`,
        });
      }

      return NextResponse.json({
        ok: true,
        httpStatus: result.httpStatus,
        source: "kalodata",
        syncedAt: new Date().toISOString(),
        filteredPreOrderCount,
        rawItems,
      });
    }

    // Other backup providers (EchoTik, FastMoss, Apify)
    const urlMap: Record<string, string> = {
      echotik:
        type === "creators"
          ? "https://open.echotik.live/api/v1/creators/ranking?category=womens_fashion&range=30d&limit=20"
          : "https://open.echotik.live/api/v1/products/ranking?category=womens_fashion&range=1d&non_live=true&limit=50",
      fastmoss:
        type === "creators"
          ? "https://api.fastmoss.com/v1/creator/top?category=womenswear&days=30&limit=20"
          : "https://api.fastmoss.com/v1/product/top?category=womenswear&days=1&source=video&limit=50",
      apify: `https://api.apify.com/v2/users/me?token=${encodeURIComponent(apiKey)}`,
    };
    const targetUrl = urlMap[provider];
    const res = await fetch(targetUrl, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${apiKey}`,
        "X-API-Key": apiKey,
      },
    });
    const rawText = await res.text();
    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          httpStatus: res.status,
          message: `HTTP ${res.status} dari ${targetUrl} — ${rawText.slice(0, 280)}`,
        },
        { status: res.status }
      );
    }
    const parsed = JSON.parse(rawText) as Record<string, unknown> | unknown[];
    const rawItems = extractKalodataList(parsed);
    return NextResponse.json({
      ok: rawItems.length > 0,
      httpStatus: res.status,
      source: provider,
      syncedAt: new Date().toISOString(),
      rawItems,
      message:
        rawItems.length === 0
          ? `HTTP ${res.status} OK tetapi array data kosong: ${rawText.slice(0, 240)}`
          : undefined,
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { ok: false, message: `Server Error /api/tiktok-sync: ${detail}` },
      { status: 500 }
    );
  }
}
