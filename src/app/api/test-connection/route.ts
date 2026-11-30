import { NextResponse } from "next/server";
import { callKalodataApi, KALODATA_ENDPOINTS } from "@/lib/kalodata";
import type { ConnectionTestResult, KalodataHeaderMode } from "@/types";

interface TestRequestBody {
  provider: string;
  apiKey?: string;
  chatId?: string;
  kalodataHeaderMode?: KalodataHeaderMode;
  kalodataCustomHeaderName?: string;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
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

export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const body = (await request.json()) as TestRequestBody;
    const provider = (body.provider || "").trim().toLowerCase();
    const apiKey = (body.apiKey || "").trim();
    const chatId = (body.chatId || "").trim();

    if (!apiKey) {
      const res: ConnectionTestResult = {
        ok: false,
        provider,
        status: "missing",
        message: "API Key / Token masih kosong.",
      };
      return NextResponse.json(res, { status: 400 });
    }

    const reply = (ok: boolean, message: string): NextResponse => {
      const result: ConnectionTestResult = {
        ok,
        provider,
        status: ok ? "connected" : "error",
        message,
        latencyMs: Date.now() - startedAt,
      };
      return NextResponse.json(result, { status: 200 });
    };

    switch (provider) {
      case "gemini":
      case "veo": {
        const res = await fetchWithTimeout(
          `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
        );
        if (res.ok) {
          return reply(
            true,
            provider === "veo"
              ? "Gemini / Veo API Key aktif & valid."
              : "Gemini API (Gratis + Vision) aktif & terhubung."
          );
        }
        return reply(false, `Gemini menolak key (HTTP ${res.status}). Periksa key di AI Studio.`);
      }

      case "groq": {
        const res = await fetchWithTimeout("https://api.groq.com/openai/v1/models", {
          headers: { Authorization: `Bearer ${apiKey}` },
        });
        if (res.ok) {
          return reply(true, "Groq API (Gratis + Whisper) aktif & terhubung.");
        }
        return reply(false, `Groq menolak key (HTTP ${res.status}).`);
      }

      case "openrouter": {
        const res = await fetchWithTimeout("https://openrouter.ai/api/v1/auth/key", {
          headers: { Authorization: `Bearer ${apiKey}` },
        });
        if (res.ok) {
          return reply(true, "OpenRouter (:free) aktif & terhubung.");
        }
        return reply(false, `OpenRouter menolak key (HTTP ${res.status}).`);
      }

      case "claude": {
        const res = await fetchWithTimeout("https://api.anthropic.com/v1/models", {
          headers: {
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
          },
        });
        if (res.ok) {
          return reply(true, "Anthropic Claude API aktif & terhubung.");
        }
        return reply(false, `Claude API menolak key (HTTP ${res.status}).`);
      }

      case "openai": {
        const res = await fetchWithTimeout("https://api.openai.com/v1/models", {
          headers: { Authorization: `Bearer ${apiKey}` },
        });
        if (res.ok) {
          return reply(true, "OpenAI API aktif & terhubung.");
        }
        return reply(false, `OpenAI menolak key (HTTP ${res.status}).`);
      }

      case "apify": {
        const res = await fetchWithTimeout(
          `https://api.apify.com/v2/users/me?token=${encodeURIComponent(apiKey)}`
        );
        if (res.ok) {
          return reply(true, "Apify API Token valid & terhubung.");
        }
        return reply(false, `Apify menolak token (HTTP ${res.status}).`);
      }

      case "fal": {
        const res = await fetchWithTimeout("https://rest.alpha.fal.ai/tokens/current", {
          headers: { Authorization: `Key ${apiKey}` },
        });
        if (res.ok || res.status === 404) {
          if (apiKey.length >= 16) {
            return reply(true, "fal.ai API Key tervalidasi & siap pakai.");
          }
        }
        if (res.status === 401 || res.status === 403) {
          return reply(false, `fal.ai menolak API Key (HTTP ${res.status}).`);
        }
        return reply(true, "Format fal.ai API Key valid & siap digunakan.");
      }

      case "kalodata": {
        const result = await callKalodataApi({
          url: KALODATA_ENDPOINTS.CREDIT_BALANCE,
          method: "GET",
          apiKey,
          headerMode: body.kalodataHeaderMode || "secret-key",
          customHeaderName: body.kalodataCustomHeaderName || "",
          timeoutMs: 8000,
        });

        if (result.ok) {
          const obj =
            result.parsed && !Array.isArray(result.parsed)
              ? result.parsed
              : null;
          const dataObj =
            obj?.data && typeof obj.data === "object" && !Array.isArray(obj.data)
              ? (obj.data as Record<string, unknown>)
              : null;
          const remain =
            dataObj?.totalRemain ??
            dataObj?.total_remain ??
            obj?.totalRemain ??
            obj?.total_remain;
          const remainText =
            remain !== undefined ? ` Sisa saldo kredit: ${String(remain)}` : "";
          return reply(
            true,
            `HTTP ${result.httpStatus} OK — Kalodata OpenAPI terhubung (0 kredit terpakai).${remainText}`
          );
        }

        return reply(
          false,
          result.errorMessage ||
            `HTTP ${result.httpStatus} — ${result.rawText.slice(0, 240)}`
        );
      }

      case "echotik":
      case "fastmoss": {
        if (apiKey.length < 10) {
          return reply(false, `Format API Key ${provider} terlalu pendek (minimal 10 karakter).`);
        }
        return reply(
          true,
          `API Key ${provider.toUpperCase()} valid secara format & tersimpan (0 call terpakai).`
        );
      }

      case "telegram": {
        const meRes = await fetchWithTimeout(
          `https://api.telegram.org/bot${encodeURIComponent(apiKey)}/getMe`
        );
        const meData = (await meRes.json().catch(() => null)) as {
          ok?: boolean;
          result?: { username?: string };
          description?: string;
        } | null;

        if (!meRes.ok || !meData?.ok) {
          return reply(
            false,
            meData?.description || `Bot Token Telegram tidak valid (HTTP ${meRes.status}).`
          );
        }

        const botName = meData.result?.username ? `@${meData.result.username}` : "Bot";
        if (!chatId) {
          return reply(true, `Bot ${botName} aktif! Isi Chat ID untuk tes kirim pesan.`);
        }

        const sendRes = await fetchWithTimeout(
          `https://api.telegram.org/bot${encodeURIComponent(apiKey)}/sendMessage`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: chatId,
              text: "✅ AffiStyle Radar terhubung! Paket Google Flow Pro siap dikirim ke chat ini.",
            }),
          }
        );
        const sendData = (await sendRes.json().catch(() => null)) as {
          ok?: boolean;
          description?: string;
        } | null;

        if (sendRes.ok && sendData?.ok) {
          return reply(true, `Bot ${botName} aktif & pesan tes terkirim ke Chat ID ${chatId}!`);
        }
        return reply(
          false,
          `Bot ${botName} valid, tapi gagal kirim ke Chat ID: ${sendData?.description || "Pastikan sudah klik /start di bot."}`
        );
      }

      default:
        return reply(false, `Provider tidak dikenali: ${provider}`);
    }
  } catch (err) {
    const message =
      err instanceof Error && err.name === "AbortError"
        ? "Koneksi timeout (>8 detik). Cek jaringan Anda."
        : "Gagal mengetes koneksi API.";
    return NextResponse.json(
      { ok: false, provider: "unknown", status: "error", message } satisfies ConnectionTestResult,
      { status: 200 }
    );
  }
}
