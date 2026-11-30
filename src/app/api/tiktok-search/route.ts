import { NextResponse } from "next/server";
import {
  callKalodataApi,
  extractKalodataList,
  KALODATA_ENDPOINTS,
} from "@/lib/kalodata";
import type { KalodataHeaderMode, TikTokDataProvider } from "@/types";

interface SearchRequestBody {
  mode: "product" | "creator";
  query: string;
  provider?: TikTokDataProvider;
  kalodataProductEndpoint?: string;
  kalodataHeaderMode?: KalodataHeaderMode;
  kalodataCustomHeaderName?: string;
}

function isTikTokProductId(q: string): boolean {
  return /^\d{10,22}$/.test(q.trim());
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as SearchRequestBody;
    const mode = body.mode || "product";
    const query = (body.query || "").trim();
    const provider = (body.provider || "kalodata") as TikTokDataProvider;
    const apiKey = (request.headers.get("x-tiktok-api-key") || "").trim();

    if (!query) {
      return NextResponse.json(
        {
          ok: false,
          errorCode: "EMPTY_QUERY",
          message: "Masukkan kata kunci, ID Produk, atau @username kreator.",
        },
        { status: 400 }
      );
    }

    const searchKind =
      mode === "product"
        ? isTikTokProductId(query)
          ? "product_id"
          : "product_keyword"
        : "creator_keyword";

    if (provider === "csv" || !apiKey) {
      return NextResponse.json({
        ok: false,
        usedLocalFallback: true,
        searchKind,
        errorCode: "NO_LIVE_KEY",
        message:
          provider === "csv"
            ? "Mode Upload CSV aktif — pencarian memakai data CSV / lokal di perangkat."
            : `API Key ${provider.toUpperCase()} belum diisi di Settings — pencarian memakai data lokal/CSV (bukan Live API).`,
      });
    }

    if (provider === "kalodata") {
      if (searchKind === "product_id") {
        // Exact Product ID -> product/detail + winning videos (30d & 7d)
        const [detailRes, vid30Res, vid7Res] = await Promise.all([
          callKalodataApi({
            url: KALODATA_ENDPOINTS.PRODUCT_DETAIL,
            method: "POST",
            apiKey,
            headerMode: body.kalodataHeaderMode,
            customHeaderName: body.kalodataCustomHeaderName,
            body: {
              region: "ID",
              language: "id-ID",
              currency: "IDR",
              product_id: query,
              date_range: "last30Day",
            },
          }),
          callKalodataApi({
            url: KALODATA_ENDPOINTS.VIDEO_RANK,
            method: "POST",
            apiKey,
            headerMode: body.kalodataHeaderMode,
            customHeaderName: body.kalodataCustomHeaderName,
            body: {
              region: "ID",
              language: "id-ID",
              currency: "IDR",
              product_id: query,
              date_range: "last30Day",
              sort_field: { field: "revenue", type: "DESC" },
              page_size: 5,
              page_number: 1,
            },
          }),
          callKalodataApi({
            url: KALODATA_ENDPOINTS.VIDEO_RANK,
            method: "POST",
            apiKey,
            headerMode: body.kalodataHeaderMode,
            customHeaderName: body.kalodataCustomHeaderName,
            body: {
              region: "ID",
              language: "id-ID",
              currency: "IDR",
              product_id: query,
              date_range: "last7Day",
              publish_date_range: "<7",
              sort_field: { field: "revenue", type: "DESC" },
              page_size: 5,
              page_number: 1,
            },
          }),
        ]);

        if (!detailRes.ok) {
          return NextResponse.json({
            ok: false,
            usedLocalFallback: true,
            httpStatus: detailRes.httpStatus,
            endpoint: detailRes.endpoint,
            searchKind,
            message: detailRes.errorMessage,
          });
        }

        const detailObj =
          detailRes.parsed && !Array.isArray(detailRes.parsed)
            ? (detailRes.parsed.data as Record<string, unknown> | undefined) ||
              detailRes.parsed
            : null;

        return NextResponse.json({
          ok: true,
          httpStatus: detailRes.httpStatus,
          source: "kalodata",
          searchKind,
          detail: detailObj,
          videos30d: extractKalodataList(vid30Res.parsed),
          videos7d: extractKalodataList(vid7Res.parsed),
        });
      }

      if (searchKind === "product_keyword") {
        // Keyword search -> product/rank with keyword & date_range: last30Day
        const targetUrl =
          (body.kalodataProductEndpoint || "").trim() ||
          KALODATA_ENDPOINTS.PRODUCT_RANK;
        const res = await callKalodataApi({
          url: targetUrl,
          method: "POST",
          apiKey,
          headerMode: body.kalodataHeaderMode,
          customHeaderName: body.kalodataCustomHeaderName,
          body: {
            region: "ID",
            language: "id-ID",
            currency: "IDR",
            date_range: "last30Day",
            keyword: query,
            sort_field: { field: "video_revenue", type: "DESC" },
            page_size: 8,
            page_number: 1,
            need_image: 1,
            need_extra: true,
          },
        });

        if (!res.ok) {
          return NextResponse.json({
            ok: false,
            usedLocalFallback: true,
            httpStatus: res.httpStatus,
            endpoint: res.endpoint,
            searchKind,
            message: res.errorMessage,
          });
        }

        return NextResponse.json({
          ok: true,
          httpStatus: res.httpStatus,
          source: "kalodata",
          searchKind,
          rawItems: extractKalodataList(res.parsed),
        });
      }

      // Creator search -> creator/rank with keyword (and optional creator/detail + 7d videos)
      const cleanHandle = query.replace(/^@/, "");
      const res = await callKalodataApi({
        url: KALODATA_ENDPOINTS.CREATOR_RANK,
        method: "POST",
        apiKey,
        headerMode: body.kalodataHeaderMode,
        customHeaderName: body.kalodataCustomHeaderName,
        body: {
          region: "ID",
          language: "id-ID",
          currency: "IDR",
          date_range: "last30Day",
          keyword: cleanHandle,
          sort_field: { field: "revenue", type: "DESC" },
          page_size: 8,
          page_number: 1,
        },
      });

      if (!res.ok) {
        return NextResponse.json({
          ok: false,
          usedLocalFallback: true,
          httpStatus: res.httpStatus,
          endpoint: res.endpoint,
          searchKind,
          message: res.errorMessage,
        });
      }

      const creatorItems = extractKalodataList(res.parsed);
      let videos7d: Record<string, unknown>[] = [];
      const firstCreatorId = creatorItems[0]?.creator_id || creatorItems[0]?.id;
      if (firstCreatorId) {
        const vidRes = await callKalodataApi({
          url: KALODATA_ENDPOINTS.VIDEO_RANK,
          method: "POST",
          apiKey,
          headerMode: body.kalodataHeaderMode,
          customHeaderName: body.kalodataCustomHeaderName,
          body: {
            region: "ID",
            language: "id-ID",
            currency: "IDR",
            creator_id: String(firstCreatorId),
            date_range: "last7Day",
            publish_date_range: "<7",
            sort_field: { field: "revenue", type: "DESC" },
            page_size: 5,
            page_number: 1,
          },
        });
        videos7d = extractKalodataList(vidRes.parsed);
      }

      return NextResponse.json({
        ok: true,
        httpStatus: res.httpStatus,
        source: "kalodata",
        searchKind,
        rawItems: creatorItems,
        videos7d,
      });
    }

    // Backup providers (EchoTik / FastMoss / Apify)
    const enc = encodeURIComponent(query);
    const targetUrl =
      provider === "echotik"
        ? searchKind === "product_id"
          ? `https://open.echotik.live/api/v1/products/${enc}`
          : searchKind === "product_keyword"
            ? `https://open.echotik.live/api/v1/products/search?q=${enc}&limit=8`
            : `https://open.echotik.live/api/v1/creators/search?q=${enc}&limit=8`
        : searchKind === "product_id"
          ? `https://api.fastmoss.com/v1/product/detail?id=${enc}`
          : searchKind === "product_keyword"
            ? `https://api.fastmoss.com/v1/product/search?keyword=${enc}&limit=8`
            : `https://api.fastmoss.com/v1/creator/search?keyword=${enc}&limit=8`;

    const res = await fetch(targetUrl, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${apiKey}`,
        "X-API-Key": apiKey,
      },
    });
    const rawText = await res.text();
    if (!res.ok) {
      return NextResponse.json({
        ok: false,
        usedLocalFallback: true,
        httpStatus: res.status,
        searchKind,
        message: `HTTP ${res.status} dari ${targetUrl} — ${rawText.slice(0, 280)}`,
      });
    }
    const parsed = JSON.parse(rawText) as Record<string, unknown> | unknown[];
    return NextResponse.json({
      ok: true,
      httpStatus: res.status,
      source: provider,
      searchKind,
      rawItems: extractKalodataList(parsed),
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { ok: false, message: `Server Error /api/tiktok-search: ${detail}` },
      { status: 500 }
    );
  }
}
