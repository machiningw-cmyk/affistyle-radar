"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Bot,
  ExternalLink,
  Sparkles,
  Tag,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { WinningVideosSection } from "@/components/shared/WinningVideosSection";
import {
  formatCompactNumber,
  formatCompactRupiah,
  formatRupiah,
} from "@/lib/format";
import type { ProductItem, StudioHandoff } from "@/types";

interface ProductDetailModalProps {
  product: ProductItem;
  manualAiTags: Record<string, boolean>;
  onToggleCreatorAi: (creatorKey: string, nextIsAi: boolean) => void;
  onClose: () => void;
  onSendToStudio: (handoff: StudioHandoff) => void;
}

export function ProductDetailModal({
  product,
  manualAiTags,
  onToggleCreatorAi,
  onClose,
  onSendToStudio,
}: ProductDetailModalProps) {
  const resolvedCreators = useMemo(() => {
    return product.topCreators.map((c) => {
      const key = `${product.id}:${c.handle}`;
      const isAi = key in manualAiTags ? manualAiTags[key] : c.isAi;
      const isManual = key in manualAiTags;
      return { ...c, key, isAi, isManual };
    });
  }, [product, manualAiTags]);

  const { aiAffCount, nonAiAffCount } = useMemo(() => {
    let deltaAi = 0;
    resolvedCreators.forEach((c) => {
      const orig = product.topCreators.find((o) => o.handle === c.handle);
      if (orig && orig.isAi !== c.isAi) {
        deltaAi += c.isAi ? 1 : -1;
      }
    });
    return {
      aiAffCount: Math.max(0, product.aiAffiliatorCount + deltaAi),
      nonAiAffCount: Math.max(0, product.nonAiAffiliatorCount - deltaAi),
    };
  }, [product, resolvedCreators]);

  const comparisonData = [
    { name: "Affiliator AI", terjual: product.aiSold1d },
    { name: "Non-AI", terjual: product.nonAiSold1d },
  ];

  const scoreGrade =
    product.aiScore >= 85
      ? {
          label: "Sangat Layak (Grade A)",
          cls: "bg-emerald-100 text-emerald-800 border-emerald-200",
        }
      : product.aiScore >= 72
        ? {
            label: "Layak (Grade B)",
            cls: "bg-amber-100 text-amber-800 border-amber-200",
          }
        : {
            label: "Selektif (Grade C)",
            cls: "bg-slate-100 text-slate-700 border-slate-200",
          };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="px-4 py-3.5 border-b border-slate-200 flex items-start justify-between gap-3 bg-white rounded-t-3xl shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                #{product.rank} Top 1 Hari
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                Keranjang Kuning Non-LIVE
              </span>
              <a
                href={product.tiktokProductUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900 text-white hover:bg-slate-700"
              >
                Buka di TikTok <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>
            <h3 className="text-sm font-bold text-slate-900 leading-snug">
              {product.name}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              ID: {product.id} • {product.shopName} •{" "}
              {formatRupiah(product.price)} • Komisi{" "}
              <strong className="text-rose-600">
                {product.commissionRate}% ({formatRupiah(product.commissionRp)}
                /pcs)
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail produk"
            className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-900 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Smooth Touch Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-4">
          {/* 5. Skor Kelayakan Promosi (AI) */}
          <div className={`p-3.5 rounded-2xl border ${scoreGrade.cls}`}>
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <Sparkles className="w-4 h-4" />
                <span>Skor Kelayakan Promosi (AI)</span>
              </div>
              <span className="text-lg font-extrabold">
                {product.aiScore}/100
              </span>
            </div>
            <p className="text-[11px] font-semibold mb-1">{scoreGrade.label}</p>
            <p className="text-xs leading-relaxed opacity-90">
              {product.aiScoreReason}
            </p>
          </div>

          {/* 1. Grafik Tren Penjualan 30 Hari Terakhir */}
          <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-3.5">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-rose-600" />
                <h4 className="text-xs font-bold text-slate-900">
                  1. Tren Penjualan 30 Hari Terakhir (Non-LIVE)
                </h4>
              </div>
              <span className="text-[11px] font-semibold text-rose-600">
                {formatCompactNumber(product.sold1d)} pcs hari ini
              </span>
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={product.trend30d}>
                  <defs>
                    <linearGradient
                      id="prodSalesGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="#e11d48"
                        stopOpacity={0.3}
                      />
                      <stop
                        offset="95%"
                        stopColor="#e11d48"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" tick={{ fontSize: 10 }} interval={5} />
                  <YAxis tick={{ fontSize: 10 }} width={34} />
                  <Tooltip
                    contentStyle={{ fontSize: 11, borderRadius: 12 }}
                    formatter={(val) => [`${val} pcs`, "Terjual"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="totalSales"
                    stroke="#e11d48"
                    strokeWidth={2}
                    fill="url(#prodSalesGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 2. Perbandingan Penjualan Affiliator AI vs Non-AI */}
          <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Bot className="w-4 h-4 text-rose-600" />
                <h4 className="text-xs font-bold text-slate-900">
                  2. Penjualan Affiliator AI vs Non-AI (1 Hari)
                </h4>
              </div>
              <span className="text-[11px] font-bold text-rose-600">
                {product.aiSalesShare}% AI
              </span>
            </div>

            <div className="w-full h-3 rounded-full bg-slate-200 overflow-hidden flex">
              <div
                className="bg-rose-600 h-full"
                style={{ width: `${product.aiSalesShare}%` }}
              />
              <div
                className="bg-slate-400 h-full"
                style={{ width: `${100 - product.aiSalesShare}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-white rounded-xl p-2.5 border border-rose-200/80">
                <p className="text-[10px] font-semibold text-rose-600 uppercase">
                  Affiliator AI
                </p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {formatCompactNumber(product.aiSold1d)} pcs
                </p>
                <p className="text-[11px] text-slate-500">
                  GMV {formatCompactRupiah(product.aiSold1d * product.price)}
                </p>
              </div>
              <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                <p className="text-[10px] font-semibold text-slate-500 uppercase">
                  Affiliator Non-AI
                </p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {formatCompactNumber(product.nonAiSold1d)} pcs
                </p>
                <p className="text-[11px] text-slate-500">
                  GMV {formatCompactRupiah(product.nonAiSold1d * product.price)}
                </p>
              </div>
            </div>

            <div className="h-28 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonData} layout="vertical">
                  <XAxis type="number" tick={{ fontSize: 10 }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={{ fontSize: 10 }}
                    width={76}
                  />
                  <Tooltip
                    contentStyle={{ fontSize: 11, borderRadius: 12 }}
                    formatter={(val) => [`${val} pcs`, "Terjual"]}
                  />
                  <Bar dataKey="terjual" fill="#e11d48" radius={[0, 8, 8, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Video Winning (Penjualan Tertinggi & 7 Hari Terakhir) */}
          <WinningVideosSection
            product={product}
            sourceTab="products"
            onSendToStudio={onSendToStudio}
          />

          {/* 4. Jumlah Affiliator Saat Ini + AI Classifier */}
          <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-rose-600" />
                <h4 className="text-xs font-bold text-slate-900">
                  4. Jumlah Affiliator Aktif &amp; AI Classifier
                </h4>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                {product.aiClassifierLabel}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-white rounded-xl p-2 border border-slate-200">
                <p className="text-[10px] text-slate-500">Total Aktif</p>
                <p className="text-sm font-bold text-slate-900">
                  {aiAffCount + nonAiAffCount}
                </p>
              </div>
              <div className="bg-white rounded-xl p-2 border border-rose-200">
                <p className="text-[10px] text-rose-600 font-semibold">AI</p>
                <p className="text-sm font-bold text-rose-700">{aiAffCount}</p>
              </div>
              <div className="bg-white rounded-xl p-2 border border-slate-200">
                <p className="text-[10px] text-slate-500">Non-AI</p>
                <p className="text-sm font-bold text-slate-700">
                  {nonAiAffCount}
                </p>
              </div>
            </div>
          </div>

          {/* 3. Daftar Top Kreator AI & Non-AI + Tombol Tandai Manual */}
          <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-3.5 space-y-2.5">
            <div className="flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-rose-600" />
              <h4 className="text-xs font-bold text-slate-900">
                3. Top Kreator AI &amp; Non-AI (Bisa Tandai Manual)
              </h4>
            </div>

            <div className="space-y-2">
              {resolvedCreators.map((c) => (
                <div
                  key={c.key}
                  className="bg-white rounded-xl border border-slate-200/90 p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <a
                        href={`https://www.tiktok.com/${c.handle}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-slate-900 hover:text-rose-600 truncate inline-flex items-center gap-1"
                      >
                        {c.handle}
                        <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                      </a>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                          c.isAi
                            ? "bg-rose-100 text-rose-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {c.isAi ? "AI" : "Non-AI"}
                        {c.isManual ? " (Manual)" : ` (${c.aiConfidence}%)`}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {c.sold1d} pcs • GMV {formatCompactRupiah(c.gmv1d)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleCreatorAi(c.key, !c.isAi)}
                    className="h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-rose-50 hover:border-rose-200 text-[11px] font-semibold text-slate-700 flex items-center gap-1 shrink-0 cursor-pointer transition"
                  >
                    <Tag className="w-3 h-3 text-rose-600" />
                    Tandai {c.isAi ? "Non-AI" : "AI"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 6. Sticky Footer CTA */}
        <div className="p-3.5 border-t border-slate-200 bg-white rounded-b-3xl shrink-0">
          <button
            type="button"
            onClick={() =>
              onSendToStudio({
                sourceTab: "products",
                productId: product.id,
                productName: product.name,
                price: product.price,
                commissionRate: product.commissionRate,
                referenceCreator: resolvedCreators[0]?.handle,
                referenceHook: resolvedCreators[0]?.hookSample,
              })
            }
            className="w-full h-12 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-md shadow-rose-600/20 transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Generate Konten di Lab Studio
          </button>
        </div>
      </div>
    </div>
  );
}
