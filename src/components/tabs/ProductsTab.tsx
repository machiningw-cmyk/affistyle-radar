"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bot,
  ChevronRight,
  Database,
  Filter,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  getManualAiTags,
  setManualAiTag,
  syncProductsToday,
} from "@/lib/dataConnector";
import {
  formatCompactNumber,
  formatCompactRupiah,
  formatRupiah,
} from "@/lib/format";
import type {
  ApiSettings,
  DataSourceType,
  ProductItem,
  QuotaState,
  StudioHandoff,
} from "@/types";
import { ProductDetailModal } from "./ProductDetailModal";

interface ProductsTabProps {
  settings: ApiSettings;
  quota: QuotaState;
  onQuotaChanged: () => void;
  onSendToStudio: (handoff: StudioHandoff) => void;
}

const SOURCE_LABEL: Record<DataSourceType, string> = {
  kalodata: "Kalodata Live",
  csv: "CSV Lokal (0 Call)",
  simulation: "Simulasi 50 Produk",
};

export function ProductsTab({
  settings,
  quota,
  onQuotaChanged,
  onSendToStudio,
}: ProductsTabProps) {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [source, setSource] = useState<DataSourceType>("simulation");
  const [syncedAt, setSyncedAt] = useState<string>("");
  const [filteredPoCount, setFilteredPoCount] = useState<number>(7);
  const [fromCache, setFromCache] = useState<boolean>(false);
  const [syncing, setSyncing] = useState<boolean>(true);
  const [onlyAi, setOnlyAi] = useState<boolean>(false);
  const [search, setSearch] = useState<string>("");
  const [selected, setSelected] = useState<ProductItem | null>(null);
  const [manualAiTags, setManualAiTags] = useState<Record<string, boolean>>({});
  const [syncBanner, setSyncBanner] = useState<string>("");

  useEffect(() => {
    setManualAiTags(getManualAiTags());
    syncProductsToday(settings, false)
      .then((res) => {
        setProducts(res.entry.items);
        setSource(res.entry.source);
        setSyncedAt(res.entry.syncedAt);
        setFilteredPoCount(res.entry.filteredPreOrderCount);
        setFromCache(res.fromCache);
        if (res.quotaUsedDelta > 0) onQuotaChanged();
      })
      .finally(() => setSyncing(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleManualSync() {
    setSyncing(true);
    setSyncBanner("");
    try {
      const res = await syncProductsToday(settings, true);
      setProducts(res.entry.items);
      setSource(res.entry.source);
      setSyncedAt(res.entry.syncedAt);
      setFilteredPoCount(res.entry.filteredPreOrderCount);
      setFromCache(false);
      if (res.quotaUsedDelta > 0) onQuotaChanged();
      setSyncBanner(
        `Berhasil sync ${res.entry.items.length} produk & disimpan ke Daily Cache hari ini (${SOURCE_LABEL[res.entry.source]}).`
      );
    } finally {
      setSyncing(false);
    }
  }

  function handleToggleCreatorAi(creatorKey: string, nextIsAi: boolean) {
    const updated = setManualAiTag(creatorKey, nextIsAi);
    setManualAiTags(updated);
  }

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (p.isPreOrder || !p.isNonLiveOnly) return false;
      if (onlyAi && p.aiSalesShare < 50) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.subCategory.toLowerCase().includes(q) ||
        p.shopName.toLowerCase().includes(q)
      );
    });
  }, [products, onlyAi, search]);

  const remainingQuota = Math.max(0, quota.maxDaily - quota.kalodataCallsUsed);

  return (
    <div className="space-y-3.5 pb-6">
      {/* Header & Sync Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Top 50 Produk Fashion Wanita
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              1 hari terakhir • Khusus Keranjang Kuning (Non-LIVE) •{" "}
              <span className="text-emerald-700 font-semibold">
                {filteredPoCount} produk Pre-Order dibuang otomatis
              </span>
            </p>
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={handleManualSync}
            className="h-9 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition cursor-pointer shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
            Sync Data Hari Ini
          </button>
        </div>

        {/* Status chips */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-medium">
            <Database className="w-3 h-3 text-rose-600" />
            {SOURCE_LABEL[source]}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 font-semibold">
            <ShieldCheck className="w-3 h-3" />
            {fromCache ? "Dari Daily Cache (0 Call)" : "Cache Hari Ini Aktif"} •{" "}
            Sisa {remainingQuota}/100
          </span>
          {syncedAt && (
            <span className="text-slate-400">
              Update:{" "}
              {new Date(syncedAt).toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
        </div>

        {syncBanner && (
          <div className="text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
            {syncBanner}
          </div>
        )}

        {/* Filter Bar: Search + Toggle Hanya Affiliator AI */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama baju, kategori, atau ID produk..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500 focus:bg-white"
            />
          </div>

          <button
            type="button"
            onClick={() => setOnlyAi((v) => !v)}
            className={`h-10 px-3.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition cursor-pointer ${
              onlyAi
                ? "bg-rose-600 text-white border-rose-600 shadow-sm"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            Hanya Penjualan Affiliator AI
          </button>
        </div>
      </div>

      {/* Result Count */}
      <div className="flex items-center justify-between px-1 text-[11px] text-slate-500">
        <span className="flex items-center gap-1 font-medium">
          <Filter className="w-3.5 h-3.5 text-rose-500" />
          Menampilkan <strong className="text-slate-800">{visibleProducts.length}</strong>{" "}
          produk (klik kartu untuk 6 metrik detail)
        </span>
      </div>

      {/* Product List */}
      <div className="space-y-2.5">
        {visibleProducts.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setSelected(p)}
            className="w-full text-left bg-white hover:bg-rose-50/30 active:scale-[0.995] rounded-2xl border border-slate-200/90 hover:border-rose-200 p-3.5 shadow-xs transition cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-100 text-rose-700 text-xs font-extrabold flex items-center justify-center shrink-0">
                  #{p.rank}
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug line-clamp-2">
                    {p.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600">
                      {p.subCategory}
                    </span>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700">
                      AI {p.aiSalesShare}%
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                      <Sparkles className="w-2.5 h-2.5" /> Skor {p.aiScore}
                    </span>
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
            </div>

            <div className="grid grid-cols-4 gap-1 mt-3 pt-2.5 border-t border-slate-100 text-center">
              <div className="min-w-0">
                <p className="text-[10px] text-slate-400">Harga</p>
                <p className="text-[10px] sm:text-[11px] font-bold text-slate-800 truncate">
                  {formatRupiah(p.price)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[10px] text-slate-400">Komisi</p>
                <p className="text-[10px] sm:text-[11px] font-bold text-rose-600 truncate">
                  {p.commissionRate}% ({formatCompactRupiah(p.commissionRp)})
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[10px] text-slate-400">Terjual 1H</p>
                <p className="text-[10px] sm:text-[11px] font-bold text-slate-800 truncate">
                  {formatCompactNumber(p.sold1d)} pcs
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[10px] text-slate-400">GMV 1H</p>
                <p className="text-[10px] sm:text-[11px] font-bold text-emerald-700 truncate">
                  {formatCompactRupiah(p.gmv1d)}
                </p>
              </div>
            </div>
          </button>
        ))}
      </div>

      {selected && (
        <ProductDetailModal
          product={selected}
          manualAiTags={manualAiTags}
          onToggleCreatorAi={handleToggleCreatorAi}
          onClose={() => setSelected(null)}
          onSendToStudio={(handoff) => {
            setSelected(null);
            onSendToStudio(handoff);
          }}
        />
      )}
    </div>
  );
}
