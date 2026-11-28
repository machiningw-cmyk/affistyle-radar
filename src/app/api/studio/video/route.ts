import { NextResponse } from "next/server";
import type { FalVideoModel, VideoRenderResult } from "@/types";

interface VideoRenderBody {
  engine: "fal" | "veo";
  falModel?: FalVideoModel;
  keyframeDataUrl?: string;
  motionPromptEn?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as VideoRenderBody;
    const engine = body.engine;
    const motionPrompt = (body.motionPromptEn || "").trim();
    const keyframeDataUrl = (body.keyframeDataUrl || "").trim();

    if (!keyframeDataUrl || !motionPrompt) {
      return NextResponse.json(
        { ok: false, message: "Keyframe dan prompt gerakan wajib tersedia sebelum render." },
        { status: 400 }
      );
    }

    if (engine === "fal") {
      const falKey = (request.headers.get("x-fal-key") || "").trim();
      const modelId =
        body.falModel === "minimax-h3-max"
          ? "fal-ai/minimax/video-01/image-to-video"
          : "fal-ai/kling-video/v2/master/image-to-video";
      const modelLabel =
        body.falModel === "minimax-h3-max"
          ? "fal.ai — MiniMax H3 Max"
          : "fal.ai — Kling AI Avatar v2";

      if (!falKey) {
        const sim: VideoRenderResult = {
          ok: true,
          engine: "fal",
          modelLabel,
          status: "simulated",
          message:
            "Mode Simulasi: Isi fal.ai API Key di tab Settings untuk render MP4 langsung via Kling AI Avatar v2 / MiniMax H3 Max.",
        };
        return NextResponse.json(sim);
      }

      try {
        const res = await fetch(`https://queue.fal.run/${modelId}`, {
          method: "POST",
          headers: {
            Authorization: `Key ${falKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            prompt: motionPrompt,
            image_url: keyframeDataUrl,
            aspect_ratio: "9:16",
            duration: "5",
          }),
        });
        const data = (await res.json().catch(() => null)) as {
          request_id?: string;
          video?: { url?: string };
          detail?: string;
        } | null;

        if (res.ok && data) {
          const result: VideoRenderResult = {
            ok: true,
            engine: "fal",
            modelLabel,
            status: data.video?.url ? "completed" : "queued",
            videoUrl: data.video?.url,
            requestId: data.request_id,
            message: data.video?.url
              ? "Video MP4 selesai dirender oleh fal.ai!"
              : `Job render diterima antrean fal.ai (Request ID: ${data.request_id || "aktif"}).`,
          };
          return NextResponse.json(result);
        }

        return NextResponse.json({
          ok: false,
          engine: "fal",
          modelLabel,
          status: "simulated",
          message: `fal.ai merespons HTTP ${res.status}: ${data?.detail || "Periksa saldo/API key fal.ai Anda."}`,
        } satisfies VideoRenderResult);
      } catch {
        return NextResponse.json({
          ok: false,
          engine: "fal",
          modelLabel,
          status: "simulated",
          message: "Gagal menghubungi server fal.ai. Periksa koneksi internet.",
        } satisfies VideoRenderResult);
      }
    }

    // Engine: Google Veo API
    const veoKey = (request.headers.get("x-veo-key") || "").trim();
    const modelLabel = "Google Veo API Resmi (9:16)";

    if (!veoKey) {
      const sim: VideoRenderResult = {
        ok: true,
        engine: "veo",
        modelLabel,
        status: "simulated",
        message:
          "Mode Simulasi: Isi Gemini / Veo API Key di tab Settings untuk render MP4 langsung via Google Veo API.",
      };
      return NextResponse.json(sim);
    }

    const match = keyframeDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/veo-2.0-generate-001:predictLongRunning?key=${encodeURIComponent(veoKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            instances: [
              {
                prompt: motionPrompt,
                ...(match
                  ? {
                      image: {
                        bytesBase64Encoded: match[2],
                        mimeType: match[1],
                      },
                    }
                  : {}),
              },
            ],
            parameters: {
              aspectRatio: "9:16",
              durationSeconds: 5,
            },
          }),
        }
      );

      const data = (await res.json().catch(() => null)) as {
        name?: string;
        error?: { message?: string };
      } | null;

      if (res.ok && data?.name) {
        return NextResponse.json({
          ok: true,
          engine: "veo",
          modelLabel,
          status: "queued",
          requestId: data.name,
          message: `Render Veo API dimulai! Operation ID: ${data.name}`,
        } satisfies VideoRenderResult);
      }

      return NextResponse.json({
        ok: false,
        engine: "veo",
        modelLabel,
        status: "simulated",
        message: `Veo API merespons HTTP ${res.status}: ${data?.error?.message || "Pastikan akses Veo aktif di project Gemini API Anda atau gunakan Opsi 3 (Google Flow Pro)."}`,
      } satisfies VideoRenderResult);
    } catch {
      return NextResponse.json({
        ok: false,
        engine: "veo",
        modelLabel,
        status: "simulated",
        message: "Gagal menghubungi Veo API. Anda tetap dapat memakai Opsi 3 (Google Flow Pro).",
      } satisfies VideoRenderResult);
    }
  } catch {
    return NextResponse.json(
      { ok: false, message: "Terjadi kesalahan saat memproses render video." },
      { status: 500 }
    );
  }
}
