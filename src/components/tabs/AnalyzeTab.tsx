"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Clock,
  PlayCircle,
  Search,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  User,
  Users,
} from "lucide-react";
import { getRecentAnalyses, runManualAnalysis } from "@/lib/dataConnector";
import {
  formatCompactNumber,
  formatCompactRupiah,
  formatRupiah,
} from "@/lib/format";
import type {
  AnalysisCacheEntry,
  ApiSettings,
  StudioHandoff,
} from "@/types";

interface AnalyzeTabProps {
  settings: ApiSettings;
  onSendToStudio: (handoff: StudioHandoff) => void;
}

const SAMPLE_PRODUCT_IDS = ["172948101001", "172948101002", "172948101006"];
const SAMPLE_CREATORS = ["@nadira.aistyle", "@kirei.virtualfit", "@velyn.ootdai"];

export function AnalyzeTab({ settings, onSendToStudio }: AnalyzeTabProps) {
  const [mode, setMode] = useState<"product" | "creator">("product");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [fromCache, setFromCache] = useState(false);
  const [result, setResult] = useState<AnalysisCacheEntry | null>(null);
  const [recent, setRecent] = useState<
    { mode: "product" | "creator"; query: string; label: string }[]
  >([]);

  useEffect(() => {
    setRecent(getRecentAnalyses());
  }, []);

  async function executeSearch(
    targetMode: "product" | "creator",
    targetQuery: string
  ) {
    if (!targetQuery.trim()) return;
    setLoading(true);
    setMode(targetMode);
    setQuery(targetQuery);
    try {
      const res = await runManualAnalysis(targetMode, targetQuery, settings);
      setResult(res.record);
      setFromCache(res.fromCache);
      setRecent(getRecentAnalyses());
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    executeSearch(mode, query);
  }

  return (
    <div className="space-y-4 pb-6">
      {/* Search Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Analisa Mandiri</h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Cek performa mendalam via ID Produk TikTok atau Nama Kreator (hasil
            dicache 24 jam).
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setMode("product")}
            className={`h-9 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              mode === "product"
                ? "bg-white text-rose-600 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            ID Produk
          </button>
          <button
            type="button"
            onClick={() => setMode("creator")}
            className={`h-9 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              mode === "creator"
                ? "bg-white text-rose-600 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <User className="w-3.5 h-3.5" />
            Nama Kreator
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                mode === "product"
                  ? "Masukkan ID Produk (mis. 172948101001) atau nama baju..."
                  : "Masukkan @handle atau nama kreator (mis. @nadira.aistyle)..."
              }
              className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500 focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="h-11 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold shrink-0 transition cursor-pointer"
          >
            {loading ? "Cek..." : "Analisa"}
          </button>
        </form>

        {/* Quick Sample Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-semibold text-slate-400">
            Coba cepat:
          </span>
          {(mode === "product" ? SAMPLE_PRODUCT_IDS : SAMPLE_CREATORS).map(
            (sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => executeSearch(mode, sample)}
                className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 hover:bg-rose-100 transition cursor-pointer"
              >
                {sample}
              </button>
            )
          )}
        </div>
      </div>

      {/* Product Analysis Result */}
      {result?.mode === "product" && result.product && (
        <div className="space-y-3.5">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                    ID: {result.product.id}
                  </span>
                  {fromCache && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                      Cache 24 Jam
                    </span>
                  )}
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  {result.product.name}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {formatRupiah(result.product.price)} • Komisi{" "}
                  <strong className="text-rose-600">
                    {result.product.commissionRate}%
                  </strong>{" "}
                  • Skor AI{" "}
                  <strong className="text-emerald-700">
                    {result.product.aiScore}/100
                  </strong>
                </p>
              </div>
            </div>

            {/* Grafik Penjualan AI vs Non-AI */}
            <div className="bg-slate-50 rounded-xl border border-slate-200/80 p-3">
              <div className="flex items-center gap-1.5 mb-2">
                <TrendingUp className="w-4 h-4 text-rose-600" />
                <h4 className="text-xs font-bold text-slate-900">
                  Grafik Penjualan AI vs Non-AI (30 Hari)
                </h4>
              </div>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={result.product.trend30d}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="day" tick={{ fontSize: 10 }} interval={5} />
                    <YAxis tick={{ fontSize: 10 }} width={34} />
                    <Tooltip contentStyle={{ fontSize: 11, borderRadius: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area
                      type="monotone"
                      dataKey="aiSales"
                      name="Penjualan AI"
                      stroke="#e11d48"
                      fill="#fda4af"
                      fillOpacity={0.4}
                    />
                    <Area
                      type="monotone"
                      dataKey="nonAiSales"
                      name="Non-AI"
                      stroke="#64748b"
                      fill="#cbd5e1"
                      fillOpacity={0.35}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Grafik Pertumbuhan Affiliator */}
            <div className="bg-slate-50 rounded-xl border border-slate-200/80 p-3">
              <div className="flex items-center gap-1.5 mb-2">
                <Users className="w-4 h-4 text-rose-600" />
                <h4 className="text-xs font-bold text-slate-900">
                  Pertumbuhan Jumlah Affiliator (30 Hari)
                </h4>
              </div>
              <div className="h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={result.product.trend30d}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="day" tick={{ fontSize: 10 }} interval={5} />
                    <YAxis tick={{ fontSize: 10 }} width={30} />
                    <Tooltip contentStyle={{ fontSize: 11, borderRadius: 12 }} />
                    <Line
                      type="monotone"
                      dataKey="affiliators"
                      name="Affiliator Aktif"
                      stroke="#059669"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Top Affiliator AI & Non-AI */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-900">
                Top Affiliator AI &amp; Non-AI Produk Ini
              </h4>
              {result.product.topCreators.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-bold text-slate-800 truncate">
                      {c.handle}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                        c.isAi
                          ? "bg-rose-100 text-rose-700"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {c.isAi ? "AI" : "Non-AI"}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-600 shrink-0">
                    {c.sold1d} pcs • {formatCompactRupiah(c.gmv1d)}
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                onSendToStudio({
                  sourceTab: "analyze",
                  productId: result.product!.id,
                  productName: result.product!.name,
                  price: result.product!.price,
                  commissionRate: result.product!.commissionRate,
                  referenceCreator: result.product!.topCreators[0]?.handle,
                  referenceHook: result.product!.topCreators[0]?.hookSample,
                })
              }
              className="w-full h-11 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Generate Konten di Lab Studio
            </button>
          </div>
        </div>
      )}

      {/* Creator Analysis Result */}
      {result?.mode === "creator" && result.creator && (
        <div className="space-y-3.5">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                    {result.creator.aiStyleTag}
                  </span>
                  {fromCache && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                      Cache 24 Jam
                    </span>
                  )}
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  {result.creator.handle} ({result.creator.displayName})
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Est. Komisi 30H:{" "}
                  <strong className="text-emerald-700">
                    {formatCompactRupiah(result.creator.estimatedCommission30d)}
                  </strong>{" "}
                  • GMV {formatCompactRupiah(result.creator.gmv30d)} ×{" "}
                  {result.creator.avgCommissionRate}%
                </p>
              </div>
            </div>

            {/* Top Produk Kreator */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4 text-rose-600" />
                <h4 className="text-xs font-bold text-slate-900">
                  Top Produk Kreator
                </h4>
              </div>
              {result.creator.topProducts.map((tp) => (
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
                      {formatCompactNumber(tp.sold30d)} pcs
                    </p>
                  </div>
                  <span className="text-xs font-extrabold text-emerald-700 shrink-0">
                    {formatCompactRupiah(tp.estimatedCommissionRp)}
                  </span>
                </div>
              ))}
            </div>

            {/* Top Video Kreator */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <PlayCircle className="w-4 h-4 text-rose-600" />
                <h4 className="text-xs font-bold text-slate-900">
                  Top Video Viral &amp; Hook Referensi
                </h4>
              </div>
              {result.creator.topVideos.map((vid) => (
                <div
                  key={vid.id}
                  className="bg-rose-50/50 rounded-xl border border-rose-200/70 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900 line-clamp-1">
                      {vid.title}
                    </p>
                    <span className="text-[10px] text-slate-500 shrink-0">
                      {vid.durationSec}d • {vid.postedAgo}
                    </span>
                  </div>
                  <p className="text-[11px] italic text-rose-800 bg-white/80 rounded-lg px-2.5 py-1.5 border border-rose-100">
                    &ldquo;{vid.hookText}&rdquo;
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-slate-600 pt-0.5">
                    <span>
                      {formatCompactNumber(vid.views)} views •{" "}
                      {formatCompactNumber(vid.sold)} terjual
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onSendToStudio({
                          sourceTab: "analyze",
                          productName: vid.title.replace(/^Review\s+/i, ""),
                          referenceCreator: result.creator!.handle,
                          referenceHook: vid.hookText,
                        })
                      }
                      className="text-rose-600 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" /> Pakai Hook ke Lab
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Recent History */}
      {recent.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <Clock className="w-3.5 h-3.5 text-rose-600" />
            <span>Riwayat Analisa Terbaru</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {recent.map((item) => (
              <button
                key={`${item.mode}-${item.query}`}
                type="button"
                onClick={() => executeSearch(item.mode, item.query)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 font-medium transition cursor-pointer"
              >
                {item.mode === "product" ? "Produk" : "Kreator"}: {item.query}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
