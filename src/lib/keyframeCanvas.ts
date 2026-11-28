import type { SceneMode } from "@/types";

export function fileToResizedDataUrl(
  file: File,
  maxDimension = 1200
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas tidak tersedia."));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.9));
      };
      img.onerror = () => reject(new Error("File gambar tidak valid."));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Gagal membaca file."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gagal memuat gambar."));
    img.src = src;
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawRoundedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();
  drawCover(ctx, img, x, y, w, h);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.lineWidth = 6;
  ctx.strokeStyle = "rgba(255,255,255,0.92)";
  ctx.stroke();
  ctx.restore();
}

/**
 * Generates a clean 9:16 (720x1280) keyframe reference combining
 * the permanent Model Avatar + Original Product Screenshot according to SceneMode (A/B/C).
 */
export async function composeKeyframe916(params: {
  avatarDataUrl: string | null;
  productDataUrl: string;
  mode: SceneMode;
}): Promise<string> {
  const W = 720;
  const H = 1280;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak didukung di browser ini.");

  // Soft studio neutral background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#fdf2f8");
  bg.addColorStop(1, "#f1f5f9");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const productImg = await loadImage(params.productDataUrl);
  const avatarImg = params.avatarDataUrl
    ? await loadImage(params.avatarDataUrl).catch(() => null)
    : null;

  if (params.mode === "A") {
    // Mode A: Full Try-On frame (Avatar portrait main + Exact garment reference inset)
    if (avatarImg) {
      drawCover(ctx, avatarImg, 0, 0, W, H);
      // Subtle top/bottom vignette for clean framing
      const fade = ctx.createLinearGradient(0, H * 0.65, 0, H);
      fade.addColorStop(0, "rgba(15,23,42,0)");
      fade.addColorStop(1, "rgba(15,23,42,0.35)");
      ctx.fillStyle = fade;
      ctx.fillRect(0, H * 0.65, W, H * 0.35);

      // Exact garment reference card bottom-right so Flow/Kling/Veo locks exact texture/color
      drawRoundedImage(ctx, productImg, W - 275, H - 395, 240, 320, 28);
    } else {
      drawCover(ctx, productImg, 0, 0, W, H);
    }
  } else if (params.mode === "B") {
    // Mode B: Pegang Baju Showcase (Avatar upper studio + Product garment prominently centered)
    if (avatarImg) {
      drawCover(ctx, avatarImg, 0, 0, W, H * 0.56);
    }
    drawRoundedImage(ctx, productImg, 54, H * 0.44, W - 108, H * 0.51, 32);
  } else {
    // Mode C: Kombinasi Monolog + Close-Up Produk (Clean 50/50 vertical editorial split)
    if (avatarImg) {
      drawRoundedImage(ctx, avatarImg, 32, 36, W - 64, H * 0.46, 30);
    }
    drawRoundedImage(ctx, productImg, 32, H * 0.51, W - 64, H * 0.45, 30);
  }

  return canvas.toDataURL("image/jpeg", 0.92);
}
