import { NextResponse } from "next/server";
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

function buildKalodataHeaders(
  apiKey: string,
  mode: KalodataHeaderMode = "access-key",
  customHeaderName = ""
): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (mode === "bearer") {
    headers["Authorization"] = `Bearer ${apiKey}`;
  } else if (mode === "x-api-key") {
    headers["X-API-Key"] = apiKey;
  } else if (mode === "custom" && customHeaderName.trim()) {
    headers[customHeaderName.trim()] = apiKey;
  } else {
    headers["Access-Key"] = apiKey;
  }
  return headers;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 10000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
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

    let targetUrl = "";
    let init: RequestInit = {};

    if (provider === "kalodata") {
      const baseOrigin = "https://www.kalodata.com/openapi/v1/tiktok";
      targetUrl =
        searchKind === "product_id"
          ? `${baseOrigin}/product/detail`
          : searchKind === "product_keyword"
            ? (body.kalodataProductEndpoint || "").trim() ||
              `${baseOrigin}/product/list`
            : `${baseOrigin}/creator/list`;

      const endDate = new Date().toISOString().slice(0, 10);
      const start = new Date();
      start.setDate(start.getDate() - 30);
      const startDate = start.toISOString().slice(0, 10);

      const payload =
        searchKind === "product_id"
          ? { country: "ID", productId: query, startDate, endDate }
          : searchKind === "product_keyword"
            ? {
                country: "ID",
                keyword: query,
                startDate,
                endDate,
                pageNo: 1,
                pageSize: 8,
              }
            : {
                country: "ID",
                keyword: query.replace(/^@/, ""),
                startDate,
                endDate,
                pageNo: 1,
                pageSize: 8,
              };

      init = {
        method: "POST",
        headers: buildKalodataHeaders(
          apiKey,
          body.kalodataHeaderMode,
          body.kalodataCustomHeaderName
        ),
        body: JSON.stringify(payload),
      };
    } else {
      const enc = encodeURIComponent(query);
      if (provider === "echotik") {
        targetUrl =
          searchKind === "product_id"
            ? `https://open.echotik.live/api/v1/products/${enc}`
            : searchKind === "product_keyword"
              ? `https://open.echotik.live/api/v1/products/search?q=${enc}&limit=8`
              : `https://open.echotik.live/api/v1/creators/search?q=${enc}&limit=8`;
      } else if (provider === "fastmoss") {
        targetUrl =
          searchKind === "product_id"
            ? `https://api.fastmoss.com/v1/product/detail?id=${enc}`
            : searchKind === "product_keyword"
              ? `https://api.fastmoss.com/v1/product/search?keyword=${enc}&limit=8`
              : `https://api.fastmoss.com/v1/creator/search?keyword=${enc}&limit=8`;
      } else {
        targetUrl = `https://api.apify.com/v2/users/me?token=${encodeURIComponent(apiKey)}`;
      }
      init = {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${apiKey}`,
          "X-API-Key": apiKey,
        },
      };
    }

    try {
      const res = await fetchWithTimeout(targetUrl, init);
      const rawText = await res.text();
      let raw: unknown = null;
      try {
        raw = JSON.parse(rawText);
      } catch {
        raw = null;
      }

      if (!res.ok) {
        const snippet = rawText.replace(/\s+/g, " ").trim().slice(0, 320);
        return NextResponse.json({
          ok: false,
          usedLocalFallback: true,
          httpStatus: res.status,
          endpoint: targetUrl,
          searchKind,
          message: `HTTP ${res.status} dari ${targetUrl} — Balasan asli: ${snippet || "(body kosong)"}`,
        });
      }

      if (raw && typeof raw === "object" && !Array.isArray(raw)) {
        const obj = raw as Record<string, unknown>;
        if (
          obj.success === false ||
          (typeof obj.code === "number" && obj.code !== 0 && obj.code !== 200)
        ) {
          const snippet = rawText.replace(/\s+/g, " ").trim().slice(0, 320);
          return NextResponse.json({
            ok: false,
            usedLocalFallback: true,
            httpStatus: res.status,
            endpoint: targetUrl,
            searchKind,
            message: `HTTP ${res.status} (API Error) dari ${targetUrl} — Balasan asli: ${snippet}`,
          });
        }
      }

      return NextResponse.json({
        ok: true,
        httpStatus: res.status,
        source: provider,
        searchKind,
        raw,
      });
    } catch (err) {
      const detail =
        err instanceof Error
          ? `${err.name}: ${err.message}${err.cause ? ` (${String(err.cause)})` : ""}`
          : String(err);
      return NextResponse.json({
        ok: false,
        usedLocalFallback: true,
        httpStatus: 0,
        endpoint: targetUrl,
        searchKind,
        message: `Network Error ke ${targetUrl} — ${detail}`,
      });
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { ok: false, message: `Server Error /api/tiktok-search: ${detail}` },
      { status: 500 }
    );
  }
}
