"use client";

import {
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Users,
} from "lucide-react";
import type { NavTabId } from "@/types";

interface BottomNavProps {
  activeTab: NavTabId;
  onChangeTab: (tab: NavTabId) => void;
  hasAvatar: boolean;
}

const NAV_ITEMS: { id: NavTabId; label: string; icon: typeof ShoppingBag }[] = [
  { id: "products", label: "Produk", icon: ShoppingBag },
  { id: "creators", label: "Kreator", icon: Users },
  { id: "analyze", label: "Analisa", icon: Search },
  { id: "studio", label: "AI Lab", icon: Sparkles },
  { id: "settings", label: "Settings", icon: Settings },
];

export function BottomNav({
  activeTab,
  onChangeTab,
  hasAvatar,
}: BottomNavProps) {
  return (
    <nav
      aria-label="Navigasi Utama"
      className="fixed bottom-0 left-0 right-0 z-40 flex justify-center pointer-events-none"
    >
      <div className="w-full max-w-2xl bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] px-2 pt-1.5 pb-safe pointer-events-auto">
        <div className="grid grid-cols-5 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`relative flex flex-col items-center justify-center min-h-[52px] rounded-2xl transition cursor-pointer ${
                  isActive
                    ? "text-rose-600 bg-rose-50/90 font-semibold"
                    : "text-slate-500 hover:text-slate-800 hover:bg-slate-50"
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.9} />
                  {item.id === "settings" && !hasAvatar && (
                    <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white" />
                  )}
                </div>
                <span className="text-[11px] mt-1 leading-none">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
