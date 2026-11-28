import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const groqKey = (request.headers.get("x-groq-key") || "").trim();
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, message: "File audio/video tidak ditemukan." },
        { status: 400 }
      );
    }

    if (!groqKey) {
      return NextResponse.json({
        ok: true,
        providerUsed: "Simulasi Transkrip (isi Groq API Key di Settings untuk Whisper live)",
        transcript:
          "Jujur nyesel baru tahu baju seratus ribuan tapi jatuhnya semewah ini! Lihat sendiri bahannya adem, potongannya rapi di badan, nggak nerawang, dan langsung bikin look kelihatan mahal. Mumpung stok warna favorit masih ada, langsung cek keranjang kuning sekarang ya!",
      });
    }

    const upstream = new FormData();
    upstream.append("file", file, file.name || "audio.mp3");
    upstream.append("model", "whisper-large-v3-turbo");
    upstream.append("language", "id");

    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${groqKey}`,
      },
      body: upstream,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return NextResponse.json(
        {
          ok: false,
          message: `Groq Whisper gagal (HTTP ${res.status}): ${errText.slice(0, 140)}`,
        },
        { status: 200 }
      );
    }

    const data = (await res.json()) as { text?: string };
    return NextResponse.json({
      ok: true,
      providerUsed: "Groq Whisper (whisper-large-v3-turbo)",
      transcript: (data.text || "").trim(),
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: "Gagal memproses transkripsi audio." },
      { status: 500 }
    );
  }
}
