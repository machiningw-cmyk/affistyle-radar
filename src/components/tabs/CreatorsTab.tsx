"use client";

import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  ChevronRight,
  Coins,
  ExternalLink,
  Flame,
  PlayCircle,
  RefreshCw,
  Settings,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { DataStatusBanner } from "@/components/shared/DataStatusBanner";
import { loadCreatorsInitial, syncCreatorsLive } from "@/lib/dataConnector";
import {
  formatCompactNumber,
  formatCompactRupiah,
  formatRupiah,
} from "@/lib/format";
import type {
  ApiSettings,
  CreatorProfile,
  DataSourceType,
  StudioHandoff,
} from "@/types";

interface CreatorsTabProps {
  settings: ApiSettings;
  onQuotaChanged: () => void;
  onSendToStudio: (handoff: StudioHandoff) => void;
  onGoSettings: () => void;
}

export function CreatorsTab({
  settings,
  onQuotaChanged,
  onSendToStudio,
  onGoSettings,
}: CreatorsTabProps) {
  const [creators, setCreators] = useState<CreatorProfile[]>([]);
  const [source, setSource] = useState<DataSourceType>("simulation");
  const [syncedAt, setSyncedAt] = useState<string>("");
  const [syncing, setSyncing] = useState(true);
  const [selected, setSelected] = useState<CreatorProfile | null>(null);
  const [syncMessage, setSyncMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  useEffect(() => {
    loadCreatorsInitial(settings)
      .then((res) => {
        setCreators(res.entry.items);
        setSource(res.entry.source);
        setSyncedAt(res.entry.syncedAt);
      })
      .finally(() => setSyncing(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSync() {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const res = await syncCreatorsLive(settings);
      if (res.ok && res.entry) {
        setCreators(res.entry.items);
        setSource(res.entry.source);
        setSyncedAt(res.entry.syncedAt);
        if (res.quotaUsedDelta > 0) onQuotaChanged();
        setSyncMessage({
          ok: true,
          text: `Berhasil sinkronisasi Top ${res.entry.items.length} Kreator AI asli & disimpan ke Daily Cache.`,
        });
      } else {
        setSyncMessage({
          ok: false,
          text:
            res.errorMessage ||
            "Gagal menarik data kreator live. Periksa API Key di tab Settings.",
        });
      }
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-3.5 pb-6">
      <DataStatusBanner
        source={source}
        syncedAt={syncedAt}
        onGoSettings={onGoSettings}
      />

      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Top 20 Kreator AI Fashion
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Diurutkan dari{" "}
              <strong className="text-rose-600">
                Estimasi Pendapatan Komisi (GMV × % Komisi)
              </strong>{" "}
              30 hari terakhir.
            </p>
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={handleSync}
            className="h-9 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
            Sync
          </button>
        </div>

        {syncMessage && (
          <div
            className={`text-xs font-medium rounded-xl px-3 py-2 border flex items-start justify-between gap-2 ${
              syncMessage.ok
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            <div className="flex items-start gap-1.5">
              {!syncMessage.ok && (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <span>{syncMessage.text}</span>
            </div>
            {!syncMessage.ok && (
              <button
                type="button"
                onClick={onGoSettings}
                className="text-[11px] font-bold text-rose-700 underline shrink-0 flex items-center gap-0.5 cursor-pointer"
              >
                <Settings className="w-3 h-3" /> Settings
              </button>
            )}
          </div>
        )}
      </div>

      {/* Creators Ranking List */}
      <div className="space-y-2.5">
        {creators.map((c) => (
          <div
            key={c.id}
            className="bg-white hover:bg-rose-50/30 rounded-2xl border border-slate-200/90 hover:border-rose-200 p-3.5 shadow-xs transition"
          >
            <button
              type="button"
              onClick={() => setSelected(c)}
              className="w-full text-left cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-xl text-xs font-extrabold flex items-center justify-center shrink-0 ${
                      c.rank <= 3
                        ? "bg-rose-600 text-white shadow-xs"
                        : "bg-rose-50 text-rose-700 border border-rose-100"
                    }`}
                  >
                    #{c.rank}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                        {c.handle}
                      </h3>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700">
                        {c.aiStyleTag}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {c.niche} • {formatCompactNumber(c.followers)} followers
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
              </div>

              <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-slate-100">
                <div>
                  <p className="text-[10px] text-slate-400">Est. Komisi (30H)</p>
                  <p className="text-xs font-extrabold text-emerald-700">
                    {formatCompactRupiah(c.estimatedCommission30d)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">GMV × % Komisi</p>
                  <p className="text-[11px] font-semibold text-slate-700">
                    {formatCompactRupiah(c.gmv30d)} × {c.avgCommissionRate}%
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-slate-400">Checkout 30H</p>
                  <p className="text-[11px] font-semibold text-slate-700">
                    {formatCompactNumber(c.checkout30d)} pcs
                  </p>
                </div>
              </div>
            </button>

            <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
              <span className="text-slate-400">
                Klik kartu untuk 5 Konten Terbaru 7H
              </span>
              <a
                href={c.tiktokProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-rose-600 hover:text-rose-700 font-semibold inline-flex items-center gap-1"
              >
                Profil TikTok <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        ))}
      </div>

      {/* Creator Detail Modal (max-h-[90dvh] overflow-y-auto) */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-start justify-between gap-3 rounded-t-3xl shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-600 text-white">
                    Rank #{selected.rank} AI Kreator
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                    {selected.aiStyleTag}
                  </span>
                  <a
                    href={selected.tiktokProfileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900 text-white"
                  >
                    Buka Profil TikTok <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  {selected.handle} — {selected.displayName}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {selected.niche} • {formatCompactNumber(selected.followers)}{" "}
                  followers
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Tutup detail kreator"
                className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-900 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-4">
              {/* Summary Strip */}
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3">
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                    <Coins className="w-3 h-3" /> Est. Komisi 30H
                  </div>
                  <p className="text-sm font-extrabold text-emerald-900 mt-1">
                    {formatCompactRupiah(selected.estimatedCommission30d)}
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3">
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                    <TrendingUp className="w-3 h-3" /> GMV 30H
                  </div>
                  <p className="text-sm font-bold text-slate-900 mt-1">
                    {formatCompactRupiah(selected.gmv30d)}
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3">
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                    <Users className="w-3 h-3" /> Rata² Komisi
                  </div>
                  <p className="text-sm font-bold text-rose-600 mt-1">
                    {selected.avgCommissionRate}%
                  </p>
                </div>
              </div>

              {/* Grafik Pendapatan 30 Hari */}
              <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-3.5">
                <h4 className="text-xs font-bold text-slate-900 mb-2">
                  Grafik Estimasi Pendapatan Komisi 30 Hari Terakhir
                </h4>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={selected.revenue30d}>
                      <defs>
                        <linearGradient
                          id="creatorRevGrad"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="#059669"
                            stopOpacity={0.32}
                          />
                          <stop
                            offset="95%"
                            stopColor="#059669"
                            stopOpacity={0.02}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="day" tick={{ fontSize: 10 }} interval={5} />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        width={46}
                        tickFormatter={(v) => formatCompactRupiah(Number(v))}
                      />
                      <Tooltip
                        contentStyle={{ fontSize: 11, borderRadius: 12 }}
                        formatter={(val) => [
                          formatRupiah(Number(val)),
                          "Est. Komisi",
                        ]}
                      />
                      <Area
                        type="monotone"
                        dataKey="commissionRp"
                        stroke="#059669"
                        strokeWidth={2}
                        fill="url(#creatorRevGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* a. Produk Penjualan Terlaris */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4 text-rose-600" />
                  <h4 className="text-xs font-bold text-slate-900">
                    a. Produk Penjualan Terlaris Milik Kreator
                  </h4>
                </div>
                {selected.topProducts.slice(0, 4).map((tp, idx) => (
                  <div
                    key={tp.productId}
                    className="bg-slate-50 rounded-xl border border-slate-200/80 p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {idx === 0 && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 shrink-0">
                            #1 Terlaris
                          </span>
                        )}
                        <p className="text-xs font-bold text-slate-900 line-clamp-1">
                          {tp.name}
                        </p>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {formatRupiah(tp.price)} • Komisi {tp.commissionRate}% •{" "}
                        {formatCompactNumber(tp.sold30d)} terjual
                      </p>
                      <a
                        href={tp.tiktokProductUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] font-semibold text-rose-600 inline-flex items-center gap-0.5 mt-1"
                      >
                        Lihat Produk di TikTok{" "}
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[10px] text-slate-400">Est. Komisi</p>
                      <p className="text-xs font-extrabold text-emerald-700">
                        {formatCompactRupiah(tp.estimatedCommissionRp)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* b. Video Produk Paling Laris (Konversi Tertinggi) */}
              {selected.topVideos[0] && (
                <div className="bg-amber-50/60 rounded-2xl border border-amber-200/80 p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-amber-600" />
                    <h4 className="text-xs font-bold text-slate-900">
                      b. Video Produk Paling Laris (Konversi Tertinggi)
                    </h4>
                  </div>
                  <div className="bg-white rounded-xl border border-amber-200/70 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 line-clamp-1">
                        {selected.topVideos[0].linkedProductName}
                      </p>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 shrink-0">
                        CR {selected.topVideos[0].conversionRate}%
                      </span>
                    </div>
                    <p className="text-[11px] italic text-rose-800 bg-rose-50/70 rounded-lg px-2.5 py-1.5">
                      Hook: &ldquo;{selected.topVideos[0].hookText}&rdquo;
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {formatCompactNumber(selected.topVideos[0].views)} views •{" "}
                      <strong>
                        {formatCompactNumber(selected.topVideos[0].sold)} terjual
                      </strong>{" "}
                      • Est. Komisi{" "}
                      <strong className="text-emerald-700">
                        {formatCompactRupiah(
                          selected.topVideos[0].estimatedCommissionRp
                        )}
                      </strong>
                    </p>
                    <div className="flex gap-2">
                      <a
                        href={selected.topVideos[0].tiktokVideoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 h-8 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 flex items-center justify-center gap-1"
                      >
                        <PlayCircle className="w-3.5 h-3.5" /> Tonton di TikTok
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          const v = selected.topVideos[0];
                          setSelected(null);
                          onSendToStudio({
                            sourceTab: "creators",
                            productId: v.linkedProductId,
                            productName: v.linkedProductName,
                            referenceCreator: selected.handle,
                            referenceHook: v.hookText,
                          });
                        }}
                        className="flex-1 h-8 rounded-lg bg-rose-600 text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" /> Tiru di Lab Studio
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* c. 5 Konten Terbaru Terlaris (7 Hari Terakhir) */}
              <div className="bg-rose-50/40 rounded-2xl border border-rose-200/80 p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-rose-600" />
                  <h4 className="text-xs font-bold text-slate-900">
                    c. 5 Konten Terbaru Terlaris (7 Hari Terakhir)
                  </h4>
                </div>
                <div className="space-y-2">
                  {selected.recentTop5Videos7d.slice(0, 5).map((vid, idx) => (
                    <div
                      key={vid.id}
                      className="bg-white rounded-xl border border-slate-200/90 p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">
                          #{idx + 1} • {vid.postedDate}
                        </span>
                        <span className="text-[11px] font-bold text-emerald-700">
                          {formatCompactNumber(vid.sold)} pcs •{" "}
                          {formatCompactRupiah(vid.estimatedCommissionRp)}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-900 line-clamp-1">
                        Produk: {vid.linkedProductName}
                      </p>
                      <p className="text-[11px] italic text-slate-600 line-clamp-2">
                        &ldquo;{vid.hookText}&rdquo;
                      </p>
                      <div className="flex gap-2 pt-1">
                        <a
                          href={vid.tiktokVideoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 flex items-center justify-center gap-1"
                        >
                          <PlayCircle className="w-3.5 h-3.5" />
                          Tonton di TikTok
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(null);
                            onSendToStudio({
                              sourceTab: "creators",
                              productId: vid.linkedProductId,
                              productName: vid.linkedProductName,
                              referenceCreator: selected.handle,
                              referenceHook: vid.hookText,
                            });
                          }}
                          className="flex-1 h-8 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Tiru di Lab Studio
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-3.5 border-t border-slate-200 bg-white rounded-b-3xl shrink-0">
              <button
                type="button"
                onClick={() => {
                  const topProd = selected.topProducts[0];
                  const topVid = selected.topVideos[0];
                  setSelected(null);
                  onSendToStudio({
                    sourceTab: "creators",
                    productId: topProd?.productId,
                    productName: topProd?.name || selected.niche,
                    price: topProd?.price,
                    commissionRate: topProd?.commissionRate,
                    referenceCreator: selected.handle,
                    referenceHook: topVid?.hookText,
                  });
                }}
                className="w-full h-12 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-md shadow-rose-600/20 transition cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Buat Video Serupa di Lab Studio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
