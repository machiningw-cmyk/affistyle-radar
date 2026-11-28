"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Camera, CheckCircle2, Trash2, Upload, UserCircle2 } from "lucide-react";
import type { AvatarProfile } from "@/types";

interface AvatarUploaderProps {
  avatar: AvatarProfile | null;
  onSaveAvatar: (profile: AvatarProfile) => Promise<void>;
  onRemoveAvatar: () => Promise<void>;
}

function resizeImageToDataUrl(file: File, maxDimension = 1024): Promise<{
  dataUrl: string;
  sizeBytes: number;
  mimeType: string;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Gagal memproses gambar."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const mimeType = "image/jpeg";
        const dataUrl = canvas.toDataURL(mimeType, 0.88);
        const sizeBytes = Math.round((dataUrl.length * 3) / 4);
        resolve({ dataUrl, sizeBytes, mimeType });
      };
      img.onerror = () => reject(new Error("File gambar tidak valid."));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Gagal membaca file."));
    reader.readAsDataURL(file);
  });
}

export function AvatarUploader({
  avatar,
  onSaveAvatar,
  onRemoveAvatar,
}: AvatarUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Pilih file gambar (JPG, PNG, atau WebP).");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const processed = await resizeImageToDataUrl(file);
      await onSaveAvatar({
        id: "user_avatar",
        dataUrl: processed.dataUrl,
        fileName: file.name,
        mimeType: processed.mimeType,
        sizeBytes: processed.sizeBytes,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan foto avatar."
      );
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-rose-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Profil Avatar Permanen (1x Upload)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Tersimpan permanen di perangkat (IndexedDB) &amp; otomatis dipakai
            untuk semua foto keyframe dan video AI Lab Studio.
          </p>
        </div>
        {avatar && (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 shrink-0">
            <CheckCircle2 className="w-3 h-3" /> Aktif
          </span>
        )}
      </div>

      <div className="flex items-center gap-4">
        <div className="w-20 h-24 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatar.dataUrl}
              alt="Foto Model Avatar"
              className="w-full h-full object-cover"
            />
          ) : (
            <UserCircle2 className="w-10 h-10 text-slate-300" />
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          {avatar ? (
            <div className="text-xs text-slate-600">
              <p className="font-semibold text-slate-800 truncate">
                {avatar.fileName}
              </p>
              <p className="text-[11px] text-slate-400">
                {Math.round(avatar.sizeBytes / 1024)} KB • Siap dipakai semua video
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-600 leading-relaxed">
              Belum ada foto model. Gunakan foto wajah/setengah badan yang
              terang agar hasil Try-On &amp; Pegang Baju konsisten.
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className="h-9 px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
            >
              <Upload className="w-3.5 h-3.5" />
              {busy
                ? "Memproses..."
                : avatar
                  ? "Ganti Foto Model"
                  : "Upload Foto Model"}
            </button>

            {avatar && (
              <button
                type="button"
                onClick={onRemoveAvatar}
                className="h-9 px-3 rounded-xl border border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <p className="mt-2.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
          {error}
        </p>
      )}
    </section>
  );
}
