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
  ChevronRight,
  Coins,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { syncCreatorsToday } from "@/lib/dataConnector";
import {
  formatCompactNumber,
  formatCompactRupiah,
  formatRupiah,
} from "@/lib/format";
import type { ApiSettings, CreatorProfile, StudioHandoff } from "@/types";

interface CreatorsTabProps {
  settings: ApiSettings;
  onQuotaChanged: () => void;
  onSendToStudio: (handoff: StudioHandoff) => void;
}

export function CreatorsTab({
  settings,
  onQuotaChanged,
  onSendToStudio,
}: CreatorsTabProps) {
  const [creators, setCreators] = useState<CreatorProfile[]>([]);
  const [fromCache, setFromCache] = useState(false);
  const [syncing, setSyncing] = useState(true);
  const [selected, setSelected] = useState<CreatorProfile | null>(null);

  useEffect(() => {
    syncCreatorsToday(settings, false)
      .then((res) => {
        setCreators(res.entry.items);
        setFromCache(res.fromCache);
        if (res.quotaUsedDelta > 0) onQuotaChanged();
      })
      .finally(() => setSyncing(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSync() {
    setSyncing(true);
    try {
      const res = await syncCreatorsToday(settings, true);
      setCreators(res.entry.items);
      setFromCache(false);
      if (res.quotaUsedDelta > 0) onQuotaChanged();
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-3.5 pb-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Top 20 Kreator AI Fashion
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Diurutkan dari{" "}
            <strong className="text-rose-600">
              Estimasi Pendapatan Komisi (GMV × % Komisi)
            </strong>{" "}
            30 hari terakhir {fromCache ? "• Daily Cache Aktif" : ""}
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

      {/* Creators Ranking List */}
      <div className="space-y-2.5">
        {creators.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelected(c)}
            className="w-full text-left bg-white hover:bg-rose-50/30 active:scale-[0.995] rounded-2xl border border-slate-200/90 hover:border-rose-200 p-3.5 shadow-xs transition cursor-pointer"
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
        ))}
      </div>

      {/* Creator Detail Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[92dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-600 text-white">
                    Rank #{selected.rank} AI Kreator
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                    {selected.aiStyleTag}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  {selected.handle} — {selected.displayName}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {selected.niche} • {formatCompactNumber(selected.followers)} followers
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

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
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
                        <linearGradient id="creatorRevGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#059669" stopOpacity={0.32} />
                          <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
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
                        formatter={(val) => [formatRupiah(Number(val)), "Est. Komisi"]}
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

              {/* Daftar Top Produk Kreator */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4 text-rose-600" />
                  <h4 className="text-xs font-bold text-slate-900">
                    Top Produk Penyumbang Komisi
                  </h4>
                </div>
                {selected.topProducts.map((tp) => (
                  <div
                    key={tp.productId}
                    className="bg-slate-50 rounded-xl border border-slate-200/80 p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 line-clamp-1">
                        {tp.name}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {formatRupiah(tp.price)} • Komisi {tp.commissionRate}% •{" "}
                        {formatCompactNumber(tp.sold30d)} terjual
                      </p>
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
            </div>

            <div className="p-3.5 border-t border-slate-200 bg-white">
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
