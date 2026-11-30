"use client";

import { AlertTriangle, CheckCircle2, Settings } from "lucide-react";
import type { DataSourceType } from "@/types";

interface DataStatusBannerProps {
  source: DataSourceType;
  syncedAt?: string;
  onGoSettings: () => void;
}

const SOURCE_NAMES: Record<DataSourceType, string> = {
  kalodata: "Kalodata API",
  echotik: "EchoTik API",
  fastmoss: "FastMoss API",
  apify: "Apify API",
  csv: "CSV TikTok Asli",
  simulation: "Mode Data Demo",
};

function formatSyncDateTime(iso?: string): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function DataStatusBanner({
  source,
  syncedAt,
  onGoSettings,
}: DataStatusBannerProps) {
  const isDemo = source === "simulation";

  if (isDemo) {
    return (
      <div className="bg-amber-50 border border-amber-300/90 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5">
        <div className="flex items-start gap-2 min-w-0">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-amber-900">Mode Data Demo</p>
            <p className="text-[11px] text-amber-800 leading-snug">
              Belum ada data asli TikTok yang tersinkronisasi. Isi API Key atau
              Upload CSV di Settings.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onGoSettings}
          className="h-8 px-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer transition"
        >
          <Settings className="w-3.5 h-3.5" />
          Settings / CSV
        </button>
      </div>
    );
  }

  return (
    <div className="bg-emerald-50 border border-emerald-300/90 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
      <div className="flex items-start gap-2 min-w-0">
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
        <div className="min-w-0">
          <p className="text-xs font-bold text-emerald-900">
            Data Asli TikTok ({SOURCE_NAMES[source]})
          </p>
          <p className="text-[11px] text-emerald-800">
            Terakhir Sync: {formatSyncDateTime(syncedAt)}
          </p>
        </div>
      </div>
    </div>
  );
}
