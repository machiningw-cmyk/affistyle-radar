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
  AlertTriangle,
  ChevronRight,
  Clock,
  ExternalLink,
  PlayCircle,
  RefreshCw,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  User,
  Users,
} from "lucide-react";
import { DataStatusBanner } from "@/components/shared/DataStatusBanner";
import { WinningVideosSection } from "@/components/shared/WinningVideosSection";
import {
  getRecentAnalyses,
  saveSelectedAnalysis,
  searchManualAnalysis,
} from "@/lib/dataConnector";
import {
  formatCompactNumber,
  formatCompactRupiah,
  formatRupiah,
} from "@/lib/format";
import type {
  AnalysisCacheEntry,
  ApiSettings,
  CreatorProfile,
  DataSourceType,
  ProductItem,
  SearchCreatorCandidate,
  SearchProductCandidate,
  StudioHandoff,
} from "@/types";

interface AnalyzeTabProps {
  settings: ApiSettings;
  onSendToStudio: (handoff: StudioHandoff) => void;
  onGoSettings: () => void;
}

const SAMPLE_PRODUCT_QUERIES = [
  "1732747293322281002",
  "Joly bolero",
  "Gamis crinkle",
];
const SAMPLE_CREATORS = ["@nadira.aistyle", "kirei", "@velyn.ootdai"];

export function AnalyzeTab({
  settings,
  onSendToStudio,
  onGoSettings,
}: AnalyzeTabProps) {
  const [mode, setMode] = useState<"product" | "creator">("product");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState<DataSourceType>("simulation");
  const [fromCache, setFromCache] = useState(false);
  const [detectedKind, setDetectedKind] = useState<string>("");
  const [warning, setWarning] = useState<string>("");
  const [result, setResult] = useState<AnalysisCacheEntry | null>(null);

  // Candidate lists when no 100% exact match
  const [productCandidates, setProductCandidates] = useState<
    SearchProductCandidate[]
  >([]);
  const [creatorCandidates, setCreatorCandidates] = useState<
    SearchCreatorCandidate[]
  >([]);
  const [localProductPool, setLocalProductPool] = useState<ProductItem[]>([]);
  const [localCreatorPool, setLocalCreatorPool] = useState<CreatorProfile[]>(
    []
  );

  const [recent, setRecent] = useState<
    { mode: "product" | "creator"; query: string; label: string }[]
  >([]);

  useEffect(() => {
    setRecent(getRecentAnalyses());
  }, []);

  async function executeSearch(
    targetMode: "product" | "creator",
    targetQuery: string,
    forceRefresh = false
  ) {
    if (!targetQuery.trim()) return;
    setLoading(true);
    setMode(targetMode);
    setQuery(targetQuery);
    setWarning("");
    setProductCandidates([]);
    setCreatorCandidates([]);

    try {
      const res = await searchManualAnalysis(
        targetMode,
        targetQuery,
        settings,
        forceRefresh
      );
      setSource(res.source);
      setFromCache(res.fromCache);
      setDetectedKind(
        res.searchKind === "product_id"
          ? "Terdeteksi: Product ID TikTok"
          : res.searchKind === "product_keyword"
            ? "Terdeteksi: Pencarian Judul / Kata Kunci Produk"
            : "Terdeteksi: Pencarian Kreator"
      );
      if (res.warningMessage) setWarning(res.warningMessage);

      if (res.exactRecord) {
        setResult(res.exactRecord);
      } else {
        setResult(null);
        if (res.productCandidates) {
          setProductCandidates(res.productCandidates);
          setLocalProductPool(res.allLocalProducts || []);
        }
        if (res.creatorCandidates) {
          setCreatorCandidates(res.creatorCandidates);
          setLocalCreatorPool(res.allLocalCreators || []);
        }
      }
      setRecent(getRecentAnalyses());
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectProductCandidate(cand: SearchProductCandidate) {
    const found = localProductPool.find((p) => p.id === cand.id);
    if (!found) return;
    const saved = await saveSelectedAnalysis("product", cand.id, {
      product: found,
    });
    setResult(saved);
    setProductCandidates([]);
    setFromCache(false);
    setRecent(getRecentAnalyses());
  }

  async function handleSelectCreatorCandidate(cand: SearchCreatorCandidate) {
    const found = localCreatorPool.find((c) => c.id === cand.id);
    if (!found) return;
    const saved = await saveSelectedAnalysis("creator", cand.handle, {
      creator: found,
    });
    setResult(saved);
    setCreatorCandidates([]);
    setFromCache(false);
    setRecent(getRecentAnalyses());
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    executeSearch(mode, query, false);
  }

  return (
    <div className="space-y-4 pb-6">
      <DataStatusBanner
        source={source}
        syncedAt={result?.cachedAt}
        onGoSettings={onGoSettings}
      />

      {/* Search Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Analisa Mandiri (Live Search &amp; Fuzzy Match)
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Cari langsung via <strong>ID Produk 15–20 digit</strong>,{" "}
            <strong>Judul / Potongan Kata Produk</strong>, atau{" "}
            <strong>@username / Nama Kreator</strong>. Cache otomatis 24 jam.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setMode("product");
              setProductCandidates([]);
              setCreatorCandidates([]);
            }}
            className={`h-9 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              mode === "product"
                ? "bg-white text-rose-600 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            ID / Judul Produk
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("creator");
              setProductCandidates([]);
              setCreatorCandidates([]);
            }}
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
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                mode === "product"
                  ? "ID 1732747293322281002 atau judul mis. Joly bolero..."
                  : "Masukkan @username atau nama tampilan kreator..."
              }
              className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500 focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="h-11 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold shrink-0 transition cursor-pointer"
          >
            {loading ? "Mencari..." : "Analisa"}
          </button>
        </form>

        {/* Quick Sample Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-semibold text-slate-400">
            Coba cepat:
          </span>
          {(mode === "product" ? SAMPLE_PRODUCT_QUERIES : SAMPLE_CREATORS).map(
            (sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => executeSearch(mode, sample, false)}
                className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 hover:bg-rose-100 transition cursor-pointer"
              >
                {sample}
              </button>
            )
          )}
        </div>

        {detectedKind && (
          <p className="text-[11px] font-medium text-slate-500">
            {detectedKind}
          </p>
        )}

        {warning && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5 text-[11px] text-amber-900 flex items-start justify-between gap-2">
            <div className="flex items-start gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{warning}</span>
            </div>
            <button
              type="button"
              onClick={onGoSettings}
              className="text-[11px] font-bold text-amber-800 underline shrink-0 flex items-center gap-0.5 cursor-pointer"
            >
              <Settings className="w-3 h-3" /> Settings
            </button>
          </div>
        )}
      </div>

      {/* Product Candidates List (Fuzzy Match) */}
      {productCandidates.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-2.5">
          <div>
            <h3 className="text-xs font-bold text-slate-900">
              Pilih Kandidat Produk Paling Mendekati ({productCandidates.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Klik produk yang paling cocok untuk melihat analisa lengkap &amp;
              Video Winning.
            </p>
          </div>
          <div className="space-y-2">
            {productCandidates.map((cand) => (
              <div
                key={cand.id}
                className="rounded-xl border border-slate-200 hover:border-rose-300 bg-slate-50/70 p-3 flex items-center justify-between gap-2.5 transition"
              >
                <button
                  type="button"
                  onClick={() => handleSelectProductCandidate(cand)}
                  className="flex-1 text-left min-w-0 cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">
                      Cocok {cand.matchScore}%
                    </span>
                    <span className="text-[10px] text-slate-500 truncate">
                      ID: {cand.id}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-900 line-clamp-2">
                    {cand.name}
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {formatRupiah(cand.price)} • {cand.shopName} • Komisi{" "}
                    <strong className="text-rose-600">
                      {cand.commissionRate}%
                    </strong>
                  </p>
                </button>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSelectProductCandidate(cand)}
                    className="h-8 px-2.5 rounded-lg bg-rose-600 text-white text-[11px] font-semibold flex items-center gap-0.5 cursor-pointer"
                  >
                    Pilih <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={cand.tiktokProductUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-slate-500 hover:text-rose-600 inline-flex items-center gap-0.5"
                  >
                    TikTok <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Creator Candidates List (Fuzzy Match) */}
      {creatorCandidates.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-2.5">
          <div>
            <h3 className="text-xs font-bold text-slate-900">
              Pilih Kandidat Kreator Paling Mendekati ({creatorCandidates.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Klik kreator untuk membuka analisa Top Produk &amp; Top Videonya.
            </p>
          </div>
          <div className="space-y-2">
            {creatorCandidates.map((cand) => (
              <div
                key={cand.id}
                className="rounded-xl border border-slate-200 hover:border-rose-300 bg-slate-50/70 p-3 flex items-center justify-between gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => handleSelectCreatorCandidate(cand)}
                  className="flex-1 text-left min-w-0 cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-900">
                      {cand.handle}
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">
                      Cocok {cand.matchScore}%
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {cand.displayName} • {cand.niche} • Est. Komisi{" "}
                    <strong className="text-emerald-700">
                      {formatCompactRupiah(cand.estimatedCommission30d)}
                    </strong>
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectCreatorCandidate(cand)}
                  className="h-8 px-2.5 rounded-lg bg-rose-600 text-white text-[11px] font-semibold flex items-center gap-0.5 shrink-0 cursor-pointer"
                >
                  Pilih <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Product Analysis Result */}
      {result?.mode === "product" && result.product && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                  ID: {result.product.id}
                </span>
                {fromCache && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                    Cache 24 Jam (Hemat Kuota)
                  </span>
                )}
                <a
                  href={result.product.tiktokProductUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900 text-white"
                >
                  Cek di TikTok <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
              <h3 className="text-sm font-bold text-slate-900">
                {result.product.name}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {result.product.shopName} • {formatRupiah(result.product.price)}{" "}
                • Komisi{" "}
                <strong className="text-rose-600">
                  {result.product.commissionRate}%
                </strong>{" "}
                • Skor AI{" "}
                <strong className="text-emerald-700">
                  {result.product.aiScore}/100
                </strong>
              </p>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => executeSearch("product", result.product!.id, true)}
              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 flex items-center gap-1 shrink-0 cursor-pointer"
              title="Tarik ulang data paling baru dari API"
            >
              <RefreshCw
                className={`w-3 h-3 ${loading ? "animate-spin" : ""}`}
              />
              Tarik Ulang
            </button>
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

          {/* Video Winning Penjualan Tertinggi & 7 Hari Terakhir */}
          <WinningVideosSection
            product={result.product}
            sourceTab="analyze"
            onSendToStudio={onSendToStudio}
          />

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
                  <a
                    href={`https://www.tiktok.com/${c.handle}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-slate-800 hover:text-rose-600 truncate inline-flex items-center gap-1"
                  >
                    {c.handle} <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                  </a>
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
      )}

      {/* Creator Analysis Result */}
      {result?.mode === "creator" && result.creator && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                  {result.creator.aiStyleTag}
                </span>
                {fromCache && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                    Cache 24 Jam
                  </span>
                )}
                <a
                  href={result.creator.tiktokProfileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900 text-white"
                >
                  Profil TikTok <ExternalLink className="w-2.5 h-2.5" />
                </a>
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
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                executeSearch("creator", result.creator!.handle, true)
              }
              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-3 h-3 ${loading ? "animate-spin" : ""}`}
              />
              Tarik Ulang
            </button>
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
                  <a
                    href={tp.tiktokProductUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] font-semibold text-rose-600 inline-flex items-center gap-0.5 mt-0.5"
                  >
                    Buka di TikTok <ExternalLink className="w-2.5 h-2.5" />
                  </a>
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
                className="bg-rose-50/50 rounded-xl border border-rose-200/70 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900 line-clamp-1">
                    {vid.linkedProductName}
                  </p>
                  <span className="text-[10px] text-slate-500 shrink-0">
                    {vid.postedDate}
                  </span>
                </div>
                <p className="text-[11px] italic text-rose-800 bg-white/80 rounded-lg px-2.5 py-1.5 border border-rose-100">
                  &ldquo;{vid.hookText}&rdquo;
                </p>
                <div className="flex items-center justify-between text-[11px] text-slate-600">
                  <span>
                    {formatCompactNumber(vid.views)} views •{" "}
                    {formatCompactNumber(vid.sold)} terjual
                  </span>
                </div>
                <div className="flex gap-2">
                  <a
                    href={vid.tiktokVideoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 h-8 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 flex items-center justify-center gap-1"
                  >
                    <PlayCircle className="w-3.5 h-3.5" /> Tonton di TikTok
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      onSendToStudio({
                        sourceTab: "analyze",
                        productId: vid.linkedProductId,
                        productName: vid.linkedProductName,
                        referenceCreator: result.creator!.handle,
                        referenceHook: vid.hookText,
                      })
                    }
                    className="flex-1 h-8 rounded-lg bg-rose-600 text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Tiru di Lab Studio
                  </button>
                </div>
              </div>
            ))}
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
                onClick={() => executeSearch(item.mode, item.query, false)}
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
