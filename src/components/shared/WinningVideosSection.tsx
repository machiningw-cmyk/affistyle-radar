"use client";

import { ExternalLink, Flame, PlayCircle, Sparkles, Trophy } from "lucide-react";
import { formatCompactNumber, formatCompactRupiah } from "@/lib/format";
import type { ProductItem, ProductWinningVideo, StudioHandoff } from "@/types";

interface WinningVideosSectionProps {
  product: ProductItem;
  sourceTab: "products" | "analyze";
  onSendToStudio: (handoff: StudioHandoff) => void;
}

function VideoCard({
  video,
  product,
  sourceTab,
  onSendToStudio,
}: {
  video: ProductWinningVideo;
  product: ProductItem;
  sourceTab: "products" | "analyze";
  onSendToStudio: (handoff: StudioHandoff) => void;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <span className="text-xs font-bold text-slate-900 truncate">
            {video.creatorHandle}
          </span>
          <span
            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
              video.isAi
                ? "bg-rose-100 text-rose-700"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {video.isAi ? "AI" : "Non-AI"}
          </span>
        </div>
        <span className="text-[10px] text-slate-400 shrink-0">
          {video.postedDate}
        </span>
      </div>

      <p className="text-[11px] italic text-slate-700 bg-rose-50/60 border border-rose-100 rounded-lg px-2.5 py-1.5 leading-snug">
        Hook: &ldquo;{video.hookSummary}&rdquo;
      </p>

      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold text-emerald-700">
          {formatCompactNumber(video.soldCount)} terjual •{" "}
          {formatCompactRupiah(video.gmvRp)}
        </span>
      </div>

      <div className="flex items-center gap-2 pt-0.5">
        <a
          href={video.tiktokVideoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 flex items-center justify-center gap-1 transition"
        >
          <PlayCircle className="w-3.5 h-3.5 text-slate-600" />
          Tonton di TikTok
          <ExternalLink className="w-3 h-3 opacity-70" />
        </a>
        <button
          type="button"
          onClick={() =>
            onSendToStudio({
              sourceTab,
              productId: product.id,
              productName: product.name,
              price: product.price,
              commissionRate: product.commissionRate,
              referenceCreator: video.creatorHandle,
              referenceHook: video.hookSummary,
            })
          }
          className="flex-1 h-8 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Tiru di Lab Studio
        </button>
      </div>
    </div>
  );
}

export function WinningVideosSection({
  product,
  sourceTab,
  onSendToStudio,
}: WinningVideosSectionProps) {
  return (
    <div className="space-y-3.5">
      {/* a. Video Winning Penjualan Tertinggi (30 Hari / Keseluruhan) */}
      <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-3.5 space-y-2.5">
        <div className="flex items-center gap-1.5">
          <Trophy className="w-4 h-4 text-amber-500" />
          <h4 className="text-xs font-bold text-slate-900">
            Video Winning Penjualan Tertinggi (30 Hari / Keseluruhan)
          </h4>
        </div>
        <div className="space-y-2">
          {product.winningVideosAllTime.map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              product={product}
              sourceTab={sourceTab}
              onSendToStudio={onSendToStudio}
            />
          ))}
        </div>
      </div>

      {/* b. Video Terlaris 7 Hari Terakhir */}
      <div className="bg-rose-50/40 rounded-2xl border border-rose-200/70 p-3.5 space-y-2.5">
        <div className="flex items-center gap-1.5">
          <Flame className="w-4 h-4 text-rose-600" />
          <h4 className="text-xs font-bold text-slate-900">
            Video Terlaris 7 Hari Terakhir (Meledak Minggu Ini)
          </h4>
        </div>
        <div className="space-y-2">
          {product.winningVideos7d.map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              product={product}
              sourceTab={sourceTab}
              onSendToStudio={onSendToStudio}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
