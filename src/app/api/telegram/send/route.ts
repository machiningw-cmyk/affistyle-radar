import { NextResponse } from "next/server";

interface TelegramSendBody {
  botToken?: string;
  chatId?: string;
  productName?: string;
  sceneMode?: string;
  lockedHook?: string;
  fullVoiceover?: string;
  flowMotionPromptEn?: string;
  keyframeDataUrl?: string;
  videoUrl?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as TelegramSendBody;
    const botToken = (body.botToken || "").trim();
    const chatId = (body.chatId || "").trim();

    if (!botToken || !chatId) {
      return NextResponse.json(
        {
          ok: false,
          message:
            "Telegram Bot Token atau Chat ID belum diisi. Lengkapi dulu di tab Settings.",
        },
        { status: 400 }
      );
    }

    // 1. Send Keyframe Photo first if available
    let photoSent = false;
    if (body.keyframeDataUrl) {
      const match = body.keyframeDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (match) {
        const mimeType = match[1];
        const buffer = Buffer.from(match[2], "base64");
        const ext = mimeType.includes("png") ? "png" : "jpg";
        const form = new FormData();
        form.append("chat_id", chatId);
        form.append(
          "caption",
          `📸 Keyframe 9:16 — ${body.productName || "AffiStyle Radar"} (Mode ${body.sceneMode || "A"})`
        );
        form.append(
          "photo",
          new Blob([buffer], { type: mimeType }),
          `affistyle-keyframe.${ext}`
        );

        const photoRes = await fetch(
          `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendPhoto`,
          { method: "POST", body: form }
        );
        if (photoRes.ok) photoSent = true;
      }
    }

    // 2. Send Structured Text Package (Prompt 9:16 + Locked Hook + Script + Video URL)
    const lines = [
      `🎬 *PAKET PRODUKSI AFFISTYLE RADAR*`,
      `👗 Produk: ${body.productName || "-"}`,
      `🎥 Mode Adegan: Mode ${body.sceneMode || "A"}`,
      ``,
      `🔒 *HOOK TERKUNCI (3 Detik Pertama):*`,
      `"${body.lockedHook || "-"}"`,
      ``,
      `🎙️ *SKRIP VOICEOVER LENGKAP:*`,
      `${body.fullVoiceover || "-"}`,
      ``,
      `✨ *PROMPT GERAKAN 9:16 (GOOGLE FLOW / VEO / FAL):*`,
      `\`${body.flowMotionPromptEn || "-"}\``,
    ];

    if (body.videoUrl) {
      lines.push(``, `📥 *Link Video MP4:* ${body.videoUrl}`);
    }

    const msgRes = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: lines.join("\n"),
          parse_mode: "Markdown",
        }),
      }
    );

    const msgData = (await msgRes.json().catch(() => null)) as {
      ok?: boolean;
      description?: string;
    } | null;

    if (!msgRes.ok || !msgData?.ok) {
      return NextResponse.json({
        ok: false,
        message: `Gagal kirim ke Telegram: ${msgData?.description || `HTTP ${msgRes.status}`}`,
      });
    }

    return NextResponse.json({
      ok: true,
      message: photoSent
        ? "Paket lengkap (Foto Keyframe 9:16 + Prompt Google Flow + Skrip Voiceover) berhasil dikirim ke Telegram!"
        : "Paket Prompt Google Flow + Skrip Voiceover berhasil dikirim ke Telegram!",
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: "Terjadi kesalahan saat mengirim paket ke Telegram." },
      { status: 500 }
    );
  }
}
