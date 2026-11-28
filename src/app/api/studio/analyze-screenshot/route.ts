import { NextResponse } from "next/server";
import type { ProductVisualSpecs } from "@/types";

interface AnalyzeScreenshotBody {
  imageDataUrl?: string;
  productName?: string;
}

function buildFallbackSpecs(productName: string): ProductVisualSpecs {
  const lower = productName.toLowerCase();
  const fabric = lower.includes("crinkle")
    ? "Crinkle Airflow ringan & jatuh"
    : lower.includes("satin") || lower.includes("silk")
      ? "Satin Silk halus berkilau lembut"
      : lower.includes("linen")
        ? "Katun Linen adem bertekstur alami"
        : lower.includes("rajut") || lower.includes("knit")
          ? "Rajut Knit lembut elastis"
          : lower.includes("scuba")
            ? "Scuba premium tebal anti kusut"
            : "Katun / Polyester blend rapi sesuai foto toko";

  const cuttingDetails = lower.includes("gamis") || lower.includes("dress")
    ? "Potongan A-line flowy, lengan panjang rapi, jahitan pinggang proporsional"
    : lower.includes("kulot") || lower.includes("rok") || lower.includes("celana")
      ? "Potongan highwaist rapi, lipatan lurus memanjangkan siluet kaki"
      : lower.includes("cardigan") || lower.includes("blazer") || lower.includes("outer")
        ? "Potongan outer terstruktur dengan garis bahu tegas & kancing depan"
        : "Potongan regular-fit modern, kerah rapi, panjang lengan proporsional";

  return {
    color: "Sesuai warna asli pada screenshot toko (tone netral/pastel akurat)",
    pattern: lower.includes("floral")
      ? "Floral lembut sesuai foto asli"
      : lower.includes("salur") || lower.includes("stripe")
        ? "Garis salur vertikal rapi"
        : "Polos bersih tanpa motif tambahan",
    fabric,
    cuttingDetails,
    complianceNote:
      "Spesifikasi dikunci dari screenshot asli. Jangan tambahkan klaim bahan/fitur yang tidak terlihat di halaman toko.",
    providerUsed: "Simulasi Lokal (isi Gemini API Key di Settings untuk Vision live)",
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as AnalyzeScreenshotBody;
    const imageDataUrl = (body.imageDataUrl || "").trim();
    const productName = (body.productName || "Produk Fashion Wanita").trim();
    const geminiKey = (request.headers.get("x-gemini-key") || "").trim();

    if (!imageDataUrl) {
      return NextResponse.json(
        { ok: false, message: "Screenshot halaman produk wajib diunggah." },
        { status: 400 }
      );
    }

    if (geminiKey) {
      const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (match) {
        const mimeType = match[1];
        const base64Data = match[2];
        const prompt = `Kamu adalah auditor kepatuhan produk TikTok Shop Fashion Wanita. Analisa screenshot halaman produk ini secara faktual (JANGAN mengarang detail yang tidak terlihat).
Nama produk referensi: "${productName}".
Balas HANYA dalam JSON valid tanpa markdown dengan key persis:
{
  "color": "warna utama & aksen yang benar-benar terlihat",
  "pattern": "motif kain yang terlihat (mis. polos, floral, salur, brokat)",
  "fabric": "estimasi tekstur/bahan yang terlihat atau tertulis di screenshot",
  "cuttingDetails": "detail potongan baju: kerah, lengan, panjang, kancing/resleting/siluet",
  "complianceNote": "1 kalimat pengingat agar voiceover tidak melebih-lebihkan spesifikasi"
}`;

        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [
                  {
                    parts: [
                      { text: prompt },
                      { inline_data: { mime_type: mimeType, data: base64Data } },
                    ],
                  },
                ],
                generationConfig: {
                  temperature: 0.2,
                  responseMimeType: "application/json",
                },
              }),
            }
          );

          if (res.ok) {
            const json = (await res.json()) as {
              candidates?: { content?: { parts?: { text?: string }[] } }[];
            };
            const text = json.candidates?.[0]?.content?.parts?.[0]?.text || "";
            const parsed = JSON.parse(text) as Partial<ProductVisualSpecs>;
            if (parsed.color && parsed.fabric) {
              const specs: ProductVisualSpecs = {
                color: parsed.color,
                pattern: parsed.pattern || "Sesuai foto asli",
                fabric: parsed.fabric,
                cuttingDetails: parsed.cuttingDetails || "Sesuai potongan di foto toko",
                complianceNote:
                  parsed.complianceNote ||
                  "Gunakan hanya klaim yang terlihat pada halaman toko.",
                providerUsed: "Gemini Vision API (Live)",
              };
              return NextResponse.json({ ok: true, specs });
            }
          }
        } catch {
          // Graceful fallback below
        }
      }
    }

    return NextResponse.json({
      ok: true,
      specs: buildFallbackSpecs(productName),
    });
  } catch {
    return NextResponse.json(
      { ok: false, message: "Gagal menganalisa screenshot produk." },
      { status: 500 }
    );
  }
}
