import type { KalodataHeaderMode } from "@/types";

export const KALODATA_ENDPOINTS = {
  CREDIT_BALANCE: "https://www.kalodata.com/openapi/v1/credit/balance",
  PRODUCT_RANK: "https://www.kalodata.com/openapi/v1/tiktok/product/rank",
  PRODUCT_DETAIL: "https://www.kalodata.com/openapi/v1/tiktok/product/detail",
  VIDEO_RANK: "https://www.kalodata.com/openapi/v1/tiktok/video/rank",
  CREATOR_RANK: "https://www.kalodata.com/openapi/v1/tiktok/creator/rank",
  CREATOR_DETAIL: "https://www.kalodata.com/openapi/v1/tiktok/creator/detail",
} as const;

export function buildKalodataHeaders(
  apiKey: string,
  mode: KalodataHeaderMode = "secret-key",
  customHeaderName = "",
  method: "GET" | "POST" = "POST"
): Record<string, string> {
  const headers: Record<string, string> =
    method === "POST" ? { "Content-Type": "application/json" } : {};
  if (mode === "bearer") {
    headers["Authorization"] = `Bearer ${apiKey}`;
  } else if (mode === "x-api-key") {
    headers["X-API-Key"] = apiKey;
  } else if (mode === "access-key") {
    headers["Access-Key"] = apiKey;
  } else if (mode === "custom" && customHeaderName.trim()) {
    headers[customHeaderName.trim()] = apiKey;
  } else {
    headers["secret-key"] = apiKey;
  }
  return headers;
}

export interface KalodataCallResult {
  ok: boolean;
  httpStatus: number;
  endpoint: string;
  rawText: string;
  parsed: Record<string, unknown> | unknown[] | null;
  errorMessage?: string;
}

export async function callKalodataApi(params: {
  url: string;
  method: "GET" | "POST";
  apiKey: string;
  headerMode?: KalodataHeaderMode;
  customHeaderName?: string;
  body?: Record<string, unknown>;
  timeoutMs?: number;
}): Promise<KalodataCallResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? 10000);

  try {
    const res = await fetch(params.url, {
      method: params.method,
      headers: buildKalodataHeaders(
        params.apiKey,
        params.headerMode,
        params.customHeaderName,
        params.method
      ),
      ...(params.method === "POST" && params.body
        ? { body: JSON.stringify(params.body) }
        : {}),
      signal: controller.signal,
    });

    const rawText = await res.text();
    let parsed: Record<string, unknown> | unknown[] | null = null;
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown> | unknown[];
    } catch {
      parsed = null;
    }

    const snippet = rawText.replace(/\s+/g, " ").trim().slice(0, 320);

    if (!res.ok) {
      const apiMsg =
        parsed && !Array.isArray(parsed) && typeof parsed.message === "string"
          ? parsed.message
          : snippet || "(body kosong)";
      return {
        ok: false,
        httpStatus: res.status,
        endpoint: params.url,
        rawText,
        parsed,
        errorMessage: `HTTP ${res.status} — ${apiMsg}`,
      };
    }

    if (parsed && !Array.isArray(parsed)) {
      const success = parsed.success;
      const code = parsed.code;
      const hasApiError =
        success === false ||
        (typeof code === "number" && code !== 0 && code !== 200) ||
        (typeof code === "string" &&
          code !== "0" &&
          code !== "200" &&
          code.toUpperCase() !== "OK" &&
          code.toUpperCase() !== "SUCCESS");

      if (hasApiError) {
        const apiMsg =
          typeof parsed.message === "string"
            ? parsed.message
            : typeof parsed.msg === "string"
              ? parsed.msg
              : snippet;
        return {
          ok: false,
          httpStatus: res.status,
          endpoint: params.url,
          rawText,
          parsed,
          errorMessage: `HTTP ${res.status} (success: false) — ${apiMsg}`,
        };
      }
    }

    return {
      ok: true,
      httpStatus: res.status,
      endpoint: params.url,
      rawText,
      parsed,
    };
  } catch (err) {
    const detail =
      err instanceof Error
        ? `${err.name}: ${err.message}${err.cause ? ` (${String(err.cause)})` : ""}`
        : String(err);
    return {
      ok: false,
      httpStatus: 0,
      endpoint: params.url,
      rawText: "",
      parsed: null,
      errorMessage: `Network Error ke ${params.url} — ${detail}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

export function extractKalodataList(
  parsed: Record<string, unknown> | unknown[] | null
): Record<string, unknown>[] {
  if (!parsed) return [];
  if (Array.isArray(parsed)) return parsed as Record<string, unknown>[];
  const data = parsed.data;
  if (Array.isArray(data)) return data as Record<string, unknown>[];
  if (data && typeof data === "object") {
    const d = data as Record<string, unknown>;
    if (Array.isArray(d.list)) return d.list as Record<string, unknown>[];
    if (Array.isArray(d.records)) return d.records as Record<string, unknown>[];
    if (Array.isArray(d.items)) return d.items as Record<string, unknown>[];
  }
  if (Array.isArray(parsed.list)) return parsed.list as Record<string, unknown>[];
  if (Array.isArray(parsed.items)) return parsed.items as Record<string, unknown>[];
  return [];
}
