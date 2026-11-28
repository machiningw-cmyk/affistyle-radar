import { NextResponse } from "next/server";
import type {
  AiProvider,
  ProductVisualSpecs,
  SceneMode,
  StudioScriptResult,
} from "@/types";

interface ScriptRequestBody {
  productName: string;
  specs: ProductVisualSpecs;
  competitorInput: string;
  hookOverride?: string;
  forcedMode?: SceneMode;
  autoFallback?: boolean;
  fallbackOrder?: AiProvider[];
}

function extractHookSentence(input: string, fallbackHook?: string): string {
  if (fallbackHook && fallbackHook.trim().length > 6) {
    return fallbackHook.trim();
  }
  const clean = input.replace(/\s+/g, " ").trim();
  if (!clean) {
    return "Jujur nyesel baru tahu baju seratus ribuan tapi jatuhnya semewah ini!";
  }
  const match = clean.match(/^[^.!?\n]+[.!?]?/);
  const first = (match?.[0] || clean).trim();
  return first.length > 115 ? `${first.slice(0, 112)}...` : first;
}

function detectSceneModeLocal(input: string): { mode: SceneMode; reason: string } {
  const lower = input.toLowerCase();
  if (
    lower.includes("pegang") ||
    lower.includes("gantungan") ||
    lower.includes("hanger") ||
    lower.includes("lipat") ||
    lower.includes("jahitan") ||
    lower.includes("tekstur kain")
  ) {
    return {
      mode: "B",
      reason:
        "Referensi menonjolkan detail kain/jahitan atau baju dipegang langsung -> Mode B (Avatar Pegang Baju).",
    };
  }
  if (
    lower.includes("close up") ||
    lower.includes("close-up") ||
    lower.includes("zoom") ||
    lower.includes("kombinasi") ||
    lower.includes("detail")
  ) {
    return {
      mode: "C",
      reason:
        "Referensi memadukan penjelasan presenter dengan sorotan detail produk -> Mode C (Kombinasi Monolog + Close-Up).",
    };
  }
  return {
    mode: "A",
    reason:
      "Referensi berfokus pada tampilan jatuh baju saat dipakai -> Mode A (Avatar Try-On + Monolog Penjelasan).",
  };
}

function buildMotionPromptEn(
  mode: SceneMode,
  productName: string,
  specs: ProductVisualSpecs
): string {
  const garmentDesc = `${productName}, color: ${specs.color}, pattern: ${specs.pattern}, fabric: ${specs.fabric}, cut: ${specs.cuttingDetails}`;
  const modeAction =
    mode === "A"
      ? "The Indonesian female fashion model wears the exact garment naturally, speaks warmly to camera with subtle natural hand gestures, turns slightly left and right to show the real fabric drape and silhouette."
      : mode === "B"
        ? "The Indonesian female fashion presenter holds the exact garment neatly on a wooden hanger / folded in front of her chest toward the camera, gently showing the fabric texture and neat stitching while speaking convincingly."
        : "The Indonesian female fashion model presents the exact garment with natural monologue, then smoothly brings the fabric slightly closer for a crisp detail highlight of the cutting and texture.";

  return `Vertical 9:16 photorealistic TikTok Shop affiliate fashion video. Keep the model face, identity, and exact clothing 100% consistent with the Start Frame keyframe (${garmentDesc}). ${modeAction} Soft natural window lighting, clean modern minimalist bedroom studio background, steady smartphone handheld realism, natural skin texture, zero text overlay, zero watermark, smooth 24fps motion.`;
}

function buildLocalResult(body: ScriptRequestBody): StudioScriptResult {
  const detected = body.forcedMode
    ? { mode: body.forcedMode, reason: `Mode ${body.forcedMode} dipilih manual oleh user.` }
    : detectSceneModeLocal(body.competitorInput);

  const lockedHook = extractHookSentence(body.competitorInput, body.hookOverride);
  const paraphrasedBody = `Lihat sendiri detail ${body.productName} ini: warnanya ${body.specs.color.toLowerCase()}, motifnya ${body.specs.pattern.toLowerCase()}, dan bahan ${body.specs.fabric.toLowerCase()} bikin super nyaman dipakai seharian. Bagian ${body.specs.cuttingDetails.toLowerCase()} juga kelihatan rapi banget tanpa bikin gerah.`;
  const ctaLine =
    "Mumpung warna favorit masih ready dan bukan pre-order, langsung klik keranjang kuning di bawah sebelum kehabisan!";

  return {
    detectedMode: detected.mode,
    modeReason: detected.reason,
    lockedHook,
    paraphrasedBody,
    ctaLine,
    fullVoiceover: `${lockedHook}\n\n${paraphrasedBody}\n\n${ctaLine}`,
    flowMotionPromptEn: buildMotionPromptEn(detected.mode, body.productName, body.specs),
    providerUsed: "Engine Lokal Anti-Duplikasi (isi Gemini/Groq/OpenRouter di Settings untuk AI live)",
  };
}

async function callProviderJson(
  provider: AiProvider,
  apiKey: string,
  prompt: string
): Promise<string | null> {
  if (!apiKey) return null;

  if (provider === "gemini") {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.5, responseMimeType: "application/json" },
        }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text || null;
  }

  if (provider === "groq" || provider === "openrouter" || provider === "openai") {
    const endpoint =
      provider === "groq"
        ? "https://api.groq.com/openai/v1/chat/completions"
        : provider === "openrouter"
          ? "https://openrouter.ai/api/v1/chat/completions"
          : "https://api.openai.com/v1/chat/completions";
    const model =
      provider === "groq"
        ? "llama-3.3-70b-versatile"
        : provider === "openrouter"
          ? "meta-llama/llama-3.3-70b-instruct:free"
          : "gpt-4o-mini";

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.5,
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return data.choices?.[0]?.message?.content || null;
  }

  if (provider === "claude") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-3-5-haiku-latest",
        max_tokens: 800,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      content?: { text?: string }[];
    };
    return data.content?.[0]?.text || null;
  }

  return null;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ScriptRequestBody;
    const keyMap: Record<AiProvider, string> = {
      gemini: (request.headers.get("x-gemini-key") || "").trim(),
      groq: (request.headers.get("x-groq-key") || "").trim(),
      openrouter: (request.headers.get("x-openrouter-key") || "").trim(),
      claude: (request.headers.get("x-claude-key") || "").trim(),
      openai: (request.headers.get("x-openai-key") || "").trim(),
    };

    const order: AiProvider[] =
      Array.isArray(body.fallbackOrder) && body.fallbackOrder.length > 0
        ? body.fallbackOrder
        : ["gemini", "groq", "openrouter", "claude", "openai"];

    const providersToTry = body.autoFallback === false ? order.slice(0, 1) : order;
    const lockedHookTarget = extractHookSentence(body.competitorInput, body.hookOverride);

    const prompt = `Kamu adalah copywriter affiliate TikTok Shop Fashion Wanita yang patuh regulasi toko.
Produk: ${body.productName}
Spesifikasi TERKUNCI dari screenshot toko (WAJIB dipatuhi, jangan mengarang):
- Warna: ${body.specs.color}
- Motif: ${body.specs.pattern}
- Bahan: ${body.specs.fabric}
- Detail potongan: ${body.specs.cuttingDetails}

Referensi video winning kompetitor:
"${body.competitorInput}"

ATURAN WAJIB:
1. Deteksi Mode Adegan:
   - "A": Avatar memakai baju + monolog penjelasan
   - "B": Avatar memegang baju terlipat/gantungan + menjelaskan detail kain/jahitan
   - "C": Kombinasi monolog + close-up produk
   ${body.forcedMode ? `User memilih manual Mode "${body.forcedMode}".` : ""}
2. Pertahankan kalimat HOOK 3 detik pertama PERSIS SAMA: "${lockedHookTarget}"
3. Parafrase bagian isi penjelasan & CTA dalam Bahasa Indonesia santai yang daya jualnya tinggi namun aman dari deteksi duplikasi TikTok.
4. Buat prompt gerakan video bahasa Inggris 9:16 khusus Google Flow (Frames to Video / Start Frame).

Balas HANYA JSON valid:
{
  "detectedMode": "A" | "B" | "C",
  "modeReason": "alasan singkat bahasa Indonesia",
  "lockedHook": "${lockedHookTarget.replace(/"/g, '\\"')}",
  "paraphrasedBody": "isi penjelasan parafrase 2-3 kalimat sesuai spesifikasi terkunci",
  "ctaLine": "kalimat CTA keranjang kuning 1 kalimat",
  "flowMotionPromptEn": "English 9:16 motion prompt for Google Flow Start Frame"
}`;

    for (const provider of providersToTry) {
      const apiKey = keyMap[provider];
      if (!apiKey) continue;
      try {
        const raw = await callProviderJson(provider, apiKey, prompt);
        if (!raw) continue;
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : raw) as Partial<StudioScriptResult>;
        const mode: SceneMode =
          body.forcedMode ||
          (parsed.detectedMode === "A" || parsed.detectedMode === "B" || parsed.detectedMode === "C"
            ? parsed.detectedMode
            : "A");
        const lockedHook = lockedHookTarget;
        const paraphrasedBody = parsed.paraphrasedBody || buildLocalResult(body).paraphrasedBody;
        const ctaLine = parsed.ctaLine || buildLocalResult(body).ctaLine;
        const flowMotionPromptEn =
          parsed.flowMotionPromptEn || buildMotionPromptEn(mode, body.productName, body.specs);

        const result: StudioScriptResult = {
          detectedMode: mode,
          modeReason: parsed.modeReason || `Mode ${mode} direkomendasikan oleh ${provider.toUpperCase()}.`,
          lockedHook,
          paraphrasedBody,
          ctaLine,
          fullVoiceover: `${lockedHook}\n\n${paraphrasedBody}\n\n${ctaLine}`,
          flowMotionPromptEn,
          providerUsed: `${provider.toUpperCase()} API (Auto-Fallback aktif)`,
        };
        return NextResponse.json({ ok: true, result });
      } catch {
        // Auto-fallback to next provider
        continue;
      }
    }

    return NextResponse.json({ ok: true, result: buildLocalResult(body) });
  } catch {
    return NextResponse.json(
      { ok: false, message: "Gagal membuat skrip & deteksi mode adegan." },
      { status: 500 }
    );
  }
}
