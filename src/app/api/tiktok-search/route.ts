import { NextResponse } from "next/server";
import type { TikTokDataProvider } from "@/types";

interface SearchRequestBody {
  mode: "product" | "creator";
  query: string;
  provider?: TikTokDataProvider;
}

function isTikTokProductId(q: string): boolean {
  return /^\d{10,22}$/.test(q.trim());
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 8000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Live API search route (/api/tiktok-search) for Analisa Mandiri.
 * Auto-detects long numeric TikTok Product IDs vs product title keyword searches,
 * and supports creator handle/name searches via the active provider in Settings.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as SearchRequestBody;
    const mode = body.mode || "product";
    const query = (body.query || "").trim();
    const provider = (body.provider || "kalodata") as TikTokDataProvider;
    const apiKey = (request.headers.get("x-tiktok-api-key") || "").trim();

    if (!query) {
      return NextResponse.json(
        { ok: false, errorCode: "EMPTY_QUERY", message: "Masukkan kata kunci, ID Produk, atau @username kreator." },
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

    // Build provider-specific live search URL
    let targetUrl = "";
    const enc = encodeURIComponent(query);
    if (provider === "kalodata") {
      targetUrl =
        searchKind === "product_id"
          ? `https://api.kalodata.com/v1/product/detail?product_id=${enc}`
          : searchKind === "product_keyword"
            ? `https://api.kalodata.com/v1/product/search?keyword=${enc}&limit=8`
            : `https://api.kalodata.com/v1/creator/search?keyword=${enc}&limit=8`;
    } else if (provider === "echotik") {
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

    try {
      const res = await fetchWithTimeout(targetUrl, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${apiKey}`,
          "x-api-key": apiKey,
        },
      });

      if (res.status === 401 || res.status === 403) {
        return NextResponse.json({
          ok: false,
          usedLocalFallback: true,
          searchKind,
          errorCode: "INVALID_API_KEY",
          message: `API Key ${provider.toUpperCase()} ditolak (HTTP ${res.status}). Periksa key di Settings.`,
        });
      }

      if (res.status === 429) {
        return NextResponse.json({
          ok: false,
          usedLocalFallback: true,
          searchKind,
          errorCode: "QUOTA_EXCEEDED",
          message: `Kuota API ${provider.toUpperCase()} habis (HTTP 429). Ganti penyedia cadangan di Settings.`,
        });
      }

      if (!res.ok) {
        return NextResponse.json({
          ok: false,
          usedLocalFallback: true,
          searchKind,
          errorCode: "UPSTREAM_ERROR",
          message: `Live Search ${provider.toUpperCase()} mengembalikan HTTP ${res.status}. Menampilkan hasil fuzzy search lokal/CSV.`,
        });
      }

      const raw = (await res.json().catch(() => null)) as
        | { data?: unknown; items?: unknown[]; list?: unknown[] }
        | null;

      return NextResponse.json({
        ok: true,
        source: provider,
        searchKind,
        raw,
      });
    } catch {
      return NextResponse.json({
        ok: false,
        usedLocalFallback: true,
        searchKind,
        errorCode: "NETWORK_ERROR",
        message: `Endpoint Live Search ${provider.toUpperCase()} tidak terjangkau. Menampilkan fuzzy search lokal/CSV.`,
      });
    }
  } catch {
    return NextResponse.json(
      { ok: false, errorCode: "SERVER_ERROR", message: "Gagal memproses pencarian." },
      { status: 500 }
    );
  }
}
