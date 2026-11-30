import { NextResponse } from "next/server";
import type { TikTokDataProvider } from "@/types";

interface SyncRequestBody {
  type?: "products" | "creators";
  provider?: TikTokDataProvider;
}

const PROVIDER_ENDPOINTS: Record<
  Exclude<TikTokDataProvider, "csv">,
  { name: string; productsUrl: string; creatorsUrl: string }
> = {
  kalodata: {
    name: "Kalodata",
    productsUrl: "https://api.kalodata.com/v1/product/rank?category=womenswear&period=1d&channel=video&exclude_preorder=true&limit=50",
    creatorsUrl: "https://api.kalodata.com/v1/creator/rank?category=womenswear&period=30d&sort=commission&limit=20",
  },
  echotik: {
    name: "EchoTik",
    productsUrl: "https://open.echotik.live/api/v1/products/ranking?category=womens_fashion&range=1d&non_live=true&limit=50",
    creatorsUrl: "https://open.echotik.live/api/v1/creators/ranking?category=womens_fashion&range=30d&limit=20",
  },
  fastmoss: {
    name: "FastMoss",
    productsUrl: "https://api.fastmoss.com/v1/product/top?category=womenswear&days=1&source=video&limit=50",
    creatorsUrl: "https://api.fastmoss.com/v1/creator/top?category=womenswear&days=30&limit=20",
  },
  apify: {
    name: "Apify",
    productsUrl: "https://api.apify.com/v2/users/me",
    creatorsUrl: "https://api.apify.com/v2/users/me",
  },
};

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
 * Server-side TikTok data connector (/api/tiktok-sync) to prevent browser CORS.
 * NEVER silently returns demo data when API key is missing, invalid, or quota exhausted.
 */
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

    const cfg = PROVIDER_ENDPOINTS[provider] || PROVIDER_ENDPOINTS.kalodata;

    if (!apiKey) {
      return NextResponse.json(
        {
          ok: false,
          errorCode: "MISSING_API_KEY",
          message: `API Key ${cfg.name} belum diisi di tab Settings. Isi API Key atau gunakan Upload CSV untuk menarik data asli TikTok.`,
        },
        { status: 400 }
      );
    }

    const targetUrl =
      provider === "apify"
        ? `${cfg.productsUrl}?token=${encodeURIComponent(apiKey)}`
        : type === "creators"
          ? cfg.creatorsUrl
          : cfg.productsUrl;

    try {
      const res = await fetchWithTimeout(targetUrl, {
        method: "GET",
        headers:
          provider === "apify"
            ? { Accept: "application/json" }
            : {
                Accept: "application/json",
                Authorization: `Bearer ${apiKey}`,
                "x-api-key": apiKey,
              },
      });

      if (res.status === 401 || res.status === 403) {
        return NextResponse.json(
          {
            ok: false,
            errorCode: "INVALID_API_KEY",
            message: `API Key ${cfg.name} ditolak (HTTP ${res.status}). Periksa kembali key Anda di tab Settings.`,
          },
          { status: 401 }
        );
      }

      if (res.status === 429) {
        return NextResponse.json(
          {
            ok: false,
            errorCode: "QUOTA_EXCEEDED",
            message: `Kuota API ${cfg.name} habis (HTTP 429). Ganti ke penyedia cadangan (EchoTik / FastMoss / Upload CSV) di tab Settings.`,
          },
          { status: 429 }
        );
      }

      if (!res.ok) {
        return NextResponse.json(
          {
            ok: false,
            errorCode: "UPSTREAM_ERROR",
            message: `Server ${cfg.name} mengembalikan HTTP ${res.status}. Pastikan paket API Anda mendukung akses endpoint ${type}, atau unggah file CSV dari ${cfg.name} di Settings.`,
          },
          { status: 502 }
        );
      }

      const raw = (await res.json().catch(() => null)) as
        | { data?: unknown[]; items?: unknown[]; list?: unknown[] }
        | unknown[]
        | null;

      const list = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.data)
          ? raw.data
          : Array.isArray(raw?.items)
            ? raw.items
            : Array.isArray(raw?.list)
              ? raw.list
              : [];

      if (list.length === 0) {
        return NextResponse.json(
          {
            ok: false,
            errorCode: "EMPTY_UPSTREAM",
            message: `Koneksi ke ${cfg.name} berhasil, tetapi tidak ada daftar ${type} yang dikembalikan. Coba gunakan Upload CSV ekspor ${cfg.name} di Settings.`,
          },
          { status: 200 }
        );
      }

      return NextResponse.json({
        ok: true,
        source: provider,
        syncedAt: new Date().toISOString(),
        rawItems: list,
      });
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === "AbortError";
      return NextResponse.json(
        {
          ok: false,
          errorCode: isTimeout ? "TIMEOUT" : "NETWORK_ERROR",
          message: isTimeout
            ? `Koneksi ke server ${cfg.name} timeout (>8 detik). Coba lagi atau pakai Upload CSV.`
            : `Tidak dapat menjangkau endpoint API ${cfg.name}. Pastikan API key & endpoint aktif, atau gunakan fitur Upload CSV di tab Settings.`,
        },
        { status: 502 }
      );
    }
  } catch {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "SERVER_ERROR",
        message: "Terjadi kesalahan internal saat menghubungi /api/tiktok-sync.",
      },
      { status: 500 }
    );
  }
}
