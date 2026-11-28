"use client";

import { LogOut, Radar, ShieldCheck } from "lucide-react";
import type { AvatarProfile, QuotaState, UserSession } from "@/types";

interface AppHeaderProps {
  user: UserSession;
  quota: QuotaState;
  avatar: AvatarProfile | null;
  onOpenSettings: () => void;
  onLogout: () => void;
}

export function AppHeader({
  user,
  quota,
  avatar,
  onOpenSettings,
  onLogout,
}: AppHeaderProps) {
  const remaining = Math.max(0, quota.maxDaily - quota.kalodataCallsUsed);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-rose-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <Radar className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm font-bold text-slate-900 truncate">
                AffiStyle Radar
              </h1>
              {user.isDemo && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 shrink-0">
                  DEMO
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            title="Sisa kuota harian Kalodata (Daily Cache aktif)"
            className="hidden sm:flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{remaining}/100</span>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Profil Avatar & Settings API"
            className="w-9 h-9 rounded-full border border-slate-200 overflow-hidden bg-rose-50 flex items-center justify-center text-xs font-bold text-rose-700 hover:ring-2 hover:ring-rose-500/30 transition cursor-pointer"
          >
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatar.dataUrl}
                alt="Avatar Model"
                className="w-full h-full object-cover"
              />
            ) : (
              user.name.slice(0, 2).toUpperCase()
            )}
          </button>

          <button
            type="button"
            onClick={onLogout}
            title="Keluar"
            aria-label="Keluar dari akun"
            className="w-9 h-9 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 flex items-center justify-center transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
