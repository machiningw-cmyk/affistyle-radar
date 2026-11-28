"use client";

import {
  CheckCircle2,
  CircleDashed,
  Settings,
  Sparkles,
} from "lucide-react";
import { formatRupiah } from "@/lib/format";
import { countConfiguredKeys } from "@/lib/storage";
import type {
  ApiSettings,
  AvatarProfile,
  CsvDataset,
  StudioHandoff,
} from "@/types";

interface ModulePlaceholderProps {
  settings: ApiSettings;
  avatar: AvatarProfile | null;
  csvDataset: CsvDataset | null;
  handoff: StudioHandoff | null;
  onGoSettings: () => void;
}

export function ModulePlaceholder({
  settings,
  avatar,
  csvDataset,
  handoff,
  onGoSettings,
}: ModulePlaceholderProps) {
  const counts = countConfiguredKeys(settings);

  const checks = [
    {
      label: "Foto Model/Avatar Permanen",
      ok: Boolean(avatar),
    },
    {
      label: `Data TikTok (${settings.activeTikTokProvider.toUpperCase()})`,
      ok: counts.tiktok > 0 || Boolean(csvDataset),
    },
    {
      label: `AI Analisa & Scoring (${counts.ai} key, Auto-Fallback ${settings.aiAutoFallback ? "ON" : "OFF"})`,
      ok: counts.ai > 0,
    },
    {
      label: `Mesin Video & Telegram (${counts.video} video API${counts.telegram ? " + Telegram" : ""})`,
      ok: counts.video > 0 || counts.telegram,
    },
  ];

  return (
    <div className="space-y-4 pb-6">
      {handoff && (
        <div className="bg-rose-50 rounded-2xl border border-rose-200 p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800">
            <Sparkles className="w-4 h-4 text-rose-600" />
            <span>Produk Terpilih Siap Masuk AI Lab Studio</span>
          </div>
          <p className="text-sm font-bold text-slate-900">
            {handoff.productName}
          </p>
          <p className="text-[11px] text-slate-600">
            {handoff.productId ? `ID: ${handoff.productId}` : ""}
            {handoff.price ? ` • ${formatRupiah(handoff.price)}` : ""}
            {handoff.commissionRate ? ` • Komisi ${handoff.commissionRate}%` : ""}
            {handoff.referenceCreator ? ` • Ref: ${handoff.referenceCreator}` : ""}
          </p>
          {handoff.referenceHook && (
            <p className="text-xs italic text-rose-900 bg-white/80 rounded-xl px-3 py-2 border border-rose-200/80">
              Hook Terkunci: &ldquo;{handoff.referenceHook}&rdquo;
            </p>
          )}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="inline-block text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 mb-1">
              Tahap Berikutnya (Modul 4)
            </span>
            <h2 className="text-base font-bold text-slate-900">AI Lab Studio</h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Produksi keyframe &amp; video promosi konsisten dengan Avatar permanen.
            </p>
          </div>
        </div>

        <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-700">
          <li className="flex items-start gap-2">
            <Sparkles className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
            <span>Wajib upload Screenshot Produk asli + deteksi Try-On / Pegang Baju</span>
          </li>
          <li className="flex items-start gap-2">
            <Sparkles className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
            <span>Kunci HOOK kata identik + parafrase isi &amp; Preview Foto Keyframe</span>
          </li>
          <li className="flex items-start gap-2">
            <Sparkles className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
            <span>3 Mesin Video: fal.ai, Veo API, &amp; Paket Google Flow Pro + Telegram</span>
          </li>
        </ul>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-900">
            Status Kesiapan Konfigurasi Anda
          </h3>
          <button
            type="button"
            onClick={onGoSettings}
            className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            Atur di Settings
          </button>
        </div>

        <div className="space-y-2">
          {checks.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70"
            >
              <span className="text-slate-700 font-medium">{item.label}</span>
              {item.ok ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Siap
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                  <CircleDashed className="w-3.5 h-3.5" /> Belum diisi
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
