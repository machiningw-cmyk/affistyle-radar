import { NextResponse } from "next/server";
import type { KalodataHeaderMode, TikTokDataProvider } from "@/types";

interface SyncRequestBody {
  type?: "products" | "creators";
  provider?: TikTokDataProvider;
  kalodataProductEndpoint?: string;
  kalodataHeaderMode?: KalodataHeaderMode;
  kalodataCustomHeaderName?: string;
  testOnly?: boolean;
}

const DEFAULT_KALODATA_PRODUCT_URL =
  "https://www.kalodata.com/openapi/v1/tiktok/product/list";
const DEFAULT_KALODATA_CREATOR_URL =
  "https://www.kalodata.com/openapi/v1/tiktok/creator/list";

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

function getDateRange(daysBack: number): { startDate: string; endDate: string } {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - daysBack);
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  };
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

function formatRawError(status: number, bodyText: string, endpoint: string): string {
  const snippet = bodyText.replace(/\s+/g, " ").trim().slice(0, 320);
  return `HTTP ${status} dari ${endpoint} — Balasan server: ${snippet || "(body kosong)"}`;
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

    let targetUrl = "";
    let init: RequestInit = {};

    if (provider === "kalodata") {
      const customUrl = (body.kalodataProductEndpoint || "").trim();
      targetUrl =
        type === "creators"
          ? DEFAULT_KALODATA_CREATOR_URL
          : customUrl || DEFAULT_KALODATA_PRODUCT_URL;

      const { startDate, endDate } = getDateRange(type === "creators" ? 30 : 1);
      const payload =
        type === "creators"
          ? {
              country: "ID",
              startDate,
              endDate,
              pageNo: 1,
              pageSize: body.testOnly ? 1 : 20,
              sortBy: "revenue",
              sortOrder: "desc",
            }
          : {
              country: "ID",
              startDate,
              endDate,
              pageNo: 1,
              pageSize: body.testOnly ? 1 : 50,
              channel: "video",
              excludePreOrder: true,
              sortBy: "revenue",
              sortOrder: "desc",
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
    } else if (provider === "echotik") {
      targetUrl =
        type === "creators"
          ? "https://open.echotik.live/api/v1/creators/ranking?category=womens_fashion&range=30d&limit=20"
          : "https://open.echotik.live/api/v1/products/ranking?category=womens_fashion&range=1d&non_live=true&limit=50";
      init = {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${apiKey}`,
          "X-API-Key": apiKey,
        },
      };
    } else if (provider === "fastmoss") {
      targetUrl =
        type === "creators"
          ? "https://api.fastmoss.com/v1/creator/top?category=womenswear&days=30&limit=20"
          : "https://api.fastmoss.com/v1/product/top?category=womenswear&days=1&source=video&limit=50";
      init = {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${apiKey}`,
          "X-API-Key": apiKey,
        },
      };
    } else {
      targetUrl = `https://api.apify.com/v2/users/me?token=${encodeURIComponent(apiKey)}`;
      init = { method: "GET", headers: { Accept: "application/json" } };
    }

    try {
      const res = await fetchWithTimeout(targetUrl, init);
      const rawText = await res.text();
      let parsed: Record<string, unknown> | unknown[] | null = null;
      try {
        parsed = JSON.parse(rawText) as Record<string, unknown> | unknown[];
      } catch {
        parsed = null;
      }

      if (body.testOnly) {
        return NextResponse.json({
          ok: res.ok,
          httpStatus: res.status,
          endpoint: targetUrl,
          rawSnippet: rawText.slice(0, 600) || "(body kosong)",
          message: res.ok
            ? `HTTP ${res.status} OK dari ${targetUrl}`
            : formatRawError(res.status, rawText, targetUrl),
        });
      }

      if (!res.ok) {
        return NextResponse.json(
          {
            ok: false,
            httpStatus: res.status,
            endpoint: targetUrl,
            rawSnippet: rawText.slice(0, 500),
            message: formatRawError(res.status, rawText, targetUrl),
          },
          { status: res.status }
        );
      }

      // Check API-level error inside HTTP 200 JSON (common in Kalodata OpenAPI: { code != 0 / success: false })
      if (parsed && !Array.isArray(parsed)) {
        const apiSuccess = parsed.success;
        const apiCode = parsed.code;
        if (
          apiSuccess === false ||
          (typeof apiCode === "number" && apiCode !== 0 && apiCode !== 200) ||
          (typeof apiCode === "string" &&
            apiCode !== "0" &&
            apiCode !== "200" &&
            apiCode.toUpperCase() !== "OK")
        ) {
          return NextResponse.json(
            {
              ok: false,
              httpStatus: res.status,
              endpoint: targetUrl,
              rawSnippet: rawText.slice(0, 500),
              message: formatRawError(res.status, rawText, targetUrl),
            },
            { status: 400 }
          );
        }
      }

      const dataObj =
        parsed && !Array.isArray(parsed)
          ? (parsed.data as Record<string, unknown> | unknown[] | undefined)
          : undefined;

      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(dataObj)
          ? dataObj
          : dataObj &&
              typeof dataObj === "object" &&
              Array.isArray((dataObj as Record<string, unknown>).list)
            ? ((dataObj as Record<string, unknown>).list as unknown[])
            : parsed && !Array.isArray(parsed) && Array.isArray(parsed.list)
              ? (parsed.list as unknown[])
              : parsed && !Array.isArray(parsed) && Array.isArray(parsed.items)
                ? (parsed.items as unknown[])
                : [];

      if (list.length === 0) {
        return NextResponse.json({
          ok: false,
          httpStatus: res.status,
          endpoint: targetUrl,
          rawSnippet: rawText.slice(0, 500),
          message: `HTTP ${res.status} dari ${targetUrl}, tetapi array data kosong. Balasan asli: ${rawText.slice(0, 280)}`,
        });
      }

      return NextResponse.json({
        ok: true,
        httpStatus: res.status,
        source: provider,
        syncedAt: new Date().toISOString(),
        rawItems: list,
      });
    } catch (err) {
      const detail =
        err instanceof Error
          ? `${err.name}: ${err.message}${err.cause ? ` (${String(err.cause)})` : ""}`
          : String(err);
      return NextResponse.json(
        {
          ok: false,
          httpStatus: 0,
          endpoint: targetUrl,
          message: `Network Error ke ${targetUrl} — ${detail}`,
        },
        { status: 502 }
      );
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { ok: false, message: `Server Error /api/tiktok-sync: ${detail}` },
      { status: 500 }
    );
  }
}
